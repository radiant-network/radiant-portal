import { useMemo, useState } from 'react';
import type { TFunction } from 'i18next';
import { Trash2 } from 'lucide-react';

import { createAppColumnHelper, type TableColumnDef } from '@/components/base/data-table/data-table';
import DisplayTable from '@/components/base/data-table/display-table';
import { Badge } from '@/components/base/shadcn/badge';
import { Button } from '@/components/base/shadcn/button';
import { Checkbox } from '@/components/base/shadcn/checkbox';
import { useI18n } from '@/components/hooks/i18n';
import { thousandNumberFormat } from '@/components/lib/number-format';

import GenePanelGeneCell from './cells/gene-panel-gene-cell';
import type { GeneRef, HgncChanges } from './gene-panels-utils';

const ROWS_STEP = 200;

export type ListedGene = GeneRef & { since_version?: number };

type GeneSelection = {
  selectedIds: Set<string>;
  onSelectedIdsChange: (ids: Set<string>) => void;
  onRemove: (ids: string[]) => void;
};

type GenePanelGenesTableProps = {
  genes: ListedGene[];
  hgncChanges: HgncChanges;
  isLoading?: boolean;
  /** Makes the list editable. */
  selection?: GeneSelection;
};

const columnHelper = createAppColumnHelper<ListedGene>();

function toggled(ids: Set<string>, id: string) {
  const next = new Set(ids);
  if (!next.delete(id)) next.add(id);
  return next;
}

function getSelectionColumn(
  t: TFunction<string, undefined>,
  genes: ListedGene[],
  { selectedIds, onSelectedIdsChange }: GeneSelection,
) {
  const isAllSelected = genes.length > 0 && genes.every(gene => selectedIds.has(gene.ensembl_id));

  return columnHelper.display({
    id: 'selection',
    header: () => (
      <Checkbox
        checked={isAllSelected}
        aria-label={t('a11y.gene_panels.select_all_genes')}
        onCheckedChange={() => {
          const next = new Set(selectedIds);
          genes.forEach(gene => (isAllSelected ? next.delete(gene.ensembl_id) : next.add(gene.ensembl_id)));
          onSelectedIdsChange(next);
        }}
      />
    ),
    cell: info => (
      <Checkbox
        checked={selectedIds.has(info.row.original.ensembl_id)}
        aria-label={t('a11y.gene_panels.select_gene', { symbol: info.row.original.symbol })}
        onCheckedChange={() => onSelectedIdsChange(toggled(selectedIds, info.row.original.ensembl_id))}
      />
    ),
    size: 40,
  });
}

function getRemoveColumn(t: TFunction<string, undefined>, { onRemove }: GeneSelection) {
  return columnHelper.display({
    id: 'remove',
    header: '',
    cell: info => (
      <Button
        type="button"
        iconOnly
        size="xs"
        variant="ghost"
        aria-label={t('a11y.gene_panels.remove_gene', { symbol: info.row.original.symbol })}
        onClick={() => onRemove([info.row.original.ensembl_id])}
      >
        <Trash2 />
      </Button>
    ),
    size: 56,
  });
}

function GenePanelGenesTable({ genes, hgncChanges, isLoading, selection }: GenePanelGenesTableProps) {
  const { t } = useI18n();
  const [rowsLimit, setRowsLimit] = useState(ROWS_STEP);

  const columns = useMemo(
    () =>
      [
        ...(selection ? [getSelectionColumn(t, genes, selection)] : []),
        columnHelper.accessor('symbol', {
          header: t('admin.gene_panels.genes.symbol'),
          cell: info => (
            <GenePanelGeneCell symbol={info.getValue()} hgncChange={hgncChanges.ofGene(info.row.original)} />
          ),
        }),
        columnHelper.accessor('ensembl_id', {
          header: t('admin.gene_panels.genes.ensembl_id'),
          cell: info => <span className="font-mono text-xs">{info.getValue()}</span>,
        }),
        columnHelper.accessor('since_version', {
          header: t('admin.gene_panels.genes.since'),
          cell: info => info.getValue() && <Badge variant="secondary">v{info.getValue()}</Badge>,
        }),
        ...(selection ? [getRemoveColumn(t, selection)] : []),
      ] as TableColumnDef<ListedGene, any>[],
    [t, genes, hgncChanges, selection],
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
