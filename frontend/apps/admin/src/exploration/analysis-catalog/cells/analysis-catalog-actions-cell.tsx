import { EllipsisVerticalIcon, PencilIcon, Trash2Icon } from 'lucide-react';

import type { AnalysisCatalogResult } from '@/api/api';
import { Button } from '@/components/base/shadcn/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/base/shadcn/dropdown-menu';
import { useI18n } from '@/components/hooks/i18n';

type AnalysisCatalogActionsCellProps = {
  analysis: AnalysisCatalogResult;
  onEdit: (analysis: AnalysisCatalogResult) => void;
  onDelete: (analysis: AnalysisCatalogResult) => void;
};

function AnalysisCatalogActionsCell({ analysis, onEdit, onDelete }: AnalysisCatalogActionsCellProps) {
  const { t } = useI18n();

  return (
    <div className="flex justify-center">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button iconOnly size="xs" variant="ghost" aria-label={t('a11y.analysis_catalog.actions')}>
            <EllipsisVerticalIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => onEdit(analysis)}>
            <PencilIcon />
            {t('admin.analysis_catalog.table.edit')}
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => onDelete(analysis)}
            className="text-destructive focus:bg-destructive/10 focus:text-destructive"
          >
            <Trash2Icon />
            {t('admin.analysis_catalog.table.delete')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
export default AnalysisCatalogActionsCell;
