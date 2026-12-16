import { http, HttpResponse } from 'msw';
import { SWRConfig } from 'swr';
import { beforeEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { ListBodyWithCriteria, VariantInterpretedCase } from '@/api/api';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { worker } from '@/components/tests/setup-browser';
import { sortBy as sortTableBy } from '@/components/tests/table-sort';

import { mockCaseDrawer } from './slider/case-sheet-mocks';
import { CasesFiltersProvider } from './table/filters/cases-filters-context';
import InterpretedCasesTable from './interpreted-cases-table';

const CASE = {
  case_id: 1225,
  patient_id: 1558,
  seq_id: 1044,
  interpretation_updated_on: '2026-10-08T12:00:00Z',
  classification: 'Likely_pathogenic',
  status_code: 'in_progress',
} as unknown as VariantInterpretedCase;

const TABLE = '#interpreted-cases';
const sortBy = (label: string) => sortTableBy(TABLE, label);

let requests: ListBodyWithCriteria[];
const lastSort = () => requests.at(-1)?.sort;

beforeEach(() => {
  requests = [];
  worker.use(
    http.post('*/api/:tenant/variants/germline/:locusId/cases/interpreted', async ({ request }) => {
      requests.push((await request.json()) as ListBodyWithCriteria);
      return HttpResponse.json({ count: 1, list: [CASE] });
    }),
  );
});

const caseRow = () => expect.element(page.getByRole('button', { name: '1225' })).toBeInTheDocument();

async function renderTable() {
  await renderWithProviders(
    <SWRConfig value={{ dedupingInterval: 0 }}>
      <CasesFiltersProvider filters={undefined} isLoading={false}>
        <InterpretedCasesTable />
      </CasesFiltersProvider>
    </SWRConfig>,
    { path: '/variants/entity/:locusId', initialEntry: '/variants/entity/-7757831234369093632' },
  );
  await caseRow();
}

describe('Interpreted cases table sort', () => {
  it('requests the cases by latest interpretation first by default', async () => {
    await renderTable();

    expect(lastSort()).toEqual([{ field: 'interpretation_updated_on', order: 'desc' }]);
  });

  it.each([
    ['Date', 'interpretation_updated_on'],
    ['Classification', 'classification'],
    ['Status', 'status_code'],
  ])('requests the cases sorted by %s, ascending then descending', async (label, field) => {
    await renderTable();

    await sortBy(label);
    await expect.poll(lastSort).toEqual([{ field, order: 'asc' }]);
    await caseRow();
    await sortBy(label);
    await expect.poll(lastSort).toEqual([{ field, order: 'desc' }]);
  });

  it('requests the cases sorted on a second column within the ties of the first', async () => {
    await renderTable();

    await sortBy('Classification');
    await expect.poll(lastSort).toEqual([{ field: 'classification', order: 'asc' }]);
    await caseRow();
    await sortBy('Status');

    await expect.poll(lastSort).toEqual([
      { field: 'classification', order: 'asc' },
      { field: 'status_code', order: 'asc' },
    ]);
  });
});

describe('Interpreted cases drawer', () => {
  it('opens the drawer of the case clicked', async () => {
    const drawer = mockCaseDrawer();
    await renderTable();

    await userEvent.click(page.getByRole('button', { name: `${CASE.case_id}` }));

    await expect.element(page.getByRole('dialog')).toBeVisible();
    await drawer.caseRequested(CASE.case_id);
  });
});
