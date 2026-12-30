import { Copy, Download, EllipsisVertical, Eye, History, ListPlus, Pencil, Trash2 } from 'lucide-react';

import type { GenePanelSummary } from '@/api/api';
import { Button } from '@/components/base/shadcn/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/base/shadcn/dropdown-menu';
import { useI18n } from '@/components/hooks/i18n';

import type { GenePanelTab } from '../gene-panel-sheet';

export type GenePanelActions = {
  onOpen: (panel: GenePanelSummary, tab: GenePanelTab, isGeneListEdited?: boolean) => void;
  onExport: (panel: GenePanelSummary) => void;
  onDuplicate: (panel: GenePanelSummary) => void;
  onDelete: (panel: GenePanelSummary) => void;
};

type GenePanelActionsCellProps = {
  panel: GenePanelSummary;
  canManage: boolean;
  actions: GenePanelActions;
};

function GenePanelActionsCell({ panel, canManage, actions }: GenePanelActionsCellProps) {
  const { t } = useI18n();

  return (
    <div className="flex justify-center">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button iconOnly size="xs" variant="ghost" aria-label={t('a11y.gene_panels.actions', { code: panel.code })}>
            <EllipsisVertical />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {canManage ? (
            <>
              <DropdownMenuItem onClick={() => actions.onOpen(panel, 'information')}>
                <Pencil />
                {t('admin.gene_panels.menu.edit')}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => actions.onOpen(panel, 'genes', true)}>
                <ListPlus />
                {t('admin.gene_panels.menu.edit_genes')}
              </DropdownMenuItem>
            </>
          ) : (
            <DropdownMenuItem onClick={() => actions.onOpen(panel, 'genes')}>
              <Eye />
              {t('admin.gene_panels.menu.view_genes')}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={() => actions.onOpen(panel, 'versions')}>
            <History />
            {t('admin.gene_panels.menu.versions')}
          </DropdownMenuItem>
          {panel.version > 0 && (
            <DropdownMenuItem onClick={() => actions.onExport(panel)}>
              <Download />
              {t('admin.gene_panels.export.action')}
            </DropdownMenuItem>
          )}
          {canManage && (
            <>
              <DropdownMenuItem onClick={() => actions.onDuplicate(panel)}>
                <Copy />
                {t('admin.gene_panels.menu.duplicate')}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => actions.onDelete(panel)}
                className="text-destructive focus:bg-destructive/10 focus:text-destructive"
              >
                <Trash2 />
                {t('admin.gene_panels.delete.action')}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
export default GenePanelActionsCell;
