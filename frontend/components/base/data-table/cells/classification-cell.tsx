import ClassificationBadge from '@/components/base/badges/classification-badge';
import EmptyCell from '@/components/base/data-table/cells/empty-cell';

type ClassificationCellProps = {
  codes?: (string | null)[] | null;
};

function ClassificationCell({ codes }: ClassificationCellProps) {
  const filledCodes = [...new Set((codes ?? []).filter((code): code is string => !!code))];
  if (filledCodes.length === 0) return <EmptyCell />;

  return (
    <div className="flex gap-1">
      {filledCodes.map(code => (
        <ClassificationBadge key={code} value={code} abbreviated />
      ))}
    </div>
  );
}

export default ClassificationCell;
