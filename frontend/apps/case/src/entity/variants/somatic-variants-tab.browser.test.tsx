import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';

import type { CaseEntity } from '@/api/api';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { recordRequests } from '@/components/tests/request-recorder';
import { worker } from '@/components/tests/setup-browser';

import SomaticVariantsTab from './somatic-variants-tab';

const TUMOR_NORMAL_TASK = 1000060;
const TUMOR_ONLY_TASK = 1000061;

const TASKS: Record<string, object[]> = {
  somatic_snv_tn: [{ id: TUMOR_NORMAL_TASK, created_on: '2026-10-01T12:00:00Z', pipeline_version: '1.0' }],
  somatic_snv_to: [{ id: TUMOR_ONLY_TASK, created_on: '2026-10-01T12:00:00Z', pipeline_version: '1.0' }],
  somatic_cnv: [],
};

const CASE_ENTITY = {
  case_id: 1226,
  members: [{ patient_id: 1, relationship_to_proband: 'proband' }],
  sequencing_experiments: [{ seq_id: 1047, patient_id: 1, has_variants: true, relationship_to_proband: 'proband' }],
} as unknown as CaseEntity;

const OCCURRENCES_API = '*/api/:tenant/occurrences/somatic/snv/:caseId/:seqId/:taskId';

let list: ReturnType<typeof recordRequests>;

beforeEach(() => {
  list = recordRequests('post', `${OCCURRENCES_API}/list`, [{ locus_id: '1', hgvsg: 'chr1:g.1000A>G' }]);
  worker.use(
    http.post(`${OCCURRENCES_API}/count`, () => HttpResponse.json({ count: 1 })),
    http.get('*/api/users/saved_filters', () => HttpResponse.json([])),
    http.get('*/api/:tenant/cases/:caseId/:seqId/tasks_with_occurrences', ({ request }) =>
      HttpResponse.json(TASKS[new URL(request.url).searchParams.get('data_type')!]),
    ),
  );
});

describe('Somatic variants tab request', () => {
  it.each([
    ['snv-tn', TUMOR_NORMAL_TASK],
    ['snv-to', TUMOR_ONLY_TASK],
  ])('requests the %s variants of the task of that section', async (section, task) => {
    await renderWithProviders(<SomaticVariantsTab caseEntity={CASE_ENTITY} isLoading={false} />, {
      path: '/case/entity/:caseId',
      initialEntry: `/case/entity/1226?tab=variants&seq_id=1047&variant_section=${section}`,
    });
    await expect.element(page.getByText('chr1:g.1000A>G')).toBeInTheDocument();

    expect(list.lastUrl()?.pathname).toMatch(new RegExp(`/1226/1047/${task}/list$`));
  });
});
