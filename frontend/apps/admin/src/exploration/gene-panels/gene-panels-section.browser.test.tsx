import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { GenePanelDetail, GenePanelExportBody, GenePanelSummary, GenePanelVersionGene } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import { Toaster } from '@/components/base/shadcn/sonner';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { recordRequests } from '@/components/tests/request-recorder';
import { worker } from '@/components/tests/setup-browser';
import { columnTexts, sortBy } from '@/components/tests/table-sort';

import GenePanelsSection from './gene-panels-section';

const PANELS_API = '*/api/:tenant/gene_panels';

const gene = (index: number, symbol: string, since_version = 1): GenePanelVersionGene => ({
  ensembl_id: `ENSG0000000000${index}`,
  symbol,
  since_version,
});

const ACTA1 = gene(1, 'ACTA1');
const DMD = gene(2, 'DMD');
const TTN = gene(3, 'TTN', 2);
const RYR1 = gene(4, 'RYR1');

const MMG: GenePanelSummary = {
  id: 1,
  code: 'MMG',
  name_en: 'Muscle diseases',
  name_fr: 'Maladies musculaires',
  description: 'Every muscle disease',
  created_on: '2026-01-10T12:00:00Z',
  version: 2,
  version_date: '2026-11-20T12:00:00Z',
  version_author: 'Data Manager',
  gene_count: 3,
};

const EPI: GenePanelSummary = {
  id: 2,
  code: 'EPI',
  name_en: 'Epilepsy',
  name_fr: '',
  description: '',
  created_on: '2026-03-05T12:00:00Z',
  version: 1,
  version_date: '2026-03-05T12:00:00Z',
  version_author: '',
  gene_count: 2,
};

const MMG_DETAIL: GenePanelDetail = {
  ...MMG,
  versions: [
    {
      version: 2,
      note: 'Annual review',
      created_on: '2026-11-20T12:00:00Z',
      author: 'Data Manager',
      gene_count: 3,
      added: [TTN],
      removed: [RYR1],
    },
    { version: 1, note: 'Initial version.', created_on: '2026-01-10T12:00:00Z', gene_count: 3, added: [], removed: [] },
  ],
};

const GENES: Record<string, GenePanelVersionGene[]> = {
  '1/1': [ACTA1, DMD, RYR1],
  '1/2': [ACTA1, DMD, TTN],
  '2/1': [DMD, RYR1],
};

beforeEach(() => {
  worker.use(
    http.get(`${PANELS_API}/list`, ({ request }) => {
      const searched = new URL(request.url).searchParams.get('gene');
      if (!searched) return HttpResponse.json([EPI, MMG]);
      return HttpResponse.json(searched.toUpperCase() === 'TTN' ? [{ ...MMG, matched_gene: 'TTN' }] : []);
    }),
    http.get(`${PANELS_API}/:id/versions/:version/genes`, ({ params }) =>
      HttpResponse.json(GENES[`${params.id}/${params.version}`]),
    ),
    http.get(`${PANELS_API}/:id`, ({ params }) =>
      HttpResponse.json(params.id === '1' ? MMG_DETAIL : { ...EPI, versions: [] }),
    ),
  );
});

afterEach(async () => {
  await i18n.changeLanguage('en');
});

async function renderSection() {
  await renderWithProviders(
    <>
      <GenePanelsSection />
      <Toaster />
    </>,
  );
  await expect.element(page.getByRole('button', { name: 'MMG', exact: true })).toBeInTheDocument();
}

const recordExports = () =>
  recordRequests<GenePanelExportBody>('post', `${PANELS_API}/export`, () => new HttpResponse('xlsx'));

const row = (code: string) => page.getByRole('row').filter({ hasText: code });

async function openMenu(code: string, item: string) {
  await userEvent.click(page.getByRole('button', { name: `Actions of ${code}` }));
  await userEvent.click(page.getByRole('menuitem', { name: item, exact: true }));
}

describe('List of the gene panels', () => {
  it('shows the current version of each panel', async () => {
    await renderSection();

    await expect.element(page.getByText('2 gene panels')).toBeInTheDocument();
    await expect.element(row('MMG').getByText('Muscle diseases')).toBeInTheDocument();
    await expect.element(row('MMG').getByRole('button', { name: '3 genes in MMG' })).toBeInTheDocument();
    await expect.element(row('MMG').getByRole('button', { name: 'v2, versions of MMG' })).toBeInTheDocument();
    await expect.element(row('MMG').getByText('2026-11-20')).toBeInTheDocument();
    await expect.element(row('MMG').getByText('Data Manager')).toBeInTheDocument();
    await expect.element(row('MMG').getByText('2026-01-10')).toBeInTheDocument();
  });

  it('shows the French labels when the UI is in French', async () => {
    await i18n.changeLanguage('fr');
    await renderSection();

    await expect.element(page.getByText('2 panels de gènes')).toBeInTheDocument();
    await expect.element(row('MMG').getByText('Maladies musculaires')).toBeInTheDocument();
    await expect.element(row('EPI').getByText('Epilepsy')).toBeInTheDocument();
  });

  it('tells which searched gene a panel contains', async () => {
    await renderSection();

    await userEvent.fill(page.getByRole('textbox', { name: 'Search by code, label or gene' }), 'ttn');

    await expect.element(row('MMG').getByText('contains TTN')).toBeInTheDocument();
    await expect.element(page.getByText('1 shown of 2')).toBeInTheDocument();
    await expect.element(row('EPI')).not.toBeInTheDocument();
  });

  it('sorts by creation date, ascending then descending', async () => {
    await renderSection();

    await sortBy('table', 'Created On');
    await expect.poll(() => columnTexts('table', 5)).toEqual(['2026-01-10', '2026-03-05']);
    await sortBy('table', 'Created On');
    await expect.poll(() => columnTexts('table', 5)).toEqual(['2026-03-05', '2026-01-10']);
  });
});

describe('Information of a gene panel', () => {
  it('shows the code, the label and the description', async () => {
    await renderSection();
    await openMenu('MMG', 'View genes');

    await userEvent.click(page.getByRole('tab', { name: 'Information' }));

    const information = page.getByRole('tabpanel', { name: 'Information' });
    await expect.element(information.getByText('MMG', { exact: true })).toBeVisible();
    await expect.element(information.getByText('Muscle diseases')).toBeVisible();
    await expect.element(information.getByText('Every muscle disease')).toBeVisible();
  });
});

describe('Genes of a gene panel', () => {
  it('shows since which version each gene is present', async () => {
    await renderSection();
    await userEvent.click(page.getByRole('button', { name: '3 genes in MMG' }));
    const sheet = page.getByRole('dialog');

    await expect.element(sheet.getByRole('row').filter({ hasText: 'TTN' }).getByText('v2')).toBeInTheDocument();
    await expect.element(sheet.getByRole('row').filter({ hasText: 'DMD' }).getByText('v1')).toBeInTheDocument();
  });

  it('exports the whole current version when the genes are filtered', async () => {
    const exported = recordExports();
    await renderSection();
    await openMenu('MMG', 'View genes');
    const sheet = page.getByRole('dialog');
    await userEvent.fill(sheet.getByRole('textbox', { name: 'Filter genes' }), 'dm');
    await expect.element(sheet.getByText('1 shown of 3')).toBeVisible();
    await expect.element(sheet.getByText('TTN')).not.toBeInTheDocument();

    await userEvent.click(sheet.getByRole('button', { name: 'Export (Excel)' }));

    await expect.poll(exported.lastBody).toEqual({ panels: [{ panel_id: 1 }] });
  });

  it('exports nothing for a panel without version', async () => {
    const empty = { ...EPI, version: 0, version_date: undefined, gene_count: 0 };
    worker.use(
      http.get(`${PANELS_API}/list`, () => HttpResponse.json([empty, MMG])),
      http.get(`${PANELS_API}/2`, () => HttpResponse.json({ ...empty, versions: [] })),
    );
    await renderSection();

    await userEvent.click(page.getByRole('button', { name: 'Actions of EPI' }));
    await expect.element(page.getByRole('menuitem', { name: 'View genes' })).toBeVisible();
    await expect.element(page.getByRole('menuitem', { name: 'Export (Excel)' })).not.toBeInTheDocument();
    await userEvent.click(page.getByRole('menuitem', { name: 'View genes' }));

    await expect
      .element(page.getByRole('dialog').getByRole('button', { name: 'Export (Excel)' }))
      .toHaveAttribute('aria-disabled', 'true');
  });
});

describe('Versions of a gene panel', () => {
  it('lists the versions newest first, and their genes on demand', async () => {
    await renderSection();
    await openMenu('MMG', 'Version history');
    const versions = page.getByRole('dialog').getByRole('listitem');

    await expect.element(versions.nth(0)).toMatchTextContent(/v2Current3 genes2026-11-20 · Data ManagerAnnual review/);
    await expect.element(versions.nth(1)).toMatchTextContent(/v13 genes2026-01-10Initial version\./);
    await expect.element(page.getByText('Added genes (1)')).not.toBeInTheDocument();

    await userEvent.click(page.getByRole('button', { name: 'Details' }));

    await expect.element(page.getByText('Added genes (1)')).toBeInTheDocument();
    await expect.element(page.getByText('RYR1', { exact: true })).toBeInTheDocument();
  });
});

describe('Export of the gene panels', () => {
  it('exports the current version of the selected panels', async () => {
    const exported = recordExports();
    await renderSection();
    const exportButton = page.getByRole('button', { name: 'Export (Excel)' });
    await expect.element(exportButton).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(row('MMG').getByRole('checkbox', { name: 'Select row', exact: true }));
    await expect.element(page.getByText(/1 panel selected/)).toBeInTheDocument();

    await userEvent.click(exportButton);

    await expect.poll(exported.lastBody).toEqual({ panels: [{ panel_id: 1 }] });
  });

  it('exports the selected versions of a panel', async () => {
    const exported = recordExports();
    await renderSection();
    await openMenu('MMG', 'Version history');
    await userEvent.click(page.getByRole('checkbox', { name: 'Select all the versions' }));

    await userEvent.click(page.getByRole('dialog').getByRole('button', { name: 'Export (Excel)' }));

    await expect.poll(exported.lastBody).toEqual({ panels: [{ panel_id: 1, versions: [1, 2] }] });
  });
});
