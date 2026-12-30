import { Download, EllipsisVertical, Eye, History } from 'lucide-react';

import type { GenePanelSummary } from '@/api/api';
import { Button } from '@/components/base/shadcn/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/base/shadcn/dropdown-menu';
import { useI18n } from '@/components/hooks/i18n';

import type { GenePanelTab } from '../gene-panel-sheet';

export type GenePanelActions = {
  onOpen: (panel: GenePanelSummary, tab: GenePanelTab) => void;
  onExport: (panel: GenePanelSummary) => void;
};

type GenePanelActionsCellProps = {
  panel: GenePanelSummary;
  actions: GenePanelActions;
};

function GenePanelActionsCell({ panel, actions }: GenePanelActionsCellProps) {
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
          <DropdownMenuItem onClick={() => actions.onOpen(panel, 'genes')}>
            <Eye />
            {t('admin.gene_panels.menu.view_genes')}
          </DropdownMenuItem>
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
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
export default GenePanelActionsCell;
