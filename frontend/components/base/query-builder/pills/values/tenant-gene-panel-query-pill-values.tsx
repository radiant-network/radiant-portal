import { useMemo } from 'react';
import useSWR from 'swr';

import type { FiltersValue } from '@/api/api';
import QueryPillValues, {
  type QueryPillValuesProps,
} from '@/components/base/query-builder/pills/values/query-pill-values';
import { useTenant } from '@/components/hooks/use-tenant';
import { genePanelsApi } from '@/utils/api';

function TenantGenePanelQueryPillValues(props: Omit<QueryPillValuesProps, 'labels'>) {
  const { tenant } = useTenant();
  const { data: panels } = useSWR<FiltersValue[]>(
    `tenant-gene-panels-${tenant}`,
    () => genePanelsApi.getGenePanels(tenant).then(response => response.data),
    { revalidateOnFocus: false },
  );

  const labels = useMemo(
    () =>
      Object.fromEntries(
        (panels ?? [])
          .filter((panel): panel is FiltersValue & { label: string } => !!panel.label)
          .map(panel => [panel.key, panel.label]),
      ),
    [panels],
  );

  return <QueryPillValues labels={labels} {...props} />;
}

export default TenantGenePanelQueryPillValues;
