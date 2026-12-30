import { useMemo, useState } from 'react';
import { Trans } from 'react-i18next';
import { Blend, Download, Plus } from 'lucide-react';
import { toast } from 'sonner';

import type { GenePanelSummary } from '@/api/api';
import DataTable from '@/components/base/data-table/data-table';
import { alertDialog } from '@/components/base/dialog/alert-dialog-store';
import { Button } from '@/components/base/shadcn/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/base/shadcn/card';
import { Skeleton } from '@/components/base/shadcn/skeleton';
import { useI18n } from '@/components/hooks/i18n';
import { useTenant } from '@/components/hooks/use-tenant';
import { useDebounce } from '@/components/hooks/useDebounce';
import { genePanelsApi } from '@/utils/api';

import type { GenePanelActions } from './cells/gene-panel-actions-cell';
import GenePanelCreateSheet from './gene-panel-create-sheet';
import GenePanelSheet, { type GenePanelTab } from './gene-panel-sheet';
import GenePanelsCompare from './gene-panels-compare';
import GenePanelsFilters from './gene-panels-filters';
import { genePanelsDefaultSettings, getGenePanelsColumns, type ListedGenePanel } from './gene-panels-table-settings';
import GenePanelsToolbarButton from './gene-panels-toolbar-button';
import { localizedPanelName, matchesPanel, type PanelVersionRef } from './gene-panels-utils';
import { useGenePanelHgncChanges, useGenePanels, useGenePanelsOfGene, useRefreshGenePanels } from './use-gene-panels';
import { useGenePanelsExport } from './use-gene-panels-export';

type OpenedPanel = {
  summary: GenePanelSummary;
  tab: GenePanelTab;
  isGeneListEdited: boolean;
};

type GenePanelsSectionProps = {
  /** Without it, the panels can only be read, compared and exported. */
  canManage?: boolean;
};

function GenePanelsSection({ canManage = false }: GenePanelsSectionProps) {
  const { t, language } = useI18n();
  const { tenant } = useTenant();
  const exportPanels = useGenePanelsExport();
  const refresh = useRefreshGenePanels(tenant);

  const [search, setSearch] = useState('');
  const [rowSelection, setRowSelection] = useState<Record<string, true>>({});
  const [openedPanel, setOpenedPanel] = useState<OpenedPanel>();
  const [creation, setCreation] = useState<{ source?: GenePanelSummary }>();
  const [comparedSets, setComparedSets] = useState<PanelVersionRef[]>();

  const { data: panels, error, isLoading } = useGenePanels(tenant);
  const panelsOfGene = useGenePanelsOfGene(tenant, useDebounce(search.trim(), 300));
  const hgncChanges = useGenePanelHgncChanges(tenant);

  const listedPanels = useMemo<ListedGenePanel[]>(() => {
    if (!search.trim()) return panels ?? [];
    return (panels ?? []).flatMap(panel => {
      if (matchesPanel(panel, search)) return [panel];
      const searchedGene = panelsOfGene.get(panel.id);
      return searchedGene?.toLowerCase() === search.trim().toLowerCase() ? [{ ...panel, searchedGene }] : [];
    });
  }, [panels, panelsOfGene, search]);

  const selectedPanels = (panels ?? []).filter(panel => rowSelection[panel.id] && panel.version > 0);

  const deletePanel = async (panel: GenePanelSummary) => {
    try {
      const { data } = await genePanelsApi.deleteGenePanel(tenant, panel.id);
      toast.success(t('admin.gene_panels.delete.notifications.success', { code: panel.code }));
      if (!data.filters_refreshed) toast.warning(t('admin.gene_panels.filters_not_refreshed'));
      setOpenedPanel(undefined);
      setRowSelection(({ [panel.id]: _deleted, ...others }) => others);
    } catch (error: any) {
      const analyses: string[] | undefined = error?.response?.data?.detail?.analyses;
      toast.error(
        analyses
          ? t('admin.gene_panels.delete.notifications.errors.in_use', { analyses: analyses.join(', ') })
          : t('admin.gene_panels.delete.notifications.errors.default'),
      );
    }
    refresh();
  };

  const openDeleteConfirm = (panel: GenePanelSummary) =>
    alertDialog.open({
      type: 'error',
      title: t('admin.gene_panels.delete.title'),
      description: (
        <Trans
          i18nKey="admin.gene_panels.delete.body"
          values={{ code: panel.code, label: localizedPanelName(panel, language) }}
          components={{ b: <strong /> }}
        />
      ),
      cancelProps: { children: t('common.cancel') },
      actionProps: {
        variant: 'destructive',
        dataCy: 'delete-gene-panel-confirm-button',
        children: t('admin.gene_panels.delete.submit'),
        onClick: () => deletePanel(panel),
      },
    });

  const actions: GenePanelActions = {
    onOpen: (summary, tab, isGeneListEdited = false) => setOpenedPanel({ summary, tab, isGeneListEdited }),
    onExport: panel => exportPanels([{ panel_id: panel.id }]),
    onDuplicate: source => setCreation({ source }),
    onDelete: openDeleteConfirm,
  };

  const columns = useMemo(
    () => getGenePanelsColumns(t, { canManage, hgncChanges, actions }),
    [t, language, canManage, hgncChanges, tenant],
  );

  const handleCompare = (sets: PanelVersionRef[]) => {
    setOpenedPanel(undefined);
    setComparedSets(sets);
  };

  if (comparedSets) {
    return (
      <GenePanelsCompare
        panels={panels ?? []}
        sets={comparedSets}
        onSetsChange={setComparedSets}
        onBack={() => setComparedSets(undefined)}
      />
    );
  }

  return (
    <Card className="min-h-64">
      <CardHeader>
        <CardTitle size="xl">
          {isLoading ? <Skeleton className="h-5 w-40" /> : t('admin.gene_panels.count', { count: panels?.length ?? 0 })}
        </CardTitle>
        <CardDescription>
          {t(canManage ? 'admin.gene_panels.subtitle' : 'admin.gene_panels.read_only.subtitle')}
        </CardDescription>
        {canManage && (
          <CardAction>
            <Button disabled={!panels} onClick={() => setCreation({})}>
              <Plus />
              {t('admin.gene_panels.create.action')}
            </Button>
          </CardAction>
        )}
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
            <>
              <GenePanelsToolbarButton
                onClick={() => handleCompare(selectedPanels.map(({ id, version }) => ({ panelId: id, version })))}
                disabledReason={selectedPanels.length < 2 ? t('admin.gene_panels.list.select_two') : undefined}
              >
                <Blend />
                {t('admin.gene_panels.compare.action')}
              </GenePanelsToolbarButton>
              <GenePanelsToolbarButton
                onClick={() => exportPanels(selectedPanels.map(panel => ({ panel_id: panel.id })))}
                disabledReason={selectedPanels.length === 0 ? t('admin.gene_panels.list.select_one') : undefined}
              >
                <Download />
                {t('admin.gene_panels.export.action')}
              </GenePanelsToolbarButton>
            </>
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
        {creation && (
          <GenePanelCreateSheet
            panels={panels ?? []}
            source={creation.source}
            onClose={() => setCreation(undefined)}
            onSaved={refresh}
          />
        )}
        {openedPanel && (
          <GenePanelSheet
            {...openedPanel}
            canManage={canManage}
            onTabChange={tab => setOpenedPanel({ ...openedPanel, tab, isGeneListEdited: false })}
            onClose={() => setOpenedPanel(undefined)}
            onDelete={() => openDeleteConfirm(openedPanel.summary)}
            onRefresh={refresh}
            onCompare={handleCompare}
          />
        )}
      </CardContent>
    </Card>
  );
}
export default GenePanelsSection;
