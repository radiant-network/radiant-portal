import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { AnalysisCatalogResult, CreateAnalysisCatalogRequest } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import { AlertDialogProvider } from '@/components/base/dialog/alert-dialog-provider';
import { Toaster } from '@/components/base/shadcn/sonner';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { recordRequests } from '@/components/tests/request-recorder';
import { worker } from '@/components/tests/setup-browser';

import AnalysisCatalogSection from './analysis-catalog-section';

const CATALOG_API = '*/api/:tenant/analysis_catalog';

const ANALYSIS = {
  code: 'WGA',
  name_en: 'Whole genome analysis',
  name_fr: 'Analyse du génome entier',
  case_type_code: 'germline',
  priority_code: 'urgent',
  primary_condition: { id: 'MONDO:0700092', name: 'neurodevelopmental disorder' },
  diagnosis_labs: [{ code: 'LDM-CHUSJ', name: 'Laboratoire de diagnostic moléculaire' }],
  phenotypes: [
    { id: 'HP:0001250', name: 'Seizure' },
    { id: 'HP:0001263', name: 'Global developmental delay' },
  ],
  panel: null,
} as unknown as AnalysisCatalogResult;

const conflict = (status: number, field: string) => () =>
  HttpResponse.json({ status, message: 'refused', detail: { field } }, { status });

beforeEach(() => {
  worker.use(
    http.get(CATALOG_API, () => HttpResponse.json([ANALYSIS])),
    http.get('*/api/:tenant/organizations', () =>
      HttpResponse.json([
        { code: 'LDM-CHUSJ', name: 'Molecular lab', category_code: 'diagnostic_laboratory' },
        { code: 'CHUSJ', name: 'Hospital', category_code: 'healthcare_provider' },
      ]),
    ),
    http.get('*/api/:tenant/hpo/autocomplete', () =>
      HttpResponse.json([
        { source: { id: 'HP:0001250', name: 'Seizure' } },
        { source: { id: 'HP:0001263', name: 'Global developmental delay' } },
      ]),
    ),
  );
});

afterEach(async () => {
  await i18n.changeLanguage('en');
});

async function renderSection(name = 'Whole genome analysis') {
  const screen = await renderWithProviders(
    <AlertDialogProvider>
      <AnalysisCatalogSection />
      <Toaster />
    </AlertDialogProvider>,
  );
  await expect.element(page.getByRole('button', { name })).toBeInTheDocument();
  return screen;
}

async function fillRequiredFields() {
  await userEvent.click(page.getByRole('button', { name: 'Add analysis' }));
  await userEvent.fill(page.getByRole('textbox', { name: /^Code/ }), 'NEW_1');
  await userEvent.fill(page.getByRole('textbox', { name: /^Name \(English\)/ }), '  New analysis  ');
  await userEvent.fill(page.getByRole('textbox', { name: /^Name \(French\)/ }), ' Nouvelle analyse ');
  await userEvent.click(page.getByRole('combobox', { name: /^Case type/ }));
  await userEvent.click(page.getByRole('option', { name: 'Somatic' }));
  await userEvent.click(page.getByRole('combobox', { name: 'Diagnostic labs' }));
  // MultiSelector keeps its list open on blur only once the pointer is over it.
  await userEvent.hover(page.getByRole('option', { name: /LDM-CHUSJ/ }));
  await userEvent.click(page.getByRole('option', { name: /LDM-CHUSJ/ }));
}

async function addPhenotype(search: string, name: string) {
  await userEvent.fill(page.getByPlaceholder('Search for an HPO phenotype'), search);
  await userEvent.click(page.getByRole('option', { name: new RegExp(name) }));
  await expect.element(page.getByRole('button', { name: `Remove ${name}` })).toBeInTheDocument();
  await expect.element(page.getByPlaceholder('Search for an HPO phenotype')).toHaveFocus();
}

describe('Analysis catalog section', () => {
  it('lists each analysis with its labs, condition and phenotype count', async () => {
    await renderSection();

    const row = page.getByRole('row').filter({ hasText: 'WGA' });
    await expect.element(row.getByText('Analyse du génome entier')).toBeInTheDocument();
    await expect.element(row.getByText('Germline')).toBeInTheDocument();
    await expect.element(row.getByText('neurodevelopmental disorder (MONDO:0700092)')).toBeInTheDocument();
    await expect.element(row.getByText('LDM-CHUSJ')).toBeInTheDocument();
    await expect.element(row.getByRole('button', { name: '2 phenotypes' })).toBeInTheDocument();
  });

  it('shows the French name and count when the UI is in French', async () => {
    await i18n.changeLanguage('fr');
    await renderSection('Analyse du génome entier');

    await expect.element(page.getByRole('button', { name: '2 phénotypes' })).toBeInTheDocument();
  });

  it('creates an analysis with trimmed names and the phenotypes in their order', async () => {
    const create = recordRequests<CreateAnalysisCatalogRequest>(
      'post',
      CATALOG_API,
      () => new HttpResponse(null, { status: 201 }),
    );
    await renderSection();
    await fillRequiredFields();
    await addPhenotype('seiz', 'Seizure');
    await addPhenotype('glob', 'Global developmental delay');
    await userEvent.click(page.getByRole('button', { name: 'Move Global developmental delay up' }));
    // At the top, its up button is disabled: the focus moves to its down button.
    await expect.element(page.getByRole('button', { name: 'Move Global developmental delay down' })).toHaveFocus();

    await userEvent.click(page.getByRole('button', { name: 'Create analysis' }));

    await expect.poll(create.lastBody).toEqual({
      code: 'NEW_1',
      name_en: 'New analysis',
      name_fr: 'Nouvelle analyse',
      case_type_code: 'somatic',
      priority_code: 'routine',
      diagnosis_lab_codes: ['LDM-CHUSJ'],
      phenotype_ids: ['HP:0001263', 'HP:0001250'],
    });
    await expect.element(page.getByText('Analysis created.')).toBeInTheDocument();
  });

  it('sends back every field of the edited analysis, as the update replaces it', async () => {
    const bodies: unknown[] = [];
    worker.use(
      http.put(`${CATALOG_API}/:code`, async ({ request }) => {
        bodies.push(await request.json());
        return new HttpResponse(null, { status: 200 });
      }),
    );
    await renderSection();

    await userEvent.click(page.getByRole('button', { name: 'Whole genome analysis' }));
    await userEvent.fill(page.getByRole('textbox', { name: /^Name \(English\)/ }), 'Genome');
    await userEvent.click(page.getByRole('button', { name: 'Save' }));

    await expect
      .poll(() => bodies.at(-1))
      .toEqual({
        name_en: 'Genome',
        name_fr: 'Analyse du génome entier',
        case_type_code: 'germline',
        priority_code: 'urgent',
        diagnosis_lab_codes: ['LDM-CHUSJ'],
        primary_condition: 'MONDO:0700092',
        phenotype_ids: ['HP:0001250', 'HP:0001263'],
      });
    await expect.element(page.getByText('Analysis updated.')).toBeInTheDocument();
  });

  it('keeps a shortened condition search instead of putting the current condition back', async () => {
    worker.use(
      http.get('*/api/:tenant/mondo/autocomplete', () =>
        HttpResponse.json([{ source: { id: 'MONDO:0005027', name: 'epilepsy' } }]),
      ),
    );
    await renderSection();
    await userEvent.click(page.getByRole('button', { name: 'Whole genome analysis' }));
    const condition = page.getByRole('combobox', { name: 'Primary condition' });

    await userEvent.fill(condition, 'epil');
    await expect.element(page.getByRole('option', { name: /epilepsy/ })).toBeInTheDocument();
    await userEvent.fill(condition, 'ep');
    await expect.element(page.getByText('Type to search')).toBeInTheDocument();
    // Past the search debounce, when the options switch back.
    await new Promise(resolve => setTimeout(resolve, 600));

    expect(condition.element()).toHaveValue('ep');
  });

  it('shows a code that already exists on the code field', async () => {
    recordRequests('post', CATALOG_API, conflict(409, 'code'));
    await renderSection();
    await fillRequiredFields();

    await userEvent.click(page.getByRole('button', { name: 'Create analysis' }));

    await expect
      .element(page.getByRole('textbox', { name: /^Code/ }))
      .toHaveAccessibleDescription(/An analysis with this code already exists\./);
  });

  it('shows an unknown condition on the primary condition field', async () => {
    recordRequests('post', CATALOG_API, conflict(422, 'primary_condition'));
    await renderSection();
    await fillRequiredFields();

    await userEvent.click(page.getByRole('button', { name: 'Create analysis' }));

    await expect
      .element(page.getByRole('combobox', { name: 'Primary condition' }))
      .toHaveAccessibleDescription(/This condition is not in MONDO\./);
    await expect.element(page.getByText('Primary condition', { exact: true })).toHaveClass(/text-destructive/);
  });

  it('explains that an analysis used by a case cannot be deleted', async () => {
    worker.use(http.delete(`${CATALOG_API}/:code`, conflict(409, '')));
    await renderSection();

    await userEvent.click(page.getByRole('button', { name: 'Analysis actions' }));
    await userEvent.click(page.getByRole('menuitem', { name: 'Delete' }));
    await userEvent.click(page.getByRole('button', { name: 'Delete analysis' }));

    await expect
      .element(page.getByText("This analysis is used by at least one case, so it can't be deleted."))
      .toBeInTheDocument();
  });
});
