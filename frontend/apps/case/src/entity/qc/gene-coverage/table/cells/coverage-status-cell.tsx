import type { CoverageStatus } from '@/api/api';
import { Badge } from '@/components/base/shadcn/badge';
import { useI18n } from '@/components/hooks/i18n';

const STATUS_VARIANTS: Record<CoverageStatus, 'green' | 'amber' | 'red' | 'neutral'> = {
  pass: 'green',
  warning: 'amber',
  fail: 'red',
  unmappable: 'neutral',
};

type CoverageStatusCellProps = {
  status: CoverageStatus;
};

function CoverageStatusCell({ status }: CoverageStatusCellProps) {
  const { t } = useI18n();
  return <Badge variant={STATUS_VARIANTS[status]}>{t(`case_entity.qc.gene_coverage.status.${status}`)}</Badge>;
}

export default CoverageStatusCell;
