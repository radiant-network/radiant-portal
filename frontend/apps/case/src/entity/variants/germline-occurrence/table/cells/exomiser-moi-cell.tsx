import EmptyCell from '@/components/base/data-table/cells/empty-cell';
import { Badge } from '@/components/base/shadcn/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/base/shadcn/tooltip';
import { useI18n } from '@/components/hooks/i18n';

type ExomiserMoiCellProps = {
  value?: string;
};

function ExomiserMoiCell({ value }: ExomiserMoiCellProps) {
  const { t } = useI18n();
  if (!value) return <EmptyCell />;

  return (
    <Tooltip>
      <TooltipTrigger>
        <Badge variant="outline">{value}</Badge>
      </TooltipTrigger>
      <TooltipContent>{t(`variant.exomiser_moi.${value}`, value)}</TooltipContent>
    </Tooltip>
  );
}

export default ExomiserMoiCell;
