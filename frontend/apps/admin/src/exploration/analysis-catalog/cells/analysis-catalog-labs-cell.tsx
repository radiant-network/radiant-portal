import type { ValueSetItem } from '@/api/api';
import EmptyCell from '@/components/base/data-table/cells/empty-cell';
import TextTooltipCell from '@/components/base/data-table/cells/text-tooltip-cell';
import { Badge } from '@/components/base/shadcn/badge';

type AnalysisCatalogLabsCellProps = {
  labs: ValueSetItem[];
};

function AnalysisCatalogLabsCell({ labs }: AnalysisCatalogLabsCellProps) {
  if (labs.length === 0) return <EmptyCell />;

  return (
    <div className="flex flex-wrap gap-1">
      {labs.map(lab => (
        <TextTooltipCell key={lab.code} tooltipText={lab.name}>
          <Badge variant="outline">{lab.code}</Badge>
        </TextTooltipCell>
      ))}
    </div>
  );
}
export default AnalysisCatalogLabsCell;
