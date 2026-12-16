import { http, HttpResponse } from 'msw';
import { SWRConfig } from 'swr';
import { beforeEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { ListBodyWithSqon } from '@/api/api';
import { RangeOperators, TermOperators } from '@/components/base/query-builder/type';
import { FilterTypes, type PortalConfig } from '@/components/cores/applications-config';
import { TEST_PORTAL_CONFIG } from '@/components/tests/portal-config';
import { checkFirstFacetValue, mockFacets, openFacet } from '@/components/tests/query-builder';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { recordRequests } from '@/components/tests/request-recorder';
import { worker } from '@/components/tests/setup-browser';
import { clickDataCy } from '@/components/tests/table-filters';
import { sortBy } from '@/components/tests/table-sort';

import { SomaticVariantInterface } from '../constants';

import SomaticSNVTab from './somatic-snv-tab';

const OCCURRENCES = [{ locus_id: '1', seq_id: 1044, task_id: 10, hgvsg: 'chr1:g.1000A>G', variant_class: 'SNV' }];
const OCCURRENCES_API = '*/api/:tenant/occurrences/somatic/snv/:caseId/:seqId/:taskId';

let list: ReturnType<typeof recordRequests<ListBodyWithSqon>>;
const pageRequest = () => ({ limit: list.lastBody()?.limit, page_index: list.lastBody()?.page_index });

beforeEach(() => {
  list = recordRequests<ListBodyWithSqon>('post', `${OCCURRENCES_API}/list`, OCCURRENCES);
  worker.use(
    http.post(`${OCCURRENCES_API}/count`, () => HttpResponse.json({ count: 100 })),
    http.get('*/api/users/saved_filters', () => HttpResponse.json([])),
  );
});

async function renderTab(
  cohort: SomaticVariantInterface.SNV_TN | SomaticVariantInterface.SNV_TO,
  config?: PortalConfig,
) {
  const screen = await renderWithProviders(
    <SWRConfig value={{ dedupingInterval: 0 }}>
      <SomaticSNVTab cohort={cohort} seqId={1} />
    </SWRConfig>,
    { config, path: '/case/entity/:caseId', initialEntry: '/case/entity/1225?seq_id=1044&task_id=10' },
  );
  await expect.element(page.getByText('chr1:g.1000A>G')).toBeInTheDocument();
  return screen;
}

const TABLES = [
  [SomaticVariantInterface.SNV_TN, '#somatic_snv_tn_occurrence'],
  [SomaticVariantInterface.SNV_TO, '#somatic_snv_to_occurrence'],
] as const;

describe.each(TABLES)('Somatic %s table request', (cohort, table) => {
  it('requests the variants of the case, sequencing and task', async () => {
    await renderTab(cohort);

    expect(list.lastUrl()?.pathname).toMatch(/\/1225\/1\/10\/list$/);
  });

  it('requests the variants sorted by Variant, ascending first', async () => {
    await renderTab(cohort);

    await sortBy(table, 'Variant');

    await expect.poll(() => list.lastBody()?.sort).toEqual([{ field: 'hgvsg', order: 'asc' }]);
  });

  it('requests the page shown by the pagination buttons, 30 variants at a time', async () => {
    await renderTab(cohort);
    await expect.poll(pageRequest).toEqual({ limit: 30, page_index: 0 });

    for (const [button, pageIndex] of [
      ['Go to next page', 1],
      ['Go to next page', 2],
      ['Go to previous page', 1],
      ['Go to first page', 0],
    ] as const) {
      await userEvent.click(page.getByRole('button', { name: button }));
      await expect.poll(pageRequest).toEqual({ limit: 30, page_index: pageIndex });
    }
  });
});

const FACETS_CONFIG: PortalConfig = {
  ...TEST_PORTAL_CONFIG,
  somatic_snv_tn_occurrence: {
    ...TEST_PORTAL_CONFIG.somatic_snv_tn_occurrence,
    aggregations: {
      variant: {
        items: [
          { key: 'variant_class', translation_key: 'variant_class', type: FilterTypes.MULTIPLE },
          {
            key: 'start',
            translation_key: 'start',
            type: FilterTypes.NUMERICAL,
            defaults: { min: 0, max: 100, defaultOperator: RangeOperators.Between },
          },
        ],
      },
    },
  },
};

async function applyNumericalFacet(field: string, inputs: Record<string, string>) {
  await openFacet('Variant', field);
  // The facet clears its inputs once the statistics are loaded, which shows the interval.
  await expect.poll(() => document.querySelector(`#${field}_interval`)).not.toBeNull();
  for (const [suffix, value] of Object.entries(inputs)) {
    const input = () => document.querySelector<HTMLInputElement>(`#${field}_${suffix}`);
    await userEvent.type(input()!, value);
    await expect.poll(() => input()?.value).toBe(value);
  }
  await clickDataCy(`facet-apply-button-${field}`);
}

describe('Somatic SNV TN facets request', () => {
  beforeEach(() => mockFacets(OCCURRENCES_API, { variant_class: [{ key: 'SNV', count: 10 }] }));

  it('requests the somatic SNV variants of the multiselect facet value', async () => {
    await renderTab(SomaticVariantInterface.SNV_TN, FACETS_CONFIG);

    await openFacet('Variant', 'variant_class');
    await checkFirstFacetValue('variant_class');
    await clickDataCy('facet-apply-button-variant_class');

    await expect
      .poll(() => list.lastBody()?.sqon)
      .toEqual({
        op: 'and',
        content: [{ content: { field: 'variant_class', value: ['SNV'] }, op: TermOperators.In }],
      });
    expect(list.lastUrl()?.pathname).toMatch(/\/occurrences\/somatic\/snv\/1225\/1\/10\/list$/);
  });

  it('requests the somatic SNV variants of the numerical facet range', async () => {
    await renderTab(SomaticVariantInterface.SNV_TN, FACETS_CONFIG);

    await applyNumericalFacet('start', { min: '1', max: '1' });

    await expect
      .poll(() => list.lastBody()?.sqon)
      .toEqual({
        op: 'and',
        content: [{ content: { field: 'start', value: [1, 1] }, op: RangeOperators.Between }],
      });
  });
});

describe.each(TABLES)('Somatic %s variant drawer', cohort => {
  it('opens the drawer of the variant clicked', async () => {
    const expanded = recordRequests(
      'get',
      `${OCCURRENCES_API}/:locusId/expanded`,
      () => new Response(null, { status: 404 }),
    );
    const caseEntity = recordRequests('get', '*/api/:tenant/cases/:caseId', () => new Response(null, { status: 404 }));
    await renderTab(cohort);

    await userEvent.click(page.getByRole('button', { name: 'chr1:g.1000A>G' }));

    await expect.element(page.getByRole('dialog')).toBeVisible();
    const { seq_id, task_id, locus_id } = OCCURRENCES[0];
    await expect
      .poll(() => expanded.lastUrl()?.pathname)
      .toMatch(new RegExp(`/1225/${seq_id}/${task_id}/${locus_id}/expanded$`));
    // A drawer request still in flight when the handlers reset would fail the next test.
    await expect.poll(() => caseEntity.lastUrl()?.pathname).toMatch(/\/cases\/1225$/);
  });
});

describe.each(TABLES)('Somatic %s query builder from the table', cohort => {
  it('adds the gene of a row to the query with its +', async () => {
    const GENE = 'BRCA1';
    list = recordRequests<ListBodyWithSqon>('post', `${OCCURRENCES_API}/list`, [{ ...OCCURRENCES[0], symbol: GENE }]);
    const screen = await renderTab(cohort);

    await userEvent.click(screen.getByRole('button', { name: `Add ${GENE} to the query` }));

    await expect
      .poll(() => list.lastBody()?.sqon?.content)
      .toEqual([{ content: { field: 'symbol', value: [GENE] }, op: TermOperators.In }]);
  });
});
