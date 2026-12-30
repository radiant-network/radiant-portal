import AnchorLink from '@/components/base/navigation/anchor-link';
import { useI18n } from '@/components/hooks/i18n';
import { thousandNumberFormat } from '@/components/lib/number-format';

type GenePanelGeneCountCellProps = {
  count: number;
  code: string;
  onOpen: () => void;
};

function GenePanelGeneCountCell({ count, code, onOpen }: GenePanelGeneCountCellProps) {
  const { t } = useI18n();

  return (
    <AnchorLink
      component="button"
      size="sm"
      aria-label={t('a11y.gene_panels.open_genes', { count, value: thousandNumberFormat(count), code })}
      onClick={onOpen}
    >
      {thousandNumberFormat(count)}
    </AnchorLink>
  );
}
export default GenePanelGeneCountCell;
