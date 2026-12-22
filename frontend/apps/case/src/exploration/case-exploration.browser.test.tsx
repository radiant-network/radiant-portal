import { http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { ListBodyWithCriteria } from '@/api/api';
import { httpCaseFiltersApiResponse } from '@/components/stories/api/api-case';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { recordRequests } from '@/components/tests/request-recorder';
import { worker } from '@/components/tests/setup-browser';
import { clickDataCy, selectFilterOption } from '@/components/tests/table-filters';
import { sortBy } from '@/components/tests/table-sort';

import { PROTECTED_LAYOUT_ROUTE_ID } from '../components/case-assignment';

import App from './case-exploration';

const CASES = {
  list: [{ case_id: 1225, submitter_proband_id: 'MRN-283775', status_code: 'in_progress', assignees: [] }],
  count: 1,
};

let search: ReturnType<typeof recordRequests<ListBodyWithCriteria>>;
const searchCriteria = () => search.lastBody()?.search_criteria;

beforeEach(() => {
  search = recordRequests<ListBodyWithCriteria>('post', '*/api/:tenant/cases/search', CASES);
  worker.use(
    http.get('*/api/:tenant/cases/filters', httpCaseFiltersApiResponse),
    http.get('*/api/:tenant/cases/autocomplete', () =>
      Response.json([
        { type: 'case_id', value: '1225' },
        { type: 'patient_id', value: '1225' },
      ]),
    ),
  );
});

async function renderPage() {
  const screen = await renderWithProviders(<App />, {
    routeId: PROTECTED_LAYOUT_ROUTE_ID,
    loaderData: { sub: 'test-user' },
  });
  await expect.element(page.getByText('MRN-283775')).toBeInTheDocument();
  return screen;
}

describe('Cases page request', () => {
  it('requests the first page of 30 cases', async () => {
    await renderPage();

    await expect
      .poll(() => ({ limit: search.lastBody()?.limit, page_index: search.lastBody()?.page_index }))
      .toEqual({ limit: 30, page_index: 0 });
  });

  it('requests the cases of the searched case', async () => {
    const screen = await renderPage();

    await userEvent.type(screen.getByPlaceholder('Case, patient, MRN, sample or run'), '1225');
    await clickDataCy('table-filters-search-item-1225::case_id');

    await expect.poll(searchCriteria).toEqual([{ field: 'case_id', value: ['1225'] }]);
  });

  it('requests the cases sorted by Case, descending first', async () => {
    await renderPage();

    await sortBy('#case-exploration', 'Case');

    await expect.poll(() => search.lastBody()?.sort).toEqual([{ field: 'case_id', order: 'desc' }]);
  });

  it('requests the cases of the selected priority', async () => {
    await renderPage();

    await selectFilterOption('priority_code', 'asap');

    await expect.poll(searchCriteria).toEqual([{ field: 'priority_code', value: ['asap'] }]);
  });

  it('requests the cases matching two filters', async () => {
    await renderPage();

    await selectFilterOption('priority_code', 'asap');
    await selectFilterOption('status_code', 'submitted');

    await expect.poll(searchCriteria).toEqual([
      { field: 'priority_code', value: ['asap'] },
      { field: 'status_code', value: ['submitted'] },
    ]);
  });

  it('sends the vital status filter as the proband life status field', async () => {
    localStorage.setItem('case-exploration-filters', JSON.stringify({ life_status_code: ['deceased'] }));

    await renderPage();

    await expect.poll(searchCriteria).toEqual([{ field: 'proband_life_status_code', value: ['deceased'] }]);
  });
});
