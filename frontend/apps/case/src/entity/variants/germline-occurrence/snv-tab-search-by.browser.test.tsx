import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { ListBodyWithSqon, VariantSearchResult } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import { AlertDialogProvider } from '@/components/base/dialog/alert-dialog-provider';
import { BooleanOperators, TermOperators } from '@/components/base/query-builder/type';
import { FilterTypes, type PortalConfig } from '@/components/cores/applications-config';
import { TEST_PORTAL_CONFIG } from '@/components/tests/portal-config';
import { openSidebarGroup } from '@/components/tests/query-builder';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { recordRequests } from '@/components/tests/request-recorder';
import { worker } from '@/components/tests/setup-browser';
import { clickDataCy } from '@/components/tests/table-filters';

import SNVTab from './snv-tab';

const OCCURRENCES_API = '*/api/:tenant/occurrences/germline/snv/:caseId/:seqId/:taskId';
const HGVSG = 'chr11:g.5227002T>A';

const CONFIG: PortalConfig = {
  ...TEST_PORTAL_CONFIG,
  germline_snv_occurrence: {
    ...TEST_PORTAL_CONFIG.germline_snv_occurrence,
    aggregations: {
      variant: {
        items: [{ key: 'search_by_hgvsg', translation_key: 'search_by_hgvsg', type: FilterTypes.SEARCH_BY_VARIANT }],
      },
      gene: {
        items: [{ key: 'search_by_symbol', translation_key: 'search_by_symbol', type: FilterTypes.SEARCH_BY }],
      },
    },
  },
};

const TEXTS = {
  en: {
    geneGroup: 'Gene',
    variantGroup: 'Variant',
    genePlaceholder: 'e.g. BRAF, ENSG00000157764',
    geneTooltip: 'Enter a Gene Symbol or Ensembl ID',
    genePill: 'Gene Symbol',
    variantPlaceholder: 'e.g. 10-100063679-C-T, rs341',
    variantTooltip: 'Enter a locus, HGVSg, dbSNP ID or ClinVar ID',
    variantPill: 'Variant ID',
    not_found_in_run: 'Variant not found',
    unrecognized_format: 'Invalid format',
  },
  fr: {
    geneGroup: 'Gène',
    variantGroup: 'Variant',
    genePlaceholder: 'ex. BRAF, ENSG00000157764',
    geneTooltip: 'Recherche par symbole et Ensembl ID',
    genePill: 'Symbole',
    variantPlaceholder: 'ex. 10-100063679-C-T, rs341',
    variantTooltip: 'Recherche par locus, HGVSg, ID dbSNP ou ID ClinVar',
    variantPill: 'ID du variant',
    not_found_in_run: 'Variant introuvable',
    unrecognized_format: 'Format invalide',
  },
};
type Language = keyof typeof TEXTS;
const LANGUAGES = Object.keys(TEXTS) as Language[];

const found = (hgvsg = HGVSG): VariantSearchResult => ({
  status: 'found',
  normalized_input: 'rs334',
  variants: [{ hgvsg, locus: '11-5227002-T-A', locus_id: '1', symbol: 'HBB', aa_change: 'p.Glu7Val' }],
});

let list: ReturnType<typeof recordRequests<ListBodyWithSqon>>;
let search: ReturnType<typeof recordRequests<{ input: string }>>;
let searchResult: VariantSearchResult;
const listSqon = () => list.lastBody()?.sqon;
const filteredBy = (field: string, value: string[]) => ({
  op: BooleanOperators.And,
  content: [{ content: { field, value }, op: TermOperators.In }],
});

beforeEach(() => {
  searchResult = found();
  list = recordRequests<ListBodyWithSqon>('post', `${OCCURRENCES_API}/list`, [{ locus_id: '1', hgvsg: HGVSG }]);
  search = recordRequests<{ input: string }>('post', `${OCCURRENCES_API}/search`, () => searchResult);
  worker.use(
    http.post(`${OCCURRENCES_API}/count`, () => HttpResponse.json({ count: 1 })),
    http.get('*/api/users/saved_filters', () => HttpResponse.json([])),
    http.get('*/api/:tenant/genes/autocomplete', () =>
      HttpResponse.json([{ source: { name: 'BRAF', id: 'ENSG00000157764' } }]),
    ),
  );
});

afterEach(async () => {
  await i18n.changeLanguage('en');
});

async function renderTab(group: 'geneGroup' | 'variantGroup', language: Language = 'en') {
  await i18n.changeLanguage(language);
  await renderWithProviders(
    <AlertDialogProvider>
      <SNVTab seqId={1} />
    </AlertDialogProvider>,
    {
      config: CONFIG,
      path: '/case/entity/:caseId',
      initialEntry: '/case/entity/1225?seq_id=1044&task_id=10',
    },
  );
  await expect.element(page.getByRole('table')).toBeInTheDocument();
  await openSidebarGroup(TEXTS[language][group]);
}

const message = () => document.querySelector('[data-cy="search-by-variant-message"][role="status"]')?.textContent;
/** Hovers the info icon of a search facet, once the tooltip of the sidebar group just clicked is closed. */
async function hoverSearchTooltip(field: string) {
  // Leaves the sidebar group first: while the pointer stays on it, its tooltip can open again.
  await userEvent.hover(document.querySelector<HTMLElement>(`[data-cy="search-facet-${field}"] label`)!);
  await userEvent.keyboard('{Escape}');
  await expect.poll(() => document.querySelector('[role="tooltip"]')).toBeNull();
  await userEvent.hover(document.querySelector<HTMLElement>(`[data-cy="search-facet-tooltip-${field}"]`)!);
}

const pills = () => document.querySelectorAll('[data-cy="query-active"] [data-cy="query-pill"]');

describe('Search by gene', () => {
  it.each(LANGUAGES)(
    'describes the input with the accepted formats, also shown in a tooltip, in %s',
    async language => {
      const texts = TEXTS[language];
      await renderTab('geneGroup', language);

      await expect.element(page.getByPlaceholder(texts.genePlaceholder)).toHaveAccessibleDescription(texts.geneTooltip);
      await hoverSearchTooltip('symbol');
      await expect.element(page.getByRole('tooltip', { name: texts.geneTooltip })).toBeInTheDocument();
    },
  );

  it.each(LANGUAGES)('filters the variants on the gene picked among the suggestions, in %s', async language => {
    const texts = TEXTS[language];
    await renderTab('geneGroup', language);

    await userEvent.fill(page.getByPlaceholder(texts.genePlaceholder), 'bra');
    const braf = page.getByRole('option', { name: /BRAF/ });
    await userEvent.hover(braf);
    await userEvent.click(braf);

    await expect.poll(listSqon).toEqual(filteredBy('symbol', ['BRAF']));
    await expect.element(page.getByText(texts.genePill, { exact: true })).toBeInTheDocument();
  });
});

describe('Search by variant', () => {
  const input = (language: Language = 'en') => page.getByPlaceholder(TEXTS[language].variantPlaceholder);
  const submit = async (value: string, language: Language = 'en') => {
    await userEvent.fill(input(language), value);
    await userEvent.keyboard('{Enter}');
  };

  it.each(LANGUAGES)(
    'describes the input with the accepted formats, also shown in a tooltip, in %s',
    async language => {
      const texts = TEXTS[language];
      await renderTab('variantGroup', language);

      await expect.element(input(language)).toHaveAccessibleDescription(expect.stringContaining(texts.variantTooltip));
      await hoverSearchTooltip('hgvsg');
      await expect.element(page.getByRole('tooltip', { name: texts.variantTooltip })).toBeInTheDocument();
    },
  );

  it.each(LANGUAGES)(
    'sends the input as typed and filters the variants on the variant found, in %s',
    async language => {
      await renderTab('variantGroup', language);

      await submit(' RS334 ', language);

      await expect.poll(search.lastBody).toEqual({ input: 'RS334' });
      await expect.poll(listSqon).toEqual(filteredBy('hgvsg', [HGVSG]));
      await expect.element(page.getByText(TEXTS[language].variantPill, { exact: true })).toBeInTheDocument();
      await expect.element(page.getByText(HGVSG, { exact: true }).first()).toBeInTheDocument();
    },
  );

  it('keeps a variant once in the pill when it is found twice', async () => {
    await renderTab('variantGroup');

    searchResult = { ...found(), normalized_input: '11-5227002-T-A' };
    await submit('11-5227002-T-A');
    await expect.poll(listSqon).toEqual(filteredBy('hgvsg', [HGVSG]));
    searchResult = found();
    await submit('rs334');

    await expect.poll(message).toContain('rs334');
    expect(pills()).toHaveLength(1);
    expect(pills()[0].textContent!.split(HGVSG)).toHaveLength(2);
    expect(listSqon()).toEqual(filteredBy('hgvsg', [HGVSG]));
  });

  it('clears and focuses the input, and announces the variant found', async () => {
    await renderTab('variantGroup');

    await submit('rs334');

    await expect.poll(message).toBe(`rs334 → ${HGVSG} · HBB p.Glu7Val`);
    await expect.element(input()).toHaveValue('');
    await expect.element(input()).toHaveFocus();
    await expect.poll(listSqon).toEqual(filteredBy('hgvsg', [HGVSG]));
  });

  it.each(
    LANGUAGES.flatMap(language =>
      (['not_found_in_run', 'unrecognized_format'] as const).map(status => [status, language]),
    ),
  )('shows a dialog and adds no pill when the search answers %s, in %s', async (status, language) => {
    searchResult = { status, variants: [] };
    await renderTab('variantGroup', language);

    await submit(status === 'unrecognized_format' ? 'BRAF' : 'rs999999999', language);

    await expect.element(page.getByRole('alertdialog', { name: TEXTS[language][status] })).toBeVisible();
    await clickDataCy('search-by-variant-dialog-close');
    await expect.element(page.getByRole('alertdialog')).not.toBeInTheDocument();
    expect(pills()).toHaveLength(0);
  });

  it('opens no editor from the Variant ID pill', async () => {
    await renderTab('variantGroup');
    await submit('rs334');
    await expect.poll(listSqon).toEqual(filteredBy('hgvsg', [HGVSG]));

    await userEvent.click(pills()[0] as HTMLElement);

    expect(document.querySelector('[data-cy="query-pill-editor"]')).toBeNull();
  });
});
