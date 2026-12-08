import EmptyCell from '@/components/base/data-table/cells/empty-cell';
import { Badge } from '@/components/base/shadcn/badge';
import { useI18n } from '@/components/hooks/i18n';

type ParentalOriginCellProps = {
  value?: string;
};

function ParentalOriginCell({ value }: ParentalOriginCellProps) {
  const { t, sanitize } = useI18n();
  if (!value) return <EmptyCell />;

  return <Badge variant="outline">{t(`common.facets.values.parental_origin.${sanitize(value)}`, value)}</Badge>;
}

export default ParentalOriginCell;
