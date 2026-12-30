import { useMemo, useState } from 'react';

import type { GenePanelVersionGene } from '@/api/api';
import { createAppColumnHelper, type TableColumnDef } from '@/components/base/data-table/data-table';
import DisplayTable from '@/components/base/data-table/display-table';
import { Badge } from '@/components/base/shadcn/badge';
import { Button } from '@/components/base/shadcn/button';
import { useI18n } from '@/components/hooks/i18n';
import { thousandNumberFormat } from '@/components/lib/number-format';

const ROWS_STEP = 200;

type GenePanelGenesTableProps = {
  genes: GenePanelVersionGene[];
  isLoading: boolean;
};

const columnHelper = createAppColumnHelper<GenePanelVersionGene>();

function GenePanelGenesTable({ genes, isLoading }: GenePanelGenesTableProps) {
  const { t } = useI18n();
  const [rowsLimit, setRowsLimit] = useState(ROWS_STEP);

  const columns = useMemo(
    () =>
      [
        columnHelper.accessor('symbol', {
          header: t('admin.gene_panels.genes.symbol'),
          cell: info => <span className="font-semibold">{info.getValue()}</span>,
        }),
        columnHelper.accessor('ensembl_id', {
          header: t('admin.gene_panels.genes.ensembl_id'),
          cell: info => <span className="font-mono text-xs">{info.getValue()}</span>,
        }),
        columnHelper.accessor('since_version', {
          header: t('admin.gene_panels.genes.since'),
          cell: info => <Badge variant="secondary">v{info.getValue()}</Badge>,
        }),
      ] as TableColumnDef<GenePanelVersionGene, any>[],
    [t],
  );

  const visibleGenes = useMemo(() => genes.slice(0, rowsLimit), [genes, rowsLimit]);
  const hiddenCount = genes.length - visibleGenes.length;

  return (
    <>
      <DisplayTable data={visibleGenes} columns={columns} loading={isLoading} fullHeight dataCy="gene-panel-genes" />
      {hiddenCount > 0 && (
        <Button
          type="button"
          variant="link"
          size="xs"
          className="px-0"
          onClick={() => setRowsLimit(rowsLimit + ROWS_STEP)}
        >
          {t('common.facets.buttons.show_more', { value: thousandNumberFormat(hiddenCount) })}
        </Button>
      )}
    </>
  );
}
export default GenePanelGenesTable;
