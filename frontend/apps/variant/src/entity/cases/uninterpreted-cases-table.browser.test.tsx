import { http, HttpResponse } from 'msw';
import { SWRConfig } from 'swr';
import { beforeEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';

import type { ListBodyWithCriteria, VariantCasesFilters, VariantUninterpretedCase } from '@/api/api';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { worker } from '@/components/tests/setup-browser';
import { sortBy as sortTableBy } from '@/components/tests/table-sort';

import UninterpretedCasesTable from './uninterpreted-cases-table';

const CASE = {
  case_id: 1225,
  patient_id: 1559,
  seq_id: 1045,
  relationship_to_proband: 'proband',
  observed_phenotypes: [],
} as unknown as VariantUninterpretedCase;

const CASES_FILTERS: VariantCasesFilters = {
  analysis_catalog_code: [],
  classification: [],
  diagnosis_lab_code: [],
  sex_code: [],
  transmission_mode: [],
  zygosity: [],
};

const DEFAULT_SORT = [
  { field: 'updated_on', order: 'desc' },
  { field: 'case_id', order: 'asc' },
  { field: 'seq_id', order: 'desc' },
  { field: 'task_id', order: 'desc' },
];

const TABLE = '#uninterpreted-cases';
const sortBy = (label: string) => sortTableBy(TABLE, label);

let requests: ListBodyWithCriteria[];
const lastSort = () => requests.at(-1)?.sort;

beforeEach(() => {
  requests = [];
  worker.use(
    http.post('*/api/:tenant/variants/germline/:locusId/cases/uninterpreted', async ({ request }) => {
      requests.push((await request.json()) as ListBodyWithCriteria);
      return HttpResponse.json({ count: 1, list: [CASE] });
    }),
    http.get('*/api/:tenant/variants/germline/cases/filters', () => HttpResponse.json(CASES_FILTERS)),
  );
});

const caseRow = () => expect.element(page.getByRole('button', { name: '1225' })).toBeInTheDocument();

async function renderTable() {
  await renderWithProviders(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <UninterpretedCasesTable />
    </SWRConfig>,
    { path: '/variants/entity/:locusId', initialEntry: '/variants/entity/-7757831234369093632' },
  );
  await caseRow();
}

describe('Uninterpreted cases table sort', () => {
  it('requests the latest cases first by default', async () => {
    await renderTable();

    expect(lastSort()).toEqual(DEFAULT_SORT);
  });

  it('requests the cases sorted by Case, descending then ascending', async () => {
    await renderTable();

    await sortBy('Case');
    await expect.poll(lastSort).toEqual([{ field: 'case_id', order: 'desc' }]);
    await caseRow();
    await sortBy('Case');
    await expect.poll(lastSort).toEqual([{ field: 'case_id', order: 'asc' }]);
  });

  it('requests the cases sorted by Relationship, ascending then descending', async () => {
    await renderTable();

    await sortBy('Relationship');
    await expect.poll(lastSort).toEqual([{ field: 'relationship_to_proband_code', order: 'asc' }]);
    await caseRow();
    await sortBy('Relationship');
    await expect.poll(lastSort).toEqual([{ field: 'relationship_to_proband_code', order: 'desc' }]);
  });

  it('requests the cases sorted on a second column within the ties of the first', async () => {
    await renderTable();

    await sortBy('Relationship');
    await expect.poll(lastSort).toEqual([{ field: 'relationship_to_proband_code', order: 'asc' }]);
    await caseRow();
    await sortBy('Case');

    await expect.poll(lastSort).toEqual([
      { field: 'relationship_to_proband_code', order: 'asc' },
      { field: 'case_id', order: 'desc' },
    ]);
  });
});
