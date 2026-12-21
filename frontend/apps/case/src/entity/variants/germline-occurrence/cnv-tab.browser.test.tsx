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

import CNVTab from './cnv-tab';

const OCCURRENCES = [{ cnv_id: 'cnv-1', name: 'DRAGEN:GAIN:chr22:23709336-23719924', start: 23709336 }];
const OCCURRENCES_API = '*/api/:tenant/occurrences/germline/cnv/:caseId/:seqId/:taskId';

let list: ReturnType<typeof recordRequests<ListBodyWithSqon>>;
const pageRequest = () => ({ limit: list.lastBody()?.limit, page_index: list.lastBody()?.page_index });

beforeEach(() => {
  list = recordRequests<ListBodyWithSqon>('post', `${OCCURRENCES_API}/list`, OCCURRENCES);
  worker.use(
    http.post(`${OCCURRENCES_API}/count`, () => HttpResponse.json({ count: 100 })),
    http.get('*/api/users/saved_filters', () => HttpResponse.json([])),
  );
});

async function renderTab(config?: PortalConfig, initialEntry = '/case/entity/1225?seq_id=1044&task_id=10') {
  const screen = await renderWithProviders(
    <SWRConfig value={{ dedupingInterval: 0 }}>
      <CNVTab seqId={1} />
    </SWRConfig>,
    { config, path: '/case/entity/:caseId', initialEntry },
  );
  await expect.element(page.getByText('DRAGEN:GAIN:chr22:23709336-23719924')).toBeInTheDocument();
  return screen;
}

describe('Germline CNV table request', () => {
  it('requests the variants of the case, sequencing and task', async () => {
    await renderTab();

    expect(list.lastUrl()?.pathname).toMatch(/\/1225\/1\/10\/list$/);
  });

  it('requests the variants of the gene of the URL, then drops the param', async () => {
    const screen = await renderTab(undefined, '/case/entity/1225?seq_id=1044&task_id=10&gene=BRCA1');

    await expect
      .poll(() => list.lastBody()?.sqon)
      .toEqual({ op: 'and', content: [{ content: { field: 'symbol', value: ['BRCA1'] }, op: TermOperators.In }] });
    expect(new URLSearchParams(screen.router.state.location.search).get('gene')).toBeNull();
  });

  it('requests the variants sorted by Start, descending first', async () => {
    await renderTab();

    await sortBy('#germline_cnv_occurrence', 'Start');

    await expect.poll(() => list.lastBody()?.sort).toEqual([{ field: 'start', order: 'desc' }]);
  });

  it('requests the page shown by the pagination buttons, 30 variants at a time', async () => {
    await renderTab();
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
  germline_cnv_occurrence: {
    ...TEST_PORTAL_CONFIG.germline_cnv_occurrence,
    aggregations: {
      variant: {
        items: [
          { key: 'type', translation_key: 'type', type: FilterTypes.MULTIPLE },
          { key: 'cn', translation_key: 'cn', type: FilterTypes.MULTIPLE },
          {
            key: 'length',
            translation_key: 'cnv_length',
            type: FilterTypes.NUMERICAL,
            defaults: { min: 0, max: 100, defaultOperator: RangeOperators.GreaterThan },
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

describe('Germline CNV facets request', () => {
  beforeEach(() => mockFacets(OCCURRENCES_API, { type: [{ key: 'GAIN', count: 10 }], cn: [{ key: '3', count: 10 }] }));

  it.each([
    ['type', 'GAIN'],
    ['cn', '3'],
  ])('requests the germline CNV variants of the %s facet value', async (field, value) => {
    await renderTab(FACETS_CONFIG);

    await openFacet('Variant', field);
    await checkFirstFacetValue(field);
    await clickDataCy(`facet-apply-button-${field}`);

    await expect
      .poll(() => list.lastBody()?.sqon)
      .toEqual({
        op: 'and',
        content: [{ content: { field, value: [value] }, op: TermOperators.In }],
      });
    expect(list.lastUrl()?.pathname).toMatch(/\/occurrences\/germline\/cnv\/1225\/1\/10\/list$/);
  });

  it('requests the germline CNV variants longer than the numerical facet value', async () => {
    await renderTab(FACETS_CONFIG);

    await applyNumericalFacet('length', { value: '1' });

    await expect
      .poll(() => list.lastBody()?.sqon)
      .toEqual({
        op: 'and',
        content: [{ content: { field: 'length', value: [1] }, op: RangeOperators.GreaterThan }],
      });
  });
});
