import useSWR from 'swr';

import type {
  ApiError,
  GeneCoverageCriteria,
  GeneCoverageListBody,
  GeneCoverageSearchResponse,
  GeneCoverageSummary,
} from '@/api/api';
import { useTenant } from '@/components/hooks/use-tenant';
import { geneCoverageApi } from '@/utils/api';

type SummaryInput = {
  key: 'gene-coverage-summary';
  caseId: number;
  seqId: number;
  criteria: GeneCoverageCriteria;
};

type ListInput = {
  key: 'gene-coverage-list';
  caseId: number;
  seqId: number;
  body: GeneCoverageListBody;
};

const SWR_OPTIONS = { revalidateOnFocus: false, shouldRetryOnError: false, keepPreviousData: true };

export function useGeneCoverageSummary(caseId: number, seqId: number, criteria: GeneCoverageCriteria) {
  const { tenant } = useTenant();
  return useSWR<GeneCoverageSummary, ApiError, SummaryInput>(
    { key: 'gene-coverage-summary', caseId, seqId, criteria },
    async input =>
      (await geneCoverageApi.summarizeGeneCoverage(tenant, input.caseId, input.seqId, { criteria: input.criteria }))
        .data,
    SWR_OPTIONS,
  );
}

export function useGeneCoverageList(caseId: number, seqId: number, body: GeneCoverageListBody) {
  const { tenant } = useTenant();
  return useSWR<GeneCoverageSearchResponse, ApiError, ListInput>(
    { key: 'gene-coverage-list', caseId, seqId, body },
    async input => (await geneCoverageApi.listGeneCoverage(tenant, input.caseId, input.seqId, input.body)).data,
    SWR_OPTIONS,
  );
}
