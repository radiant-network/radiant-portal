import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { ListBodyWithSqon } from '@/api/api';
import {
  BooleanOperators,
  type ISyntheticSqon,
  type IValueFacet,
  TermOperators,
} from '@/components/base/query-builder/type';
import { FilterTypes, type PortalConfig } from '@/components/cores/applications-config';
import { TEST_PORTAL_CONFIG } from '@/components/tests/portal-config';
import {
  checkFirstFacetValue,
  mockFacets,
  mockQueryBuilderQueries,
  openFacet,
  openMoreActions,
} from '@/components/tests/query-builder';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { recordRequests } from '@/components/tests/request-recorder';
import { worker } from '@/components/tests/setup-browser';
import { clickDataCy } from '@/components/tests/table-filters';

import SNVTab from './snv-tab';

const APP_ID = 'germline_snv_occurrence';
const OCCURRENCES_API = '*/api/:tenant/occurrences/germline/snv/:caseId/:seqId/:taskId';

const CONFIG: PortalConfig = {
  ...TEST_PORTAL_CONFIG,
  germline_snv_occurrence: {
    ...TEST_PORTAL_CONFIG.germline_snv_occurrence,
    aggregations: {
      variant: {
        items: [
          { key: 'variant_class', translation_key: 'variant_class', type: FilterTypes.MULTIPLE },
          { key: 'chromosome', translation_key: 'chromosome', type: FilterTypes.MULTIPLE },
        ],
      },
    },
  },
};

const chromosome: IValueFacet = { content: { field: 'chromosome', value: ['1'] }, op: TermOperators.In };
const variantClass: IValueFacet = { content: { field: 'variant_class', value: ['SNV'] }, op: TermOperators.In };
const query = (id: string, content: IValueFacet[]): ISyntheticSqon => ({ id, op: BooleanOperators.And, content });

let list: ReturnType<typeof recordRequests<ListBodyWithSqon>>;
const listSqon = () => list.lastBody()?.sqon;

beforeEach(() => {
  list = recordRequests<ListBodyWithSqon>('post', `${OCCURRENCES_API}/list`, [
    { locus_id: '1', hgvsg: 'chr1:g.1000A>G' },
  ]);
  mockFacets(OCCURRENCES_API, { variant_class: [{ key: 'SNV', count: 10 }], chromosome: [{ key: '1', count: 10 }] });
  worker.use(
    http.post(`${OCCURRENCES_API}/count`, () => HttpResponse.json({ count: 1 })),
    http.get('*/api/users/saved_filters', () => HttpResponse.json([])),
  );
});

async function renderTab() {
  const screen = await renderWithProviders(<SNVTab seqId={1} />, {
    config: CONFIG,
    path: '/case/entity/:caseId',
    initialEntry: '/case/entity/1225?seq_id=1044&task_id=10',
  });
  await expect.element(page.getByText('chr1:g.1000A>G')).toBeInTheDocument();
  return screen;
}

describe('Query builder sqon request', () => {
  it('combines a second pill with and', async () => {
    mockQueryBuilderQueries(APP_ID, [query('q1', [chromosome])]);
    await renderTab();

    await openFacet('Variant', 'variant_class');
    await checkFirstFacetValue('variant_class');
    await clickDataCy('facet-apply-button-variant_class');

    await expect.poll(listSqon).toEqual({ op: BooleanOperators.And, content: [chromosome, variantClass] });
  });

  it('combines two pills with or once the combiner is switched', async () => {
    mockQueryBuilderQueries(APP_ID, [query('q1', [chromosome, variantClass])]);
    await renderTab();

    await clickDataCy('query-combiner-operator');

    await expect.poll(listSqon).toEqual({ op: BooleanOperators.Or, content: [chromosome, variantClass] });
  });

  it('sends a pill applied with None of as not-in', async () => {
    await renderTab();

    await openFacet('Variant', 'chromosome');
    await checkFirstFacetValue('chromosome');
    await openMoreActions('facet-apply-button-chromosome');
    await clickDataCy('menu-item-not_in');

    await expect.poll(listSqon).toEqual({
      op: BooleanOperators.And,
      content: [{ ...chromosome, op: TermOperators.NotIn }],
    });
  });

  it.each([
    [BooleanOperators.And, false],
    [BooleanOperators.Or, true],
  ])('combines two queries with %s', async (operator, fromMenu) => {
    mockQueryBuilderQueries(APP_ID, [query('q1', [chromosome]), query('q2', [variantClass])]);
    await renderTab();

    const checkboxes = () => document.querySelectorAll<HTMLElement>('[data-cy="query-select-checkbox"]');
    await expect.poll(() => checkboxes().length).toBe(2);
    await userEvent.click(checkboxes()[0]);
    await userEvent.click(checkboxes()[1]);
    if (fromMenu) {
      await openMoreActions('combine-queries-button');
      await clickDataCy(`menu-item-combine_${operator}`);
    } else {
      await userEvent.click(page.getByRole('button', { name: 'Combine', exact: true }));
    }

    await expect.poll(listSqon).toEqual({
      op: operator,
      content: [query('q1', [chromosome]), query('q2', [variantClass])],
    });
  });
});
