import TransmissionModeBadge from '@/components/base/badges/transmission-mode-badge';
import EmptyCell from '@/components/base/data-table/cells/empty-cell';

type TransmissionModeCellProps = {
  value?: string;
};

function TransmissionModeCell({ value }: TransmissionModeCellProps) {
  if (!value) return <EmptyCell />;

  return <TransmissionModeBadge value={value} />;
}

export default TransmissionModeCell;
