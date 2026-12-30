import { useCallback } from 'react';
import { toast } from 'sonner';

import type { GenePanelExportItem } from '@/api/api';
import { useI18n } from '@/components/hooks/i18n';
import { useTenant } from '@/components/hooks/use-tenant';
import { getFilenameFromContentDisposition, saveBlob } from '@/components/lib/file-download';
import { genePanelsApi } from '@/utils/api';

import type { PanelVersionRef } from './gene-panels-utils';

const FALLBACK_FILENAME = 'gene-panels.xlsx';

export function toExportItems(sets: PanelVersionRef[]): GenePanelExportItem[] {
  const versionsByPanel = new Map<number, number[]>();
  sets.forEach(({ panelId, version }) =>
    versionsByPanel.set(panelId, [...(versionsByPanel.get(panelId) ?? []), version]),
  );
  return [...versionsByPanel].map(([panel_id, versions]) => ({ panel_id, versions }));
}

/** Without `versions`, a panel is exported in its current version. */
export function useGenePanelsExport() {
  const { t, language } = useI18n();
  const { tenant } = useTenant();

  return useCallback(
    (panels: GenePanelExportItem[]) => {
      const download = async () => {
        const response = await genePanelsApi.exportGenePanels(tenant, { panels }, language, {
          responseType: 'blob',
        });
        const filename = getFilenameFromContentDisposition(response.headers['content-disposition'], FALLBACK_FILENAME);
        saveBlob(response.data as unknown as Blob, filename);
      };

      toast.promise(download(), {
        loading: t('admin.gene_panels.export.loading'),
        success: t('admin.gene_panels.export.success'),
        error: t('admin.gene_panels.export.error'),
      });
    },
    [tenant, language, t],
  );
}
