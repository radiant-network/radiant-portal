import useSWR from 'swr';

import type { AnalysisCatalogResult, ApiError } from '@/api/api';
import { analysisCatalogApi } from '@/utils/api';

async function fetchAnalysisCatalog(tenant: string) {
  const response = await analysisCatalogApi.listAnalysisCatalog(tenant);
  return response.data;
}

export function useAnalysisCatalog(tenant: string) {
  return useSWR<AnalysisCatalogResult[], ApiError>(
    `admin-analysis-catalog-${tenant}`,
    () => fetchAnalysisCatalog(tenant),
    { revalidateOnFocus: false, shouldRetryOnError: false },
  );
}
