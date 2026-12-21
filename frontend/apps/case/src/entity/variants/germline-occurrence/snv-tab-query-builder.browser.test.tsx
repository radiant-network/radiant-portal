import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { ListBodyWithSqon } from '@/api/api';
import { AlertDialogProvider } from '@/components/base/dialog/alert-dialog-provider';
import {
  BooleanOperators,
  type ISyntheticSqon,
  type IValueFacet,
  RangeOperators,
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
  openSidebarGroup,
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
          { key: 'symbol', translation_key: 'symbol', type: FilterTypes.MULTIPLE, facetHidden: true },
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

const chromosome: IValueFacet = { content: { field: 'chromosome', value: ['1'] }, op: TermOperators.In };
const variantClass: IValueFacet = { content: { field: 'variant_class', value: ['SNV'] }, op: TermOperators.In };
const query = (id: string, content: IValueFacet[]): ISyntheticSqon => ({ id, op: BooleanOperators.And, content });
const emptyQueryText = 'Use the search tools & facets on the left to build a query';

let list: ReturnType<typeof recordRequests<ListBodyWithSqon>>;
const listSqon = () => list.lastBody()?.sqon;
const queryBars = () => document.querySelectorAll<HTMLElement>('[data-query-active]');
const activePills = () => document.querySelectorAll<HTMLElement>('[data-cy="query-active"] [data-cy="query-pill"]');
const activeOperator = () =>
  document.querySelector('[data-cy="query-active"] [data-cy="query-combiner-operator"]')?.textContent;

beforeEach(() => {
  list = recordRequests<ListBodyWithSqon>('post', `${OCCURRENCES_API}/list`, [
    { locus_id: '1', hgvsg: 'chr1:g.1000A>G', symbol: 'BRCA1' },
  ]);
  mockFacets(OCCURRENCES_API, {
    variant_class: [{ key: 'SNV', count: 10 }],
    chromosome: [
      { key: '1', count: 10 },
      { key: '2', count: 5 },
    ],
  });
  worker.use(
    http.post(`${OCCURRENCES_API}/count`, () => HttpResponse.json({ count: 1 })),
    http.get('*/api/users/saved_filters', () => HttpResponse.json([])),
  );
});

async function renderTab(initialEntry = '/case/entity/1225?seq_id=1044&task_id=10') {
  const screen = await renderWithProviders(
    <AlertDialogProvider>
      <SNVTab seqId={1} />
    </AlertDialogProvider>,
    {
      config: CONFIG,
      path: '/case/entity/:caseId',
      initialEntry,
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
    expect(activePills()).toHaveLength(2);
    expect(activeOperator()).toBe('and');
  });

  it('switches the combiner of two pills to or, then back to and', async () => {
    mockQueryBuilderQueries(APP_ID, [query('q1', [chromosome, variantClass])]);
    await renderTab();

    await clickDataCy('query-combiner-operator');
    await expect.poll(listSqon).toEqual({ op: BooleanOperators.Or, content: [chromosome, variantClass] });
    expect(activeOperator()).toBe('or');

    // The and list is served from the SWR cache of the first render: no new request.
    await clickDataCy('query-combiner-operator');
    await expect.poll(activeOperator).toBe('and');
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
    expect(queryBars()).toHaveLength(3);
    expect(Array.from(combined.querySelectorAll('[data-cy="query-pill"]'), pill => pill.textContent)).toEqual([
      'Q1',
      'Q2',
    ]);
    expect(combined.querySelector('[data-cy="query-combiner-operator"]')?.textContent).toBe(operator);
  });
});

describe('Query builder pills', () => {
  const find = (dataCy: string) => document.querySelector<HTMLElement>(`[data-cy="${dataCy}"]`);
  const start: IValueFacet = { content: { field: 'start', value: [1, 1] }, op: RangeOperators.Between };

  it('builds a first pill, which brings its count and the labels switch', async () => {
    await renderTab();
    expect(find('labels-switch')).toBeNull();

    await openFacet('Variant', 'chromosome');
    await checkFirstFacetValue('chromosome');
    await clickDataCy('facet-apply-button-chromosome');

    await expect.poll(listSqon).toEqual({ op: BooleanOperators.And, content: [chromosome] });
    expect(Array.from(activePills(), pill => pill.textContent)).toEqual([expect.stringContaining('Chromosome')]);
    expect(find('query-active')?.querySelector('[data-cy="query-count"]')).not.toBeNull();
    expect(find('labels-switch')).not.toBeNull();
    expect(find('clear-all-button')).toBeNull();
    expect(find('query-select-checkbox')?.checkVisibility()).toBe(false);
  });

  it('edits a pill from its facet', async () => {
    mockQueryBuilderQueries(APP_ID, [query('q1', [chromosome])]);
    await renderTab();

    await openFacet('Variant', 'chromosome');
    await clickDataCy('facet-checkbox-chromosome-2');
    await clickDataCy('facet-apply-button-chromosome');

    await expect.poll(listSqon).toEqual({
      op: BooleanOperators.And,
      content: [{ ...chromosome, content: { field: 'chromosome', value: ['1', '2'] } }],
    });
    expect(activePills()).toHaveLength(1);
  });

  it('removes a pill with its X, keeping the other one', async () => {
    mockQueryBuilderQueries(APP_ID, [query('q1', [chromosome, variantClass])]);
    await renderTab();

    await userEvent.click(activePills()[0].querySelector<HTMLElement>('[data-cy="query-pill-remove"]')!);

    await expect.poll(listSqon).toEqual({ op: BooleanOperators.And, content: [variantClass] });
    expect(activePills()).toHaveLength(1);
  });

  it('leaves a single empty query once its last pill is removed', async () => {
    mockQueryBuilderQueries(APP_ID, [query('q1', [chromosome])]);
    await renderTab();

    await clickDataCy('query-pill-remove');

    await expect.element(page.getByText(emptyQueryText)).toBeVisible();
    expect(queryBars()).toHaveLength(1);
    expect(activePills()).toHaveLength(0);
  });

  it('adds a new empty active query', async () => {
    mockQueryBuilderQueries(APP_ID, [query('q1', [chromosome])]);
    await renderTab();

    await clickDataCy('new-query-button');

    await expect.poll(() => queryBars().length).toBe(2);
    expect(find('query-active')?.textContent).toContain(emptyQueryText);
    expect(find('clear-all-button')).not.toBeNull();
    expect(find('labels-switch')).not.toBeNull();
    expect(find('query-select-checkbox')?.checkVisibility()).toBe(false);
  });

  it('duplicates a query as the active one', async () => {
    mockQueryBuilderQueries(APP_ID, [query('q1', [chromosome])]);
    await renderTab();

    await clickDataCy('query-duplicate-button');

    await expect.poll(() => queryBars().length).toBe(2);
    expect(queryBars()[1].dataset.queryActive).toBe('true');
    expect(Array.from(activePills(), pill => pill.textContent)).toEqual([expect.stringContaining('Chromosome')]);
  });

  it('edits a numerical pill in its popup', async () => {
    const statistics = recordRequests('post', `${OCCURRENCES_API}/statistics`, { min: 0, max: 100, type: 'integer' });
    mockQueryBuilderQueries(APP_ID, [query('q1', [start])]);
    await renderTab();

    await clickDataCy('query-pill-value');
    const maxInput = () => document.querySelector<HTMLInputElement>('[data-cy="query-pill-editor"] [id="start_max"]');
    await expect.poll(() => statistics.requests.length).toBeGreaterThan(0);
    await expect.poll(() => maxInput()?.value).toBe('1');
    await userEvent.fill(maxInput()!, '9');
    await userEvent.click(
      document.querySelector<HTMLElement>('[data-cy="query-pill-editor"] [data-cy="facet-apply-button-start"]')!,
    );

    await expect.poll(listSqon).toEqual({
      op: BooleanOperators.And,
      content: [{ ...start, content: { field: 'start', value: [1, 9] } }],
    });
    expect(activePills()).toHaveLength(1);
  });

  it('hides the labels of the pills but a numerical one, and shows them back', async () => {
    mockQueryBuilderQueries(APP_ID, [query('q1', [chromosome, start])]);
    await renderTab();
    const CHROMOSOME_LABEL = 'Chromosome';
    const POSITION_LABEL = 'Position';
    const pillTexts = () => Array.from(activePills(), pill => pill.textContent);
    expect(pillTexts()).toEqual([expect.stringContaining(CHROMOSOME_LABEL), expect.stringContaining(POSITION_LABEL)]);

    await clickDataCy('labels-switch');

    await expect.poll(() => pillTexts()[0]).not.toContain(CHROMOSOME_LABEL);
    expect(pillTexts()[1]).toContain(POSITION_LABEL);

    await clickDataCy('labels-switch');

    await expect.poll(() => pillTexts()[0]).toContain(CHROMOSOME_LABEL);
  });
});

describe('Facet list', () => {
  const VARIANT_FACET_COUNT = 3;
  const ALL_CLOSED = Array(VARIANT_FACET_COUNT).fill('facet-state-closed');
  const ALL_OPEN = Array(VARIANT_FACET_COUNT).fill('facet-state-open');
  const facetStates = () =>
    Array.from(document.querySelectorAll<HTMLElement>('[data-cy^="facet-state-"]'), facet => facet.dataset.cy);

  it('expands every facet of the group, then collapses them all', async () => {
    await renderTab();
    await openSidebarGroup('Variant');
    await expect.poll(facetStates).toEqual(ALL_CLOSED);

    await clickDataCy('expand-collapse-button');
    await expect.poll(facetStates).toEqual(ALL_OPEN);

    await clickDataCy('expand-collapse-button');
    await expect.poll(facetStates).toEqual(ALL_CLOSED);
  });
});

describe('Query builder panel', () => {
  const panelToggle = () => document.querySelector<HTMLElement>('[data-cy="query-builder-header"] h3 button')!;
  const pillVisible = () => activePills()[0]?.checkVisibility() ?? false;

  it('collapses and expands the queries', async () => {
    mockQueryBuilderQueries(APP_ID, [query('q1', [chromosome])]);
    await renderTab();
    expect(panelToggle()).toHaveAttribute('data-state', 'open');
    expect(pillVisible()).toBe(true);

    await userEvent.click(panelToggle());

    await expect.poll(pillVisible).toBe(false);
    expect(panelToggle()).toHaveAttribute('data-state', 'closed');

    await userEvent.click(panelToggle());

    await expect.poll(pillVisible).toBe(true);
    expect(panelToggle()).toHaveAttribute('data-state', 'open');
  });
});

describe('Query builder from the table', () => {
  it('adds the gene of a row to the query with its +', async () => {
    const screen = await renderTab();

    await userEvent.click(screen.getByRole('button', { name: 'Add BRCA1 to the query' }));

    await expect.poll(listSqon).toEqual({
      op: BooleanOperators.And,
      content: [{ content: { field: 'symbol', value: ['BRCA1'] }, op: TermOperators.In }],
    });
    expect(Array.from(activePills(), pill => pill.textContent)).toEqual([expect.stringContaining('BRCA1')]);
  });
});

describe('Query builder save filter button', () => {
  const UNSAVED_CLASS = 'text-yellow-500';
  const saveButton = () => page.getByRole('button', { name: 'Save filter' });
  const SAVED_FILTER = {
    id: 'f1',
    name: 'Chromosome 1',
    type: APP_ID,
    queries: [query('q1', [chromosome])],
  };

  it('is disabled while the query has no pill', async () => {
    await renderTab();

    await expect.element(saveButton()).toBeDisabled();
  });

  it('offers to save pills that are not a saved filter', async () => {
    mockQueryBuilderQueries(APP_ID, [query('q1', [chromosome])]);
    await renderTab();

    await expect.element(saveButton()).toBeEnabled();
    await expect.element(saveButton()).not.toHaveClass(UNSAVED_CLASS);
  });

  it('is disabled for an unchanged saved filter, and marks its changes as unsaved', async () => {
    worker.use(http.get('*/api/users/saved_filters', () => HttpResponse.json([SAVED_FILTER])));
    await renderTab();

    await clickDataCy('my-filters-button');
    await userEvent.click(page.getByRole('menuitemradio', { name: 'Chromosome 1' }));
    await expect.poll(listSqon).toEqual({ op: BooleanOperators.And, content: [chromosome] });
    await expect.element(saveButton()).toBeDisabled();

    await openFacet('Variant', 'variant_class');
    await checkFirstFacetValue('variant_class');
    await clickDataCy('facet-apply-button-variant_class');

    await expect.element(saveButton()).toBeEnabled();
    await expect.element(saveButton()).toHaveClass(UNSAVED_CLASS);
  });
});

describe('Query builder queries', () => {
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
    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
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
    await expect.element(page.getByRole('alertdialog')).not.toBeInTheDocument();
    expect(queryBars()).toHaveLength(2);

    await clickDataCy('clear-all-button');
    await clickDataCy('clear-all-confirm');

    await expect.poll(() => queryBars().length).toBe(1);
    await expect.element(page.getByText(emptyQueryText)).toBeVisible();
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

describe('Gene of the URL', () => {
  const brca1: IValueFacet = { content: { field: 'symbol', value: ['BRCA1'] }, op: TermOperators.In };

  it('opens a new query on the gene after the saved queries, then drops the param', async () => {
    mockQueryBuilderQueries(APP_ID, [query('q1', [chromosome])]);
    const screen = await renderTab('/case/entity/1225?seq_id=1044&task_id=10&gene=BRCA1');

    await expect.poll(listSqon).toEqual({ op: BooleanOperators.And, content: [brca1] });
    expect(queryBars()).toHaveLength(2);
    expect(new URLSearchParams(screen.router.state.location.search).get('gene')).toBeNull();
  });

  it('puts the gene in the saved empty query rather than in the active one', async () => {
    mockQueryBuilderQueries(APP_ID, [query('q1', [chromosome]), query('q2', [])]);
    await renderTab('/case/entity/1225?seq_id=1044&task_id=10&gene=BRCA1');

    await expect.poll(listSqon).toEqual({ op: BooleanOperators.And, content: [brca1] });
    expect(queryBars()).toHaveLength(2);
    expect(queryBars()[1].dataset.queryActive).toBe('true');
  });
});
