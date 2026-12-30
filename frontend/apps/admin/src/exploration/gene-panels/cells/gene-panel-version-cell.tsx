import EmptyCell from '@/components/base/data-table/cells/empty-cell';
import { Badge } from '@/components/base/shadcn/badge';
import { useI18n } from '@/components/hooks/i18n';

type GenePanelVersionCellProps = {
  version: number;
  code: string;
  onOpen: () => void;
};

function GenePanelVersionCell({ version, code, onOpen }: GenePanelVersionCellProps) {
  const { t } = useI18n();

  if (version === 0) return <EmptyCell />;

  return (
    <button
      type="button"
      className="cursor-pointer"
      aria-label={t('a11y.gene_panels.open_versions', { version, code })}
      onClick={onOpen}
    >
      <Badge variant="secondary" className="cursor-pointer">
        v{version}
      </Badge>
    </button>
  );
}
export default GenePanelVersionCell;
