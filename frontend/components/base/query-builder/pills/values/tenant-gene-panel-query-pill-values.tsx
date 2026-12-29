import { useMemo } from 'react';

import type { GenePanelFilterValue } from '@/api/api';
import { useTenantGenePanels } from '@/components/base/query-builder/hooks/use-tenant-gene-panels';
import QueryPillValues, {
  type QueryPillValuesProps,
} from '@/components/base/query-builder/pills/values/query-pill-values';

function TenantGenePanelQueryPillValues(props: Omit<QueryPillValuesProps, 'labels'>) {
  const { data: panels } = useTenantGenePanels();

  const labels = useMemo(
    () =>
      Object.fromEntries(
        (panels ?? [])
          .filter((panel): panel is GenePanelFilterValue & { label: string } => !!panel.label)
          .map(panel => [panel.key, panel.label]),
      ),
    [panels],
  );

  return <QueryPillValues labels={labels} {...props} />;
}

export default TenantGenePanelQueryPillValues;
