import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';

import type { DocumentFilters, ListBodyWithCriteria } from '@/api/api';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { recordRequests } from '@/components/tests/request-recorder';
import { worker } from '@/components/tests/setup-browser';
import { selectFilterOption } from '@/components/tests/table-filters';
import { sortBy } from '@/components/tests/table-sort';

import FilesTab from './files-tab';

const FILES = { list: [{ document_id: 1, name: 'S13224.cram' }], count: 1 };

const FILTERS: DocumentFilters = {
  relationship_to_proband_code: [],
  format_code: [{ key: 'cram', label: 'CRAM' }],
  data_type_code: [{ key: 'alignment', label: 'Aligned Reads' }],
};

let search: ReturnType<typeof recordRequests<ListBodyWithCriteria>>;

beforeEach(() => {
  search = recordRequests<ListBodyWithCriteria>('post', '*/api/:tenant/cases/:caseId/documents/search', FILES);
  worker.use(http.get('*/api/:tenant/cases/:caseId/documents/filters', () => HttpResponse.json(FILTERS)));
});

async function renderTab() {
  const screen = await renderWithProviders(<FilesTab />, {
    path: '/case/entity/:caseId',
    initialEntry: '/case/entity/1225',
  });
  await expect.element(page.getByText('S13224.cram')).toBeInTheDocument();
  return screen;
}

describe('Case files tab request', () => {
  it('requests the files of the case', async () => {
    await renderTab();

    expect(search.lastUrl()?.pathname).toMatch(/\/cases\/1225\/documents\/search$/);
  });

  it('requests the files sorted by relationship to the proband, then latest document and sequencing', async () => {
    await renderTab();

    expect(search.lastBody()?.sort).toEqual([
      { field: 'relationship_to_proband_code', order: 'asc' },
      { field: 'document_id', order: 'desc' },
      { field: 'seq_id', order: 'desc' },
    ]);
  });

  it('requests the files sorted by File Name, ascending first', async () => {
    await renderTab();

    await sortBy('#case-entity-files', 'File Name');

    await expect.poll(() => search.lastBody()?.sort).toEqual([{ field: 'name', order: 'asc' }]);
  });

  it('requests the files of the selected format', async () => {
    await renderTab();

    await selectFilterOption('format_code', 'cram');

    await expect.poll(() => search.lastBody()?.search_criteria).toEqual([{ field: 'format_code', value: ['cram'] }]);
  });

  it('requests the files matching two filters', async () => {
    await renderTab();

    await selectFilterOption('format_code', 'cram');
    await selectFilterOption('data_type_code', 'alignment');

    await expect
      .poll(() => search.lastBody()?.search_criteria)
      .toEqual([
        { field: 'format_code', value: ['cram'] },
        { field: 'data_type_code', value: ['alignment'] },
      ]);
  });
});
