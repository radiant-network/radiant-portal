import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { ListBodyWithSqon } from '@/api/api';
import { AlertDialogProvider } from '@/components/base/dialog/alert-dialog-provider';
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
  const screen = await renderWithProviders(
    <AlertDialogProvider>
      <SNVTab seqId={1} />
    </AlertDialogProvider>,
    {
      config: CONFIG,
      path: '/case/entity/:caseId',
      initialEntry: '/case/entity/1225?seq_id=1044&task_id=10',
    },
  );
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
    const combined = document.querySelector('[data-cy="query-active"]')!;
    expect(document.querySelectorAll('[data-query-active]')).toHaveLength(3);
    expect(Array.from(combined.querySelectorAll('[data-cy="query-pill"]'), pill => pill.textContent)).toEqual([
      'Q1',
      'Q2',
    ]);
    expect(combined.querySelector('[data-cy="query-combiner-operator"]')?.textContent).toBe(operator);
  });
});

describe('Query builder queries', () => {
  const queryBars = () => document.querySelectorAll<HTMLElement>('[data-query-active]');
  const inQueryBar = (index: number, dataCy: string) =>
    queryBars()[index].querySelector<HTMLElement>(`[data-cy="${dataCy}"]`)!;
  const combineButton = () => page.getByRole('button', { name: 'Combine', exact: true });

  async function renderTwoQueries() {
    mockQueryBuilderQueries(APP_ID, [query('q1', [chromosome]), query('q2', [variantClass])]);
    await renderTab();
    await expect.poll(listSqon).toEqual({ op: BooleanOperators.And, content: [chromosome] });
  }

  it('lists the variants of the query clicked', async () => {
    await renderTwoQueries();

    await userEvent.click(inQueryBar(1, 'query-count'));

    await expect.poll(listSqon).toEqual({ op: BooleanOperators.And, content: [variantClass] });
  });

  it('removes the pill of a non-active query from that query, keeping the active one', async () => {
    await renderTwoQueries();

    await userEvent.click(inQueryBar(1, 'query-pill-remove'));

    await expect.poll(() => queryBars().length).toBe(1);
    expect(queryBars()[0].dataset.queryActive).toBe('true');
    expect(listSqon()).toEqual({ op: BooleanOperators.And, content: [chromosome] });
  });

  it('deletes a query only once confirmed, and activates the remaining one', async () => {
    await renderTwoQueries();

    await userEvent.click(inQueryBar(0, 'query-delete-button'));
    await clickDataCy('query-delete-cancel');
    expect(queryBars()).toHaveLength(2);

    await userEvent.click(inQueryBar(0, 'query-delete-button'));
    await clickDataCy('query-delete-confirm');

    await expect.poll(() => queryBars().length).toBe(1);
    await expect.poll(listSqon).toEqual({ op: BooleanOperators.And, content: [variantClass] });
  });

  it('clears all queries only once confirmed', async () => {
    await renderTwoQueries();

    await clickDataCy('clear-all-button');
    await clickDataCy('clear-all-cancel');
    expect(queryBars()).toHaveLength(2);

    await clickDataCy('clear-all-button');
    await clickDataCy('clear-all-confirm');

    await expect.poll(() => queryBars().length).toBe(1);
    await expect.element(page.getByText('Use the search tools & facets on the left to build a query')).toBeVisible();
    expect(document.querySelector('[data-cy="clear-all-button"]')).toBeNull();
  });

  it('hides Combine once a selected query is deleted', async () => {
    await renderTwoQueries();
    await userEvent.click(inQueryBar(0, 'query-select-checkbox'));
    await userEvent.click(inQueryBar(1, 'query-select-checkbox'));
    await expect.element(combineButton()).toBeVisible();

    await userEvent.click(inQueryBar(1, 'query-delete-button'));
    await clickDataCy('query-delete-confirm');

    await expect.element(combineButton()).not.toBeInTheDocument();
    expect(document.querySelector('[data-cy="labels-switch"]')).not.toBeNull();
  });
});
