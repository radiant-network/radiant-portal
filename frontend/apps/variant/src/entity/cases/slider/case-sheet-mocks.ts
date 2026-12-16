import { http, HttpResponse } from 'msw';
import { expect } from 'vitest';

import { TEST_TENANT } from '@/components/tests/render-with-providers';
import { recordRequests } from '@/components/tests/request-recorder';
import { worker } from '@/components/tests/setup-browser';

/** Answers the requests of the case drawer; `caseRequested` waits for the drawer to load the case `caseId` of the tenant. */
export function mockCaseDrawer() {
  worker.use(
    http.get('*/api/:tenant/cases/:caseId/:seqId/tasks_with_occurrences', () => HttpResponse.json([])),
    http.get(
      '*/api/:tenant/occurrences/germline/snv/:caseId/:seqId/:taskId/:locusId/expanded',
      () => new HttpResponse(null, { status: 404 }),
    ),
  );
  const caseEntity = recordRequests('get', '*/api/:tenant/cases/:caseId', () => new Response(null, { status: 404 }));
  return {
    caseRequested: (caseId: number) =>
      expect.poll(() => caseEntity.lastUrl()?.pathname).toMatch(new RegExp(`/api/${TEST_TENANT}/cases/${caseId}$`)),
  };
}
