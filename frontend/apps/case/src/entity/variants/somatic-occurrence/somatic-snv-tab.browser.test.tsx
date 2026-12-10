import { http, HttpResponse } from 'msw';
import { SWRConfig } from 'swr';
import { beforeEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { ListBodyWithSqon } from '@/api/api';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { recordRequests } from '@/components/tests/request-recorder';
import { worker } from '@/components/tests/setup-browser';
import { sortBy } from '@/components/tests/table-sort';

import { SomaticVariantInterface } from '../constants';

import SomaticSNVTab from './somatic-snv-tab';

const OCCURRENCES = [{ locus_id: '1', hgvsg: 'chr1:g.1000A>G', variant_class: 'SNV' }];
const OCCURRENCES_API = '*/api/:tenant/occurrences/somatic/snv/:caseId/:seqId/:taskId';

let list: ReturnType<typeof recordRequests<ListBodyWithSqon>>;
const pageRequest = () => ({ limit: list.lastBody()?.limit, page_index: list.lastBody()?.page_index });

beforeEach(() => {
  list = recordRequests<ListBodyWithSqon>('post', `${OCCURRENCES_API}/list`, OCCURRENCES);
  worker.use(
    http.post(`${OCCURRENCES_API}/count`, () => HttpResponse.json({ count: 100 })),
    http.get('*/api/users/saved_filters', () => HttpResponse.json([])),
  );
});

async function renderTab(cohort: SomaticVariantInterface.SNV_TN | SomaticVariantInterface.SNV_TO) {
  const screen = await renderWithProviders(
    <SWRConfig value={{ dedupingInterval: 0 }}>
      <SomaticSNVTab cohort={cohort} seqId={1} />
    </SWRConfig>,
    { path: '/case/entity/:caseId', initialEntry: '/case/entity/1225?seq_id=1044&task_id=10' },
  );
  await expect.element(page.getByText('chr1:g.1000A>G')).toBeInTheDocument();
  return screen;
}

const TABLES = [
  [SomaticVariantInterface.SNV_TN, '#somatic_snv_tn_occurrence'],
  [SomaticVariantInterface.SNV_TO, '#somatic_snv_to_occurrence'],
] as const;

describe.each(TABLES)('Somatic %s table request', (cohort, table) => {
  it('requests the variants of the case, sequencing and task', async () => {
    await renderTab(cohort);

    expect(list.lastUrl()?.pathname).toMatch(/\/1225\/1\/10\/list$/);
  });

  it('requests the variants sorted by Variant, ascending first', async () => {
    await renderTab(cohort);

    await sortBy(table, 'Variant');

    await expect.poll(() => list.lastBody()?.sort).toEqual([{ field: 'hgvsg', order: 'asc' }]);
  });

  it('requests the page shown by the pagination buttons, 30 variants at a time', async () => {
    await renderTab(cohort);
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
