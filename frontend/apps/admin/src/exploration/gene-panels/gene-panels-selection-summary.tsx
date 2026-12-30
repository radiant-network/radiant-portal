import { Button } from '@/components/base/shadcn/button';
import { useI18n } from '@/components/hooks/i18n';
import { thousandNumberFormat } from '@/components/lib/number-format';

type GenePanelsSelectionSummaryProps = {
  /** Translation prefix of the listed items, with the `total`, `shown` and `selected` keys. */
  i18nPrefix: 'admin.gene_panels.genes' | 'admin.gene_panels.versions' | 'admin.gene_panels.list';
  total: number;
  shown?: number;
  selected?: number;
  onClear?: () => void;
};

function GenePanelsSelectionSummary({
  i18nPrefix,
  total,
  shown = total,
  selected = 0,
  onClear,
}: GenePanelsSelectionSummaryProps) {
  const { t } = useI18n();

  if (selected > 0) {
    return (
      <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
        {t(`${i18nPrefix}.selected`, { count: selected, value: thousandNumberFormat(selected) })}
        <Button type="button" variant="link" size="xs" className="px-0" onClick={onClear}>
          {t('admin.gene_panels.clear_selection')}
        </Button>
      </span>
    );
  }

  return (
    <span className="text-xs text-muted-foreground">
      {shown === total
        ? t(`${i18nPrefix}.total`, { count: total, value: thousandNumberFormat(total) })
        : t('admin.gene_panels.shown_of_total', {
            shown: thousandNumberFormat(shown),
            total: thousandNumberFormat(total),
          })}
    </span>
  );
}
export default GenePanelsSelectionSummary;
