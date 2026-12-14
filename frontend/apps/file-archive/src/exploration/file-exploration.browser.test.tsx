import { http, HttpResponse } from 'msw';
import { SWRConfig } from 'swr';
import { beforeEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { DocumentFilters, ListBodyWithCriteria } from '@/api/api';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { recordRequests } from '@/components/tests/request-recorder';
import { worker } from '@/components/tests/setup-browser';
import { selectFilterOption } from '@/components/tests/table-filters';
import { sortBy } from '@/components/tests/table-sort';

import App from './file-exploration';

const FILES = { list: [{ document_id: 1, name: 'S13224.cram' }], count: 100 };

const FILTERS: DocumentFilters = {
  project_code: [{ key: 'N1', label: 'NeuroDev Phase I' }],
  diagnosis_lab_code: [],
  relationship_to_proband_code: [],
  format_code: [{ key: 'cram', label: 'CRAM' }],
  data_type_code: [],
};

let search: ReturnType<typeof recordRequests<ListBodyWithCriteria>>;
const pageRequest = () => ({ limit: search.lastBody()?.limit, page_index: search.lastBody()?.page_index });

beforeEach(() => {
  search = recordRequests<ListBodyWithCriteria>('post', '*/api/:tenant/documents/search', FILES);
  worker.use(http.get('*/api/:tenant/documents/filters', () => HttpResponse.json(FILTERS)));
});

async function renderPage() {
  const screen = await renderWithProviders(
    <SWRConfig value={{ dedupingInterval: 0 }}>
      <App />
    </SWRConfig>,
  );
  await expect.element(page.getByText('S13224.cram')).toBeInTheDocument();
  return screen;
}

describe('Files page request', () => {
  it('requests the files sorted by relationship to the proband, then latest document and sequencing', async () => {
    await renderPage();

    expect(search.lastBody()?.sort).toEqual([
      { field: 'relationship_to_proband_code', order: 'asc' },
      { field: 'document_id', order: 'desc' },
      { field: 'seq_id', order: 'desc' },
    ]);
  });

  it('requests the files sorted by File Name, ascending first', async () => {
    await renderPage();

    await sortBy('#files-archive-list', 'File Name');

    await expect.poll(() => search.lastBody()?.sort).toEqual([{ field: 'name', order: 'asc' }]);
  });

  it('requests the page shown by the pagination buttons, 30 files at a time', async () => {
    await renderPage();
    await expect.poll(pageRequest).toEqual({ limit: 30, page_index: 0 });

    for (const [button, pageIndex] of [
      ['Go to next page', 1],
      ['Go to previous page', 0],
      ['Go to next page', 1],
      ['Go to first page', 0],
    ] as const) {
      await userEvent.click(page.getByRole('button', { name: button }));
      await expect.poll(pageRequest).toEqual({ limit: 30, page_index: pageIndex });
    }
  });

  it('requests the files of the selected project', async () => {
    await renderPage();

    await selectFilterOption('project_code', 'N1');

    await expect.poll(() => search.lastBody()?.search_criteria).toEqual([{ field: 'project_code', value: ['N1'] }]);
  });

  it('requests the files matching two filters', async () => {
    await renderPage();

    await selectFilterOption('project_code', 'N1');
    await selectFilterOption('format_code', 'cram');

    await expect
      .poll(() => search.lastBody()?.search_criteria)
      .toEqual([
        { field: 'format_code', value: ['cram'] },
        { field: 'project_code', value: ['N1'] },
      ]);
  });
});
