import { useState } from 'react';

import type { GenePanelSummary } from '@/api/api';
import { alertDialog } from '@/components/base/dialog/alert-dialog-store';
import { Alert, AlertDescription } from '@/components/base/shadcn/alert';
import { Badge } from '@/components/base/shadcn/badge';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/base/shadcn/sheet';
import { Skeleton } from '@/components/base/shadcn/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/base/shadcn/tabs';
import { useI18n } from '@/components/hooks/i18n';
import { useTenant } from '@/components/hooks/use-tenant';
import { thousandNumberFormat } from '@/components/lib/number-format';

import GenePanelGenesTab from './gene-panel-genes-tab';
import GenePanelInformationTab from './gene-panel-information-tab';
import GenePanelReadOnlyInformation from './gene-panel-read-only-information';
import GenePanelVersionsTab from './gene-panel-versions-tab';
import { localizedPanelName, type PanelVersionRef } from './gene-panels-utils';
import { useGenePanel } from './use-gene-panels';

export type GenePanelTab = 'information' | 'genes' | 'versions';

type GenePanelSheetProps = {
  summary: GenePanelSummary;
  tab: GenePanelTab;
  isGeneListEdited: boolean;
  canManage: boolean;
  onTabChange: (tab: GenePanelTab) => void;
  onClose: () => void;
  onDelete: () => void;
  onRefresh: () => Promise<unknown>;
  onCompare: (sets: PanelVersionRef[]) => void;
};

/** The confirmations open outside of the sheet: a click or Escape in one must not close it. */
const isAlertDialogOpen = () => !!document.querySelector('[role="alertdialog"]');

function GenePanelSheet({
  summary,
  tab,
  isGeneListEdited,
  canManage,
  onTabChange,
  onClose,
  onDelete,
  onRefresh,
  onCompare,
}: GenePanelSheetProps) {
  const { t, language } = useI18n();
  const { tenant } = useTenant();
  const { data: panel, error } = useGenePanel(tenant, summary.id);

  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const { version, gene_count: geneCount } = panel ?? summary;

  const confirmLeave = (onLeave: () => void) => {
    if (!hasUnsavedChanges) {
      onLeave();
      return;
    }
    alertDialog.open({
      type: 'warning',
      title: t('admin.gene_panels.discard.title'),
      description: t('admin.gene_panels.discard.body'),
      cancelProps: { children: t('common.cancel') },
      actionProps: { variant: 'destructive', children: t('admin.gene_panels.discard.submit'), onClick: onLeave },
    });
  };

  return (
    <Sheet open onOpenChange={() => confirmLeave(onClose)}>
      <SheetContent
        side="right"
        className="flex flex-col gap-0 p-0 max-sm:w-full sm:max-w-3xl"
        onInteractOutside={event => {
          if (isAlertDialogOpen()) event.preventDefault();
        }}
        onEscapeKeyDown={event => {
          if (isAlertDialogOpen()) event.preventDefault();
        }}
      >
        <Tabs
          value={tab}
          onValueChange={value => confirmLeave(() => onTabChange(value as GenePanelTab))}
          className="min-h-0 flex-1 gap-0"
        >
          <SheetHeader className="border-b p-6">
            <SheetTitle className="flex flex-wrap items-center gap-2">
              {summary.code}
              <span className="font-medium text-muted-foreground">
                {localizedPanelName(panel ?? summary, language)}
              </span>
              {version > 0 && <Badge variant="secondary">v{version}</Badge>}
            </SheetTitle>
            <SheetDescription>
              {t('admin.gene_panels.genes.total', { count: geneCount, value: thousandNumberFormat(geneCount) })}
            </SheetDescription>
            <TabsList>
              <TabsTrigger value="information">{t('admin.gene_panels.tabs.information')}</TabsTrigger>
              <TabsTrigger value="genes">
                {t('admin.gene_panels.tabs.genes')}
                <Badge variant="outline">{thousandNumberFormat(geneCount)}</Badge>
              </TabsTrigger>
              <TabsTrigger value="versions">
                {t('admin.gene_panels.tabs.versions')}
                {panel && <Badge variant="outline">{thousandNumberFormat(panel.versions.length)}</Badge>}
              </TabsTrigger>
            </TabsList>
          </SheetHeader>
          {error && !panel && (
            <div className="p-6">
              <Alert variant="error" bordered>
                <AlertDescription>{t('admin.gene_panels.load_error')}</AlertDescription>
              </Alert>
            </div>
          )}
          {!error && !panel && (
            <div className="space-y-3 p-6">
              <Skeleton className="h-6 w-1/2" />
              <Skeleton className="h-40 w-full" />
            </div>
          )}
          {panel && (
            <>
              <TabsContent value="information" className="flex min-h-0 flex-col data-[state=inactive]:hidden">
                {canManage ? (
                  <GenePanelInformationTab panel={panel} onClose={onClose} onDelete={onDelete} onSaved={onRefresh} />
                ) : (
                  <GenePanelReadOnlyInformation panel={panel} />
                )}
              </TabsContent>
              <TabsContent value="genes" className="flex min-h-0 flex-col data-[state=inactive]:hidden">
                <GenePanelGenesTab
                  panel={panel}
                  canManage={canManage}
                  isEditedInitially={isGeneListEdited}
                  onClose={onClose}
                  onDelete={onDelete}
                  onRefresh={onRefresh}
                  onPublished={() => onTabChange('versions')}
                  onUnsavedChange={setHasUnsavedChanges}
                />
              </TabsContent>
              <TabsContent value="versions" className="flex min-h-0 flex-col data-[state=inactive]:hidden">
                <GenePanelVersionsTab
                  panel={panel}
                  canManage={canManage}
                  onClose={onClose}
                  onDelete={onDelete}
                  onCompare={onCompare}
                />
              </TabsContent>
            </>
          )}
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}
export default GenePanelSheet;
