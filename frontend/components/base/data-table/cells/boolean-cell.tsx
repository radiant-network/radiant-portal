import { Check } from 'lucide-react';

import EmptyCell from '@/components/base/data-table/cells/empty-cell';
import { useI18n } from '@/components/hooks/i18n';
import { cn } from '@/components/lib/utils';

interface BooleanCellProps {
  value: boolean;
  className?: string;
}

/** Renders a checkmark when true, the empty-cell placeholder otherwise. */
function BooleanCell({ value, className }: BooleanCellProps) {
  const { t } = useI18n();

  return value ? (
    <Check size={16} role="img" aria-label={t('a11y.boolean_cell.true')} className={cn('text-primary', className)} />
  ) : (
    <EmptyCell className={className} />
  );
}

export default BooleanCell;
