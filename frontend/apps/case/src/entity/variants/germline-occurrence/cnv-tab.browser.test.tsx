import { http, HttpResponse } from 'msw';
import { SWRConfig } from 'swr';
import { beforeEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { ListBodyWithSqon } from '@/api/api';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { recordRequests } from '@/components/tests/request-recorder';
import { worker } from '@/components/tests/setup-browser';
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

async function renderTab() {
  const screen = await renderWithProviders(
    <SWRConfig value={{ dedupingInterval: 0 }}>
      <CNVTab seqId={1} />
    </SWRConfig>,
    { path: '/case/entity/:caseId', initialEntry: '/case/entity/1225?seq_id=1044&task_id=10' },
  );
  await expect.element(page.getByText('DRAGEN:GAIN:chr22:23709336-23719924')).toBeInTheDocument();
  return screen;
}

describe('Germline CNV table request', () => {
  it('requests the variants of the case, sequencing and task', async () => {
    await renderTab();

    expect(list.lastUrl()?.pathname).toMatch(/\/1225\/1\/10\/list$/);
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
