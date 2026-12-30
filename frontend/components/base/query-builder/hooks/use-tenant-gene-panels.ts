import useSWR from 'swr';

import type { GenePanelFilterValue } from '@/api/api';
import { useTenant } from '@/components/hooks/use-tenant';
import { genePanelsApi } from '@/utils/api';

export const tenantGenePanelsKey = (tenant: string) => `tenant-gene-panels-${tenant}`;

/** Panels of the « My Network » filter, with their name and current version. */
export function useTenantGenePanels({ enabled = true }: { enabled?: boolean } = {}) {
  const { tenant } = useTenant();
  return useSWR<GenePanelFilterValue[]>(
    enabled ? tenantGenePanelsKey(tenant) : null,
    () => genePanelsApi.getGenePanels(tenant).then(response => response.data),
    { revalidateOnFocus: false },
  );
}
