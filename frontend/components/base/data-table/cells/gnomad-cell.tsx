import { Circle } from 'lucide-react';

import EmptyCell from '@/components/base/data-table/cells/empty-cell';
import { useI18n } from '@/components/hooks/i18n';
import { toExponentialNotation } from '@/components/lib/number-format';

const GNOMAD_THRESHOLD = 0.01;

type NumberCellProps = {
  value?: number;
};

/**
 * Put the value in scientific writing 2 digits after the decimal point
 * Indicator: Red circle when values are < 1%
 */
function GnomadCell({ value }: NumberCellProps) {
  const { t } = useI18n();
  if (value === undefined || value == null) return <EmptyCell />;
  const scientificNotation = toExponentialNotation(value);

  return (
    <span className="flex gap-2 items-center">
      {value < GNOMAD_THRESHOLD ? (
        <span role="img" aria-label={t('a11y.gnomad_cell.rare')} className="bg-red-500 rounded-full size-2.5" />
      ) : (
        <Circle role="img" aria-label={t('a11y.gnomad_cell.common')} className="text-muted-foreground" size={10} />
      )}
      {scientificNotation ? scientificNotation : value}
    </span>
  );
}

export default GnomadCell;
