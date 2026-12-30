import { useEffect, useMemo, useState } from 'react';
import { Download, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

import type { GenePanelDetail } from '@/api/api';
import { Alert, AlertDescription } from '@/components/base/shadcn/alert';
import { Button } from '@/components/base/shadcn/button';
import { useI18n } from '@/components/hooks/i18n';
import { useTenant } from '@/components/hooks/use-tenant';
import { genePanelsApi } from '@/utils/api';

import GenePanelDraftFooter from './gene-panel-draft-footer';
import GenePanelGenesTable, { type ListedGene } from './gene-panel-genes-table';
import GenePanelPublishDialog from './gene-panel-publish-dialog';
import GenePanelReadFooter from './gene-panel-read-footer';
import GenePanelUploadDialog from './gene-panel-upload-dialog';
import GenePanelsSearch from './gene-panels-search';
import GenePanelsSelectionSummary from './gene-panels-selection-summary';
import GenePanelsToolbarButton from './gene-panels-toolbar-button';
import {
  addGenes,
  applyChanges,
  type GeneChanges,
  type GeneRef,
  matchesGene,
  NO_CHANGES,
  removeGenes,
} from './gene-panels-utils';
import { useGenePanelHgncChanges, useGenePanelVersionGenes } from './use-gene-panels';
import { useGenePanelsExport } from './use-gene-panels-export';

type GenePanelGenesTabProps = {
  panel: GenePanelDetail;
  canManage: boolean;
  isEditedInitially: boolean;
  onClose: () => void;
  onDelete: () => void;
  onRefresh: () => Promise<unknown>;
  onPublished: () => void;
  /** Tells whether leaving the tab would lose changes. */
  onUnsavedChange: (hasUnsavedChanges: boolean) => void;
};

function GenePanelGenesTab({
  panel,
  canManage,
  isEditedInitially,
  onClose,
  onDelete,
  onRefresh,
  onPublished,
  onUnsavedChange,
}: GenePanelGenesTabProps) {
  const { t } = useI18n();
  const { tenant } = useTenant();
  const exportPanels = useGenePanelsExport();
  const {
    data: currentGenes,
    error,
    isLoading,
  } = useGenePanelVersionGenes(tenant, { panelId: panel.id, version: panel.version });

  const hgncChanges = useGenePanelHgncChanges(tenant);

  const [search, setSearch] = useState('');
  /** Undefined outside of the edition. */
  const [changes, setChanges] = useState<GeneChanges | undefined>(
    canManage && isEditedInitially ? NO_CHANGES : undefined,
  );
  const [selectedIds, setSelectedIds] = useState(new Set<string>());
  const [isPublishOpen, setIsPublishOpen] = useState(false);
  const [note, setNote] = useState('');
  const [isOutdated, setIsOutdated] = useState(false);

  const draft = useMemo(() => applyChanges(currentGenes ?? [], changes ?? NO_CHANGES), [currentGenes, changes]);
  const draftGenes: ListedGene[] = draft.genes;
  const shownGenes = useMemo(() => draftGenes.filter(gene => matchesGene(gene, search)), [draftGenes, search]);

  const hasChanges = !!changes && (changes.added.length > 0 || changes.removedIds.length > 0);

  useEffect(() => {
    onUnsavedChange(hasChanges);
    return () => onUnsavedChange(false);
  }, [hasChanges]);

  const stopEdition = () => {
    setChanges(undefined);
    setNote('');
    setSelectedIds(new Set());
    setIsOutdated(false);
  };

  const handleRemove = (ids: string[]) => {
    setChanges(removeGenes(changes ?? NO_CHANGES, ids));
    setSelectedIds(new Set([...selectedIds].filter(id => !ids.includes(id))));
    toast.info(t('admin.gene_panels.genes.removed', { count: ids.length, value: ids.length }));
  };

  const handleAdd = (genes: GeneRef[]) => {
    const { changes: nextChanges, addedCount } = addGenes(currentGenes ?? [], changes ?? NO_CHANGES, genes);
    const listedCount = genes.length - addedCount;
    setChanges(nextChanges);
    toast.info(
      [
        t('admin.gene_panels.genes.added', { count: addedCount, value: addedCount }),
        ...(listedCount > 0 ? [t('admin.gene_panels.genes.already_listed', { count: listedCount })] : []),
      ].join(', '),
    );
  };

  const handlePublish = async () => {
    try {
      const { data } = await genePanelsApi.publishGenePanelVersion(tenant, panel.id, {
        base_version: panel.version,
        gene_ids: draft.genes.map(gene => gene.ensembl_id),
        note: note.trim(),
      });
      toast.success(t('admin.gene_panels.publish.notifications.success', { code: panel.code, version: data.version }));
      if (!data.filters_refreshed) toast.warning(t('admin.gene_panels.filters_not_refreshed'));
      await onRefresh();
      onPublished();
    } catch (error: any) {
      const { status, data } = error?.response ?? {};
      if (status === 409) {
        await onRefresh();
        setIsPublishOpen(false);
        setIsOutdated(true);
        return;
      }
      toast.error(
        t(
          status === 422 && data?.detail?.gene_ids
            ? 'admin.gene_panels.genes.unknown'
            : 'admin.gene_panels.publish.notifications.errors.default',
          { genes: data?.detail?.gene_ids?.join(', ') },
        ),
      );
    }
  };

  const selection = changes && {
    selectedIds,
    onSelectedIdsChange: setSelectedIds,
    onRemove: handleRemove,
  };

  return (
    <>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-6">
        {isOutdated && (
          <Alert variant="warning" bordered>
            <AlertDescription>
              {t('admin.gene_panels.publish.outdated', { version: panel.version, author: panel.version_author || '-' })}
            </AlertDescription>
          </Alert>
        )}
        {error && (
          <Alert variant="error" bordered>
            <AlertDescription>{t('admin.gene_panels.genes.error')}</AlertDescription>
          </Alert>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <GenePanelsSearch value={search} onChange={setSearch} label={t('admin.gene_panels.genes.search')} />
          {changes ? (
            <div className="flex items-center gap-2">
              <GenePanelsToolbarButton
                onClick={() => handleRemove([...selectedIds])}
                disabledReason={selectedIds.size === 0 ? t('admin.gene_panels.genes.select_one') : undefined}
              >
                <Trash2 />
                {t('admin.gene_panels.genes.remove_selection')}
              </GenePanelsToolbarButton>
              <GenePanelUploadDialog onAdd={handleAdd} variant="default" />
            </div>
          ) : (
            <GenePanelsToolbarButton
              onClick={() => exportPanels([{ panel_id: panel.id }])}
              disabledReason={panel.version === 0 ? t('admin.gene_panels.genes.none') : undefined}
            >
              <Download />
              {t('admin.gene_panels.export.action')}
            </GenePanelsToolbarButton>
          )}
        </div>
        <GenePanelsSelectionSummary
          i18nPrefix="admin.gene_panels.genes"
          total={draft.genes.length}
          shown={shownGenes.length}
          selected={selectedIds.size}
          onClear={() => setSelectedIds(new Set())}
        />
        <GenePanelGenesTable genes={shownGenes} hgncChanges={hgncChanges} isLoading={isLoading} selection={selection} />
      </div>
      {changes ? (
        <GenePanelDraftFooter
          addedCount={draft.added.length}
          removedCount={draft.removed.length}
          isLoaded={!!currentGenes}
          isEmpty={draft.genes.length === 0}
          onCancel={stopEdition}
          onSave={() => setIsPublishOpen(true)}
        />
      ) : (
        <GenePanelReadFooter canManage={canManage} onClose={onClose} onDelete={onDelete}>
          {canManage && (
            <Button type="button" onClick={() => setChanges(NO_CHANGES)}>
              <Pencil />
              {t('admin.gene_panels.genes.edit')}
            </Button>
          )}
        </GenePanelReadFooter>
      )}
      {isPublishOpen && (
        <GenePanelPublishDialog
          panel={panel}
          geneCount={draft.genes.length}
          added={draft.added}
          removed={draft.removed}
          note={note}
          onNoteChange={setNote}
          onClose={() => setIsPublishOpen(false)}
          onPublish={handlePublish}
        />
      )}
    </>
  );
}
export default GenePanelGenesTab;
