import { http, HttpResponse } from 'msw';
import { SWRConfig } from 'swr';
import { beforeEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { ListBodyWithCriteria, VariantCasesFilters, VariantUninterpretedCase } from '@/api/api';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { recordRequests } from '@/components/tests/request-recorder';
import { worker } from '@/components/tests/setup-browser';
import { selectFilterOption } from '@/components/tests/table-filters';
import { sortBy as sortTableBy } from '@/components/tests/table-sort';

import { mockCaseDrawer } from './slider/case-sheet-mocks';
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
  diagnosis_lab_code: [{ key: 'LDM-CHUSJ', label: 'Laboratoire de diagnostic moléculaire' }],
  sex_code: [],
  transmission_mode: [],
  zygosity: [{ key: 'HET', label: 'HET' }],
};

const DEFAULT_SORT = [
  { field: 'updated_on', order: 'desc' },
  { field: 'case_id', order: 'asc' },
  { field: 'seq_id', order: 'desc' },
  { field: 'task_id', order: 'desc' },
];

const TABLE = '#uninterpreted-cases';
const sortBy = (label: string) => sortTableBy(TABLE, label);

let cases: ReturnType<typeof recordRequests<ListBodyWithCriteria>>;
const lastSort = () => cases.lastBody()?.sort;
const searchCriteria = () => cases.lastBody()?.search_criteria;

beforeEach(() => {
  cases = recordRequests<ListBodyWithCriteria>('post', '*/api/:tenant/variants/germline/:locusId/cases/uninterpreted', {
    count: 1,
    list: [CASE],
  });
  worker.use(http.get('*/api/:tenant/variants/germline/cases/filters', () => HttpResponse.json(CASES_FILTERS)));
});

const caseRow = () => expect.element(page.getByRole('button', { name: '1225' })).toBeInTheDocument();

async function renderTable() {
  await renderWithProviders(
    <SWRConfig value={{ dedupingInterval: 0 }}>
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

describe('Uninterpreted cases table filters request', () => {
  it('requests the cases of the selected diagnostic lab', async () => {
    await renderTable();

    await selectFilterOption('diagnosis_lab_code', 'LDM-CHUSJ');

    await expect.poll(searchCriteria).toEqual([{ field: 'diagnosis_lab_code', value: ['LDM-CHUSJ'] }]);
  });

  it('requests the cases matching two filters', async () => {
    await renderTable();

    await selectFilterOption('diagnosis_lab_code', 'LDM-CHUSJ');
    await selectFilterOption('zygosity', 'HET');

    await expect.poll(searchCriteria).toEqual([
      { field: 'diagnosis_lab_code', value: ['LDM-CHUSJ'] },
      { field: 'zygosity', value: ['HET'] },
    ]);
  });
});

describe('Uninterpreted cases drawer', () => {
  it('opens the drawer of the case clicked', async () => {
    const drawer = mockCaseDrawer();
    await renderTable();

    await userEvent.click(page.getByRole('button', { name: `${CASE.case_id}` }));

    await expect.element(page.getByRole('dialog')).toBeVisible();
    await drawer.caseRequested(CASE.case_id);
  });
});
