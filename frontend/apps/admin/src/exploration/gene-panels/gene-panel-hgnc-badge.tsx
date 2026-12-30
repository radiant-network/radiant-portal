import type { GenePanelHgncChange } from '@/api/api';
import { Badge } from '@/components/base/shadcn/badge';
import { useI18n } from '@/components/hooks/i18n';

type GenePanelHgncBadgeProps = {
  change?: GenePanelHgncChange;
};

function GenePanelHgncBadge({ change }: GenePanelHgncBadgeProps) {
  const { t } = useI18n();

  if (!change) return null;

  return change.status === 'withdrawn' ? (
    <Badge variant="red">{t('admin.gene_panels.hgnc.withdrawn')}</Badge>
  ) : (
    <Badge variant="amber">{t('admin.gene_panels.hgnc.renamed', { symbol: change.current_symbol })}</Badge>
  );
}
export default GenePanelHgncBadge;
