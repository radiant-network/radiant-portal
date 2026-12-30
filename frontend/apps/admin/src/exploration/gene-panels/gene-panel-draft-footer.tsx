import { Button } from '@/components/base/shadcn/button';
import { SheetFooter } from '@/components/base/shadcn/sheet';
import { useI18n } from '@/components/hooks/i18n';

import { GenePanelChangeCounts } from './gene-panel-changes';
import GenePanelsToolbarButton from './gene-panels-toolbar-button';

type GenePanelDraftFooterProps = {
  addedCount: number;
  removedCount: number;
  isLoaded: boolean;
  isEmpty: boolean;
  onCancel: () => void;
  onSave: () => void;
};

function GenePanelDraftFooter({
  addedCount,
  removedCount,
  isLoaded,
  isEmpty,
  onCancel,
  onSave,
}: GenePanelDraftFooterProps) {
  const { t } = useI18n();
  const hasChanges = addedCount > 0 || removedCount > 0;

  return (
    <SheetFooter className="border-t p-6 flex-row items-center justify-between sm:justify-between">
      {hasChanges ? (
        <GenePanelChangeCounts addedCount={addedCount} removedCount={removedCount} />
      ) : (
        <span className="text-sm text-muted-foreground">{t('admin.gene_panels.genes.no_change')}</span>
      )}
      <div className="flex items-center gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          {t('common.cancel')}
        </Button>
        {isLoaded && isEmpty ? (
          <GenePanelsToolbarButton
            size="default"
            variant="default"
            onClick={onSave}
            disabledReason={t('admin.gene_panels.genes.at_least_one')}
          >
            {t('admin.gene_panels.genes.save')}
          </GenePanelsToolbarButton>
        ) : (
          <Button type="button" disabled={!isLoaded || !hasChanges} onClick={onSave}>
            {t('admin.gene_panels.genes.save')}
          </Button>
        )}
      </div>
    </SheetFooter>
  );
}
export default GenePanelDraftFooter;
