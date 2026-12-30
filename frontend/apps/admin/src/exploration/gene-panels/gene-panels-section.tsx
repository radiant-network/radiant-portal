import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';

import type { GenePanelSummary } from '@/api/api';
import DataTable from '@/components/base/data-table/data-table';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/base/shadcn/card';
import { Skeleton } from '@/components/base/shadcn/skeleton';
import { useI18n } from '@/components/hooks/i18n';
import { useTenant } from '@/components/hooks/use-tenant';
import { useDebounce } from '@/components/hooks/useDebounce';

import type { GenePanelActions } from './cells/gene-panel-actions-cell';
import GenePanelSheet, { type GenePanelTab } from './gene-panel-sheet';
import GenePanelsFilters from './gene-panels-filters';
import { genePanelsDefaultSettings, getGenePanelsColumns, type ListedGenePanel } from './gene-panels-table-settings';
import GenePanelsToolbarButton from './gene-panels-toolbar-button';
import { matchesPanel } from './gene-panels-utils';
import { useGenePanels, useGenePanelsOfGene } from './use-gene-panels';
import { useGenePanelsExport } from './use-gene-panels-export';

type OpenedPanel = {
  summary: GenePanelSummary;
  tab: GenePanelTab;
};

function GenePanelsSection() {
  const { t, language } = useI18n();
  const { tenant } = useTenant();
  const exportPanels = useGenePanelsExport();

  const [search, setSearch] = useState('');
  const [rowSelection, setRowSelection] = useState<Record<string, true>>({});
  const [openedPanel, setOpenedPanel] = useState<OpenedPanel>();

  const { data: panels, error, isLoading } = useGenePanels(tenant);
  const panelsOfGene = useGenePanelsOfGene(tenant, useDebounce(search.trim(), 300));

  const listedPanels = useMemo<ListedGenePanel[]>(() => {
    if (!search.trim()) return panels ?? [];
    return (panels ?? []).flatMap(panel => {
      if (matchesPanel(panel, search)) return [panel];
      const searchedGene = panelsOfGene.get(panel.id);
      return searchedGene?.toLowerCase() === search.trim().toLowerCase() ? [{ ...panel, searchedGene }] : [];
    });
  }, [panels, panelsOfGene, search]);

  const selectedPanels = (panels ?? []).filter(panel => rowSelection[panel.id] && panel.version > 0);

  const actions: GenePanelActions = {
    onOpen: (summary, tab) => setOpenedPanel({ summary, tab }),
    onExport: panel => exportPanels([{ panel_id: panel.id }]),
  };

  const columns = useMemo(() => getGenePanelsColumns(t, actions), [t, language, tenant]);

  return (
    <Card className="min-h-64">
      <CardHeader>
        <CardTitle size="xl">
          {isLoading ? <Skeleton className="h-5 w-40" /> : t('admin.gene_panels.count', { count: panels?.length ?? 0 })}
        </CardTitle>
        <CardDescription>{t('admin.gene_panels.subtitle')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        <DataTable
          id="admin-gene-panels"
          columns={columns}
          data={listedPanels}
          defaultColumnSettings={genePanelsDefaultSettings}
          TableFilters={
            <GenePanelsFilters
              search={search}
              onSearchChange={setSearch}
              total={panels?.length ?? 0}
              shown={listedPanels.length}
              selected={selectedPanels.length}
              onClearSelection={() => setRowSelection({})}
            />
          }
          toolbarActions={
            <GenePanelsToolbarButton
              onClick={() => exportPanels(selectedPanels.map(panel => ({ panel_id: panel.id })))}
              disabledReason={selectedPanels.length === 0 ? t('admin.gene_panels.list.select_one') : undefined}
            >
              <Download />
              {t('admin.gene_panels.export.action')}
            </GenePanelsToolbarButton>
          }
          loadingStates={{ total: isLoading, list: isLoading }}
          hasError={!!error}
          pagination={{ type: 'hidden' }}
          total={listedPanels.length}
          rowSelection={rowSelection}
          onRowSelectionChange={setRowSelection}
          getRowId={panel => String(panel.id)}
          enableRowSelectionColumn
          enableColumnOrdering
          enableFullscreen
          tableIndexResultPosition="hidden"
        />
        {openedPanel && (
          <GenePanelSheet
            {...openedPanel}
            onTabChange={tab => setOpenedPanel({ ...openedPanel, tab })}
            onClose={() => setOpenedPanel(undefined)}
          />
        )}
      </CardContent>
    </Card>
  );
}
export default GenePanelsSection;
