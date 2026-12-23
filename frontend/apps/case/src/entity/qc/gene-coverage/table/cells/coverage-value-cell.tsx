import EmptyCell from '@/components/base/data-table/cells/empty-cell';
import { thousandNumberFormat } from '@/components/lib/number-format';
import { cn } from '@/components/lib/utils';

type CoverageValueCellProps = {
  value?: number;
  fractionDigits?: number;
  suffix?: string;
  bold?: boolean;
};

function CoverageValueCell({ value, fractionDigits = 1, suffix = '', bold = false }: CoverageValueCellProps) {
  if (value === undefined) return <EmptyCell />;

  return (
    <span className={cn(bold && 'font-semibold')}>
      {thousandNumberFormat(value, { minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits })}
      {suffix}
    </span>
  );
}

export default CoverageValueCell;
