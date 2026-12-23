import type { TFunction } from 'i18next';

import type { CoverageStatus, GeneCoverage } from '@/api/api';
import {
  createAppColumnHelper,
  createColumnSettings,
  type TableColumnDef,
} from '@/components/base/data-table/data-table';
import { cn } from '@/components/lib/utils';

import CoverageStatusCell from './cells/coverage-status-cell';
import CoverageValueCell from './cells/coverage-value-cell';
import GeneCoverageGeneCell from './cells/gene-coverage-gene-cell';
import OpenInCell, { type OpenInSample } from './cells/open-in-cell';

const columnHelper = createAppColumnHelper<GeneCoverage>();

// The tint is a background image, so the row's hover colour still shows and darkens it.
const TONE_CLASSES: Partial<Record<CoverageStatus, string>> = {
  warning:
    'bg-linear-to-b from-badge-amber to-badge-amber text-badge-amber-foreground border-b-badge-amber-foreground/10',
  fail: 'bg-linear-to-b from-badge-red to-badge-red text-badge-red-foreground border-b-badge-red-foreground/10',
};

const FRAME_CLASSES: Partial<Record<CoverageStatus, string>> = {
  warning: 'border-x border-x-badge-amber-foreground/30',
  fail: 'border-x border-x-badge-red-foreground/30',
};
const NEUTRAL_FRAME = 'border-x border-x-neutral-foreground/30';

const isUnmappable = (gene: GeneCoverage) => gene.status === 'unmappable';
const greyIfUnmappable = (gene: GeneCoverage) => (isUnmappable(gene) ? 'text-muted-foreground' : undefined);

export const coverageColumnId = (depth: number) => `coverage_${depth}x`;

type GeneCoverageColumnsInput = {
  depths: number[];
  depth: number;
  showAllDepths: boolean;
  sample: OpenInSample;
};

function getCoverageColumn(t: TFunction<string, undefined>, depth: number, isChosen: boolean, isFramed: boolean) {
  return columnHelper.accessor(row => row.coverage[String(depth)], {
    id: coverageColumnId(depth),
    header: () => (
      <span className={cn(isChosen && 'font-semibold')}>
        {t('case_entity.qc.gene_coverage.table.coverage', { depth })}
      </span>
    ),
    cell: info => <CoverageValueCell value={info.getValue()} bold={isChosen} />,
    meta: {
      headerClassName: isFramed ? NEUTRAL_FRAME : undefined,
      getCellClassName: (gene: GeneCoverage) => {
        const tone = gene.status_by_depth[String(depth)];
        const frame = isFramed ? ((tone && FRAME_CLASSES[tone]) ?? NEUTRAL_FRAME) : undefined;
        return cn(tone && TONE_CLASSES[tone], frame, greyIfUnmappable(gene));
      },
    },
  });
}

export function getGeneCoverageColumns(
  t: TFunction<string, undefined>,
  { depths, depth, showAllDepths, sample }: GeneCoverageColumnsInput,
) {
  const shownDepths = showAllDepths ? depths : [depth];

  return [
    columnHelper.accessor(row => row.symbol, {
      id: 'gene',
      header: t('case_entity.qc.gene_coverage.table.gene'),
      cell: info => <GeneCoverageGeneCell symbol={info.getValue()} ensemblGeneId={info.row.original.ensembl_gene_id} />,
    }),
    columnHelper.accessor(row => row.status, {
      id: 'status',
      header: t('case_entity.qc.gene_coverage.table.status'),
      cell: info => <CoverageStatusCell status={info.getValue()} />,
    }),
    columnHelper.accessor(row => row.size, {
      id: 'size',
      header: t('case_entity.qc.gene_coverage.table.size'),
      cell: info => <CoverageValueCell value={info.getValue()} fractionDigits={0} />,
      meta: { getCellClassName: greyIfUnmappable },
    }),
    columnHelper.accessor(row => row.average_coverage, {
      id: 'average_coverage',
      header: t('case_entity.qc.gene_coverage.table.average_coverage'),
      cell: info => <CoverageValueCell value={info.getValue()} suffix="x" />,
      meta: { getCellClassName: greyIfUnmappable },
    }),
    ...shownDepths.map(shown => getCoverageColumn(t, shown, shown === depth, showAllDepths && shown === depth)),
    columnHelper.display({
      id: 'open_in',
      header: t('case_entity.qc.gene_coverage.table.open_in'),
      cell: info => <OpenInCell gene={info.row.original} sample={sample} />,
      enableSorting: false,
    }),
  ] as TableColumnDef<GeneCoverage, any>[];
}

export function getGeneCoverageColumnSettings(depths: number[]) {
  return createColumnSettings([
    { id: 'gene', visible: true, label: 'case_entity.qc.gene_coverage.table.gene' },
    { id: 'status', visible: true, label: 'case_entity.qc.gene_coverage.table.status' },
    { id: 'size', visible: true, label: 'case_entity.qc.gene_coverage.table.size' },
    { id: 'average_coverage', visible: true, label: 'case_entity.qc.gene_coverage.table.average_coverage' },
    ...depths.map(depth => ({
      id: coverageColumnId(depth),
      visible: true,
      label: 'case_entity.qc.gene_coverage.table.coverage',
    })),
    { id: 'open_in', visible: true, label: 'case_entity.qc.gene_coverage.table.open_in' },
  ]);
}
