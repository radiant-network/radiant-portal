import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';

import type { GenePanelDetail } from '@/api/api';
import { Alert, AlertDescription } from '@/components/base/shadcn/alert';
import { useI18n } from '@/components/hooks/i18n';
import { useTenant } from '@/components/hooks/use-tenant';

import GenePanelGenesTable from './gene-panel-genes-table';
import GenePanelReadFooter from './gene-panel-read-footer';
import GenePanelsSearch from './gene-panels-search';
import GenePanelsSelectionSummary from './gene-panels-selection-summary';
import GenePanelsToolbarButton from './gene-panels-toolbar-button';
import { matchesGene } from './gene-panels-utils';
import { useGenePanelVersionGenes } from './use-gene-panels';
import { useGenePanelsExport } from './use-gene-panels-export';

type GenePanelGenesTabProps = {
  panel: GenePanelDetail;
  canManage: boolean;
  onClose: () => void;
  onDelete: () => void;
};

function GenePanelGenesTab({ panel, canManage, onClose, onDelete }: GenePanelGenesTabProps) {
  const { t } = useI18n();
  const { tenant } = useTenant();
  const exportPanels = useGenePanelsExport();
  const {
    data: genes,
    error,
    isLoading,
  } = useGenePanelVersionGenes(tenant, { panelId: panel.id, version: panel.version });
  const [search, setSearch] = useState('');

  const shownGenes = useMemo(() => (genes ?? []).filter(gene => matchesGene(gene, search)), [genes, search]);

  return (
    <>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-6">
        {error && (
          <Alert variant="error" bordered>
            <AlertDescription>{t('admin.gene_panels.genes.error')}</AlertDescription>
          </Alert>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <GenePanelsSearch value={search} onChange={setSearch} label={t('admin.gene_panels.genes.search')} />
          <GenePanelsToolbarButton
            onClick={() => exportPanels([{ panel_id: panel.id }])}
            disabledReason={panel.version === 0 ? t('admin.gene_panels.genes.none') : undefined}
          >
            <Download />
            {t('admin.gene_panels.export.action')}
          </GenePanelsToolbarButton>
        </div>
        <GenePanelsSelectionSummary
          i18nPrefix="admin.gene_panels.genes"
          total={genes?.length ?? 0}
          shown={shownGenes.length}
        />
        <GenePanelGenesTable genes={shownGenes} isLoading={isLoading} />
      </div>
      <GenePanelReadFooter canManage={canManage} onClose={onClose} onDelete={onDelete} />
    </>
  );
}
export default GenePanelGenesTab;
