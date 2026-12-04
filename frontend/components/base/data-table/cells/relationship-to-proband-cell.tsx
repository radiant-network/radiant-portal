import { Badge } from '@/components/base/shadcn/badge';
import { useI18n } from '@/components/hooks/i18n';

type RelationshipToProbandCellProps = {
  children?: React.ReactElement;
  relationship?: string;
};
function RelationshipToProbandCell({ children, relationship }: RelationshipToProbandCellProps) {
  const { t } = useI18n();

  return (
    <div className="flex items-center gap-2">
      {children}
      {relationship && <Badge variant="outline">{t(`common.relationships.${relationship}`, relationship)}</Badge>}
    </div>
  );
}

export default RelationshipToProbandCell;
