import { type ReactNode, useMemo, useState } from 'react';
import type { RowSelectionState } from '@tanstack/react-table';
import {
  DownloadIcon,
  InfoIcon,
  RotateCcwIcon,
  SearchIcon,
  SheetIcon,
  TriangleAlertIcon,
  UploadIcon,
  XIcon,
} from 'lucide-react';

import { type SortBody, SortBodyOrderEnum } from '@/api/api';
import DataTable, {
  createAppColumnHelper,
  createColumnSettings,
  type TableColumnDef,
} from '@/components/base/data-table/data-table';
import TableSelectionSummary from '@/components/base/data-table/data-table-selection-summary';
import DistributionBar, {
  type DistributionBarColor,
  type DistributionBarItem,
} from '@/components/base/distribution-bar/distribution-bar';
import DistributionFilter from '@/components/base/distribution-bar/distribution-filter';
import Empty from '@/components/base/empties/empty';
import AnchorLink from '@/components/base/navigation/anchor-link';
import { Badge } from '@/components/base/shadcn/badge';
import { Button } from '@/components/base/shadcn/button';
import { Card, CardContent } from '@/components/base/shadcn/card';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/base/shadcn/input-group';
import { Label } from '@/components/base/shadcn/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/base/shadcn/select';
import { Separator } from '@/components/base/shadcn/separator';
import { Skeleton } from '@/components/base/shadcn/skeleton';
import { Switch } from '@/components/base/shadcn/switch';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/base/shadcn/tooltip';
import { useI18n } from '@/components/hooks/i18n';
import { cn } from '@/components/lib/utils';

import { KNOWN_GENES, type MockPanel, type MockSample, PANELS } from './qc-gene-coverage-mock';
import {
  type CoverageCriteria,
  type CoverageStatus,
  CUTOFFS,
  DEFAULT_CUTOFF,
  DEFAULT_DEPTH,
  DEPTHS,
  type GeneCoverage,
  geneKey,
  getCellTone,
  getStatus,
  isUnmappable,
  pctAt,
  sortWorstFirst,
  WARNING_FLOOR,
} from './qc-gene-coverage-rules';
import { useQcCopy } from './qc-hifi-copy';
import UploadDialog, { type UploadedList, type UploadTab } from './qc-hifi-upload-dialog';

type Copy = ReturnType<typeof useQcCopy>;

export type GeneCoverageState = 'ready' | 'loading' | 'no_coverage';

// Text colours come from Badge classes, so Tailwind generates them (stories are not scanned).
// The tint is a background layer, not a background colour: the row's hover and selected colours
// show under it, instead of the cell's `group-hover` colour replacing it.
const TONE_CLASSES: Record<CoverageStatus, string> = {
  pass: '',
  warning: 'qc-tone-amber text-badge-amber-foreground',
  fail: 'qc-tone-red text-badge-red-foreground',
  unmappable: '',
};

// Borders take the tone's text colour, mixed like the coloured buttons (`border-red-foreground/30`).
// Every tinted cell: its row line (its own bottom border) at 10%. Chosen depth column: side borders
// at 30% on tinted cells, the neutral button border on plain cells and the header.
const SELECTED_DEPTH_FRAME = 'border-l border-r qc-selected-depth';
const mix = (color: string, amount: number) => `color-mix(in oklab, ${color} ${amount}%, transparent)`;
const sides = (color: string) => `border-left-color: ${mix(color, 30)}; border-right-color: ${mix(color, 30)};`;
const AMBER = 'var(--radiant-amber-800)';
const RED = 'var(--radiant-red-700)';
const TONE_CSS = `
.qc-tone-amber { background-image: linear-gradient(var(--color-badge-amber), var(--color-badge-amber)); border-bottom-color: ${mix(AMBER, 10)}; }
.qc-tone-red { background-image: linear-gradient(var(--color-badge-red), var(--color-badge-red)); border-bottom-color: ${mix(RED, 10)}; }
.qc-selected-depth { ${sides('var(--neutral-foreground)')} }
.qc-selected-depth.qc-tone-amber { ${sides(AMBER)} }
.qc-selected-depth.qc-tone-red { ${sides(RED)} }
`;

export const STATUS_VARIANTS: Record<CoverageStatus, 'green' | 'amber' | 'red' | 'neutral'> = {
  pass: 'green',
  warning: 'amber',
  fail: 'red',
  unmappable: 'neutral',
};

// Ascending severity, so the default "Status, descending" sort reads as worst first.
const STATUS_SEVERITY: CoverageStatus[] = ['pass', 'unmappable', 'warning', 'fail'];

const DEFAULT_SORTING: SortBody[] = [{ field: 'status', order: SortBodyOrderEnum.Desc }];

const DISTRIBUTION_STATUSES: { status: CoverageStatus; color: DistributionBarColor }[] = [
  { status: 'pass', color: 'emerald' },
  { status: 'warning', color: 'amber' },
  { status: 'fail', color: 'red' },
  { status: 'unmappable', color: 'grey' },
];

const ALL_GENES = 'all';
const OPEN_IN_LINKS = ['SNV', 'CNV', 'IGV'];

export function getDistributionItems(
  genes: GeneCoverage[],
  criteria: CoverageCriteria,
  copy: Copy,
): DistributionBarItem[] {
  return DISTRIBUTION_STATUSES.map(({ status, color }) => ({
    key: status,
    label: copy.c(`status.${status}`),
    value: genes.filter(gene => getStatus(gene, criteria) === status).length,
    color,
  }));
}

function cutoffLabel(cutoff: number, copy: Copy) {
  return cutoff === 100 ? copy.percent(100) : `≥ ${copy.percent(cutoff)}`;
}

function filterGenes(
  genes: GeneCoverage[],
  panel: MockPanel | undefined,
  uploaded: UploadedList | undefined,
  search: string,
) {
  const query = search.trim().toLowerCase();
  return genes.filter(
    gene =>
      (!panel || panel.genes.includes(gene.gene)) &&
      (!uploaded || uploaded.inAnalysis.includes(gene.gene)) &&
      gene.gene.toLowerCase().includes(query),
  );
}

type FieldProps = {
  label: string;
  /** Tooltip lines, one per line; also read out as the info button's label */
  info?: string[];
  children: ReactNode;
};

function Field({ label, info, children }: FieldProps) {
  return (
    <div className="flex flex-col gap-2">
      <span className="flex items-center gap-1.5 text-sm font-medium leading-none">
        {label}
        {info && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button type="button" aria-label={info.join('. ')} className="text-muted-foreground">
                <InfoIcon className="size-3.5" />
              </button>
            </TooltipTrigger>
            <TooltipContent className="max-w-xs">
              <span className="flex flex-col gap-0.5">
                {info.map(line => (
                  <span key={line}>{line}</span>
                ))}
              </span>
            </TooltipContent>
          </Tooltip>
        )}
      </span>
      {children}
    </div>
  );
}

function GeneCell({ gene, showChromosome, copy }: { gene: GeneCoverage; showChromosome: boolean; copy: Copy }) {
  return (
    <span className="inline-flex items-baseline gap-1.5">
      <span className={gene.gene.startsWith('ENSG') ? 'font-mono text-xs' : 'font-semibold'}>{gene.gene}</span>
      {showChromosome && (
        <span className="text-xs text-muted-foreground">
          {copy.c('table.chromosome', { chromosome: gene.chromosome })}
        </span>
      )}
    </span>
  );
}

const TOOLTIP_NAME_LIMIT = 5;

// "Uploaded list" and "⚠ N" read as one control: hovering either gives both the outline button's hover.
// Plain CSS: stories are not scanned by Tailwind, so `group-hover:*` classes may not exist.
const UPLOAD_PAIR_CSS =
  '.qc-upload-pair:hover > button { background-color: var(--accent); color: var(--accent-foreground); }';

type UploadControlProps = {
  uploaded?: UploadedList;
  onOpen: (tab?: UploadTab) => void;
  onRemove: () => void;
  copy: Copy;
};

function UploadControl({ uploaded, onOpen, onRemove, copy }: UploadControlProps) {
  const { t } = useI18n();
  const { c, plural } = copy;

  if (!uploaded) {
    return (
      <Button variant="outline" size="sm" onClick={() => onOpen()}>
        <UploadIcon />
        {t('common.upload_id.symbol.button')}
      </Button>
    );
  }

  const missing = uploaded.notInAnalysis;
  const hiddenCount = missing.length - TOOLTIP_NAME_LIMIT;

  return (
    <div className="flex items-center">
      <style>{UPLOAD_PAIR_CSS}</style>
      <div className="qc-upload-pair flex items-center">
        <Button
          variant="outline"
          size="sm"
          className={cn('rounded-r-none', missing.length > 0 && 'border-r-0 pr-1.5')}
          aria-label={`${c('filters.uploaded_list')}, ${plural('upload.matched', uploaded.inAnalysis.length)}`}
          onClick={() => onOpen()}
        >
          <SheetIcon />
          {c('filters.uploaded_list')}
          <Badge>{uploaded.inAnalysis.length}</Badge>
        </Button>
        {missing.length > 0 && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="rounded-none border-l-0 pl-0 pr-2"
                aria-label={plural('upload.not_in_analysis', missing.length)}
                onClick={() => onOpen('out')}
              >
                <Badge variant="neutral">
                  <TriangleAlertIcon />
                  {missing.length}
                </Badge>
              </Button>
            </TooltipTrigger>
            <TooltipContent className="max-w-xs">
              <span className="flex flex-col gap-1">
                <span className="font-semibold">{plural('upload.not_in_analysis', missing.length)}</span>
                <span>
                  {missing.slice(0, TOOLTIP_NAME_LIMIT).join(', ')}
                  {hiddenCount > 0 && ` ${c('upload.more', { count: hiddenCount })}`}
                </span>
                <span>{c('upload.see_details')}</span>
              </span>
            </TooltipContent>
          </Tooltip>
        )}
      </div>
      <Button
        variant="outline"
        size="sm"
        iconOnly
        className="rounded-l-none"
        aria-label={c('actions.remove_list')}
        onClick={onRemove}
      >
        <XIcon />
      </Button>
    </div>
  );
}

// Status legend for the chosen criteria. At a cutoff of 95% or below, no gene can be Warning.
function getCriteriaLegend(depth: number, cutoff: number, copy: Copy) {
  const { c, percent } = copy;
  const hasWarning = cutoff > WARNING_FLOOR;
  return [
    c('criteria_help.pass', { cutoff: cutoffLabel(cutoff, copy), depth }),
    hasWarning && c('criteria_help.warning', { floor: WARNING_FLOOR, cutoff: percent(cutoff) }),
    c('criteria_help.fail', { limit: percent(Math.min(cutoff, WARNING_FLOOR)) }),
    c('criteria_help.tints'),
  ].filter((line): line is string => Boolean(line));
}

type CriteriaControlProps = {
  depth: number;
  cutoff: number;
  onDepthChange: (value: number) => void;
  onCutoffChange: (value: number) => void;
  copy: Copy;
};

function CriteriaControl({ depth, cutoff, onDepthChange, onCutoffChange, copy }: CriteriaControlProps) {
  const { c } = copy;
  const isDefault = depth === DEFAULT_DEPTH && cutoff === DEFAULT_CUTOFF;

  return (
    <Field label={c('filters.criteria')} info={getCriteriaLegend(depth, cutoff, copy)}>
      <div className="flex items-center gap-2">
        <Select value={String(depth)} onValueChange={value => onDepthChange(Number(value))}>
          <SelectTrigger size="sm" className="w-auto gap-1.5" aria-label={c('filters.depth')}>
            <span className="text-muted-foreground">{c('filters.depth')}</span>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DEPTHS.map(option => (
              <SelectItem key={option} value={String(option)}>
                {option}x
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={String(cutoff)} onValueChange={value => onCutoffChange(Number(value))}>
          <SelectTrigger size="sm" className="w-auto gap-1.5" aria-label={c('filters.cutoff')}>
            <span className="text-muted-foreground">{c('filters.cutoff')}</span>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CUTOFFS.map(option => (
              <SelectItem key={option} value={String(option)}>
                {copy.percent(option)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {!isDefault && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="link"
                size="sm"
                onClick={() => {
                  onDepthChange(DEFAULT_DEPTH);
                  onCutoffChange(DEFAULT_CUTOFF);
                }}
              >
                <RotateCcwIcon />
                {c('filters.reset')}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {c('filters.reset_tooltip', { depth: DEFAULT_DEPTH, cutoff: copy.percent(DEFAULT_CUTOFF) })}
            </TooltipContent>
          </Tooltip>
        )}
      </div>
    </Field>
  );
}

const columnHelper = createAppColumnHelper<GeneCoverage>();

function getColumns(criteria: CoverageCriteria, showAllDepths: boolean, duplicated: Set<string>, copy: Copy) {
  const shownDepths: readonly number[] = showAllDepths ? DEPTHS : [criteria.depth];

  return [
    columnHelper.accessor(row => row.gene, {
      id: 'gene',
      header: copy.c('table.gene'),
      cell: info => <GeneCell gene={info.row.original} showChromosome={duplicated.has(info.getValue())} copy={copy} />,
    }),
    columnHelper.accessor(row => STATUS_SEVERITY.indexOf(getStatus(row, criteria)), {
      id: 'status',
      header: copy.c('table.status'),
      cell: info => {
        const status = getStatus(info.row.original, criteria);
        return <Badge variant={STATUS_VARIANTS[status]}>{copy.c(`status.${status}`)}</Badge>;
      },
    }),
    columnHelper.accessor(row => row.size, {
      id: 'size',
      header: copy.c('table.size'),
      cell: info => info.getValue().toLocaleString(copy.isFrench ? 'fr-CA' : 'en'),
    }),
    columnHelper.accessor(row => row.mean, {
      id: 'mean',
      header: copy.c('table.mean'),
      cell: info => `${info.getValue().toLocaleString(copy.isFrench ? 'fr-CA' : 'en', { minimumFractionDigits: 1 })}x`,
    }),
    ...shownDepths.map(depth => {
      const isSelected = depth === criteria.depth;
      const frameClassName = showAllDepths && isSelected ? SELECTED_DEPTH_FRAME : undefined;
      return columnHelper.accessor(row => pctAt(row, depth), {
        id: `pct_${depth}`,
        header: () => (
          <span className={isSelected ? 'font-semibold' : undefined}>{copy.c('table.pct', { depth })}</span>
        ),
        cell: info => (
          <span
            className={cn(isSelected && 'font-semibold', isUnmappable(info.row.original) && 'text-muted-foreground')}
          >
            {info.getValue().toLocaleString(copy.isFrench ? 'fr-CA' : 'en', { minimumFractionDigits: 1 })}
          </span>
        ),
        meta: {
          headerClassName: frameClassName,
          getCellClassName: (gene: GeneCoverage) => {
            const tone = getCellTone(gene, depth, criteria);
            return cn(tone && TONE_CLASSES[tone], frameClassName);
          },
        },
      });
    }),
    columnHelper.accessor(row => row.gene, {
      id: 'open_in',
      header: copy.c('table.open_in'),
      cell: info => (
        <span className="flex items-center gap-1">
          {OPEN_IN_LINKS.map((link, index) => (
            <span key={link} className="flex items-center gap-1">
              {index > 0 && <span aria-hidden>·</span>}
              <AnchorLink href={`#${link.toLowerCase()}-${info.getValue()}`} variant="secondary" size="sm">
                {link}
              </AnchorLink>
            </span>
          ))}
        </span>
      ),
      enableSorting: false,
    }),
  ] as TableColumnDef<GeneCoverage, any>[];
}

function getColumnSettings(copy: Copy) {
  return createColumnSettings([
    { id: 'gene', visible: true, label: copy.c('table.gene') },
    { id: 'status', visible: true, label: copy.c('table.status') },
    { id: 'size', visible: true, label: copy.c('table.size') },
    { id: 'mean', visible: true, label: copy.c('table.mean') },
    ...DEPTHS.map(depth => ({ id: `pct_${depth}`, visible: true, label: copy.c('table.pct', { depth }) })),
    { id: 'open_in', visible: true, label: copy.c('table.open_in') },
  ]);
}

function exportCsv(genes: GeneCoverage[], criteria: CoverageCriteria, sampleId: string) {
  const header = ['gene', 'chromosome', 'status', 'size_bp', 'mean_coverage', ...DEPTHS.map(depth => `pct_${depth}x`)];
  const rows = genes.map(gene => [
    gene.gene,
    gene.chromosome,
    getStatus(gene, criteria),
    gene.size,
    gene.mean,
    ...gene.pct,
  ]);
  const csv = [header, ...rows].map(row => row.join(',')).join('\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  link.download = `gene-coverage-${sampleId}-${criteria.depth}x-${criteria.cutoff}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}

function SummarySkeleton() {
  return (
    <div className="flex flex-col gap-2.5">
      <Skeleton className="h-2 w-full" />
      <div className="flex gap-2">
        <Skeleton className="h-7 w-16" />
        <Skeleton className="h-7 w-20" />
        <Skeleton className="h-7 w-24" />
        <Skeleton className="h-7 w-16" />
        <Skeleton className="h-7 w-28" />
      </div>
    </div>
  );
}

type GeneCoverageViewProps = {
  sample: MockSample;
  sampleSelect: ReactNode;
  initialStatuses: string[];
  state?: GeneCoverageState;
};

function GeneCoverageView({ sample, sampleSelect, initialStatuses, state = 'ready' }: GeneCoverageViewProps) {
  const { t } = useI18n();
  const copy = useQcCopy();
  const { c, plural } = copy;
  const [geneSearch, setGeneSearch] = useState('');
  const [panelId, setPanelId] = useState(ALL_GENES);
  const [uploaded, setUploaded] = useState<UploadedList>();
  const [uploadTab, setUploadTab] = useState<UploadTab | null>(null);
  const [depth, setDepth] = useState<number>(DEFAULT_DEPTH);
  const [cutoff, setCutoff] = useState<number>(DEFAULT_CUTOFF);
  const [showAllDepths, setShowAllDepths] = useState(false);
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>(initialStatuses);
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [selectionSampleId, setSelectionSampleId] = useState(sample.id);

  if (selectionSampleId !== sample.id) {
    setSelectionSampleId(sample.id);
    setRowSelection({});
  }

  const panel = PANELS.find(({ id }) => id === panelId);
  const criteria = useMemo(() => ({ depth, cutoff }), [depth, cutoff]);
  const analysisGenes = useMemo(() => sample.genes.map(gene => gene.gene), [sample]);
  const duplicated = useMemo(
    () => new Set(analysisGenes.filter((gene, index) => analysisGenes.indexOf(gene) !== index)),
    [analysisGenes],
  );
  const columns = useMemo(
    () => getColumns(criteria, showAllDepths, duplicated, copy),
    [criteria, showAllDepths, duplicated, copy.isFrench],
  );
  const columnSettings = useMemo(() => getColumnSettings(copy), [copy.isFrench]);
  // The distribution follows every filter except the status pills, which only filter the table
  const scopedGenes = useMemo(
    () => filterGenes(sample.genes, panel, uploaded, geneSearch),
    [sample, panel, uploaded, geneSearch],
  );
  const data = useMemo(
    () =>
      sortWorstFirst(scopedGenes, criteria).filter(
        gene => selectedStatuses.length === 0 || selectedStatuses.includes(getStatus(gene, criteria)),
      ),
    [scopedGenes, criteria, selectedStatuses],
  );
  const distributionItems = useMemo(
    () => getDistributionItems(scopedGenes, criteria, copy),
    [scopedGenes, criteria, copy.isFrench],
  );
  const selectedGenes = data.filter(gene => rowSelection[geneKey(gene)]);
  const scopeParts = [
    panel ? panel.name : c('summary.all_genes'),
    uploaded && c('summary.uploaded_list', { count: uploaded.inAnalysis.length }),
    c('summary.criteria', { depth, cutoff: cutoffLabel(cutoff, copy) }),
  ].filter(Boolean);

  const getPanelDetail = (option: MockPanel) => {
    const missing = option.genes.filter(symbol => !analysisGenes.includes(symbol)).length;
    const scope = missing === 0 ? c('panel.all_in_analysis') : c('panel.missing', { count: missing });
    return `${plural('panel.genes', option.genes.length)} · ${scope}`;
  };

  const hasActiveFilters = geneSearch !== '' || panelId !== ALL_GENES || !!uploaded || selectedStatuses.length > 0;

  const clearFilters = () => {
    setGeneSearch('');
    setPanelId(ALL_GENES);
    setUploaded(undefined);
    setSelectedStatuses([]);
  };

  const isLoading = state === 'loading';
  const hasCoverage = state !== 'no_coverage';

  const header = (
    <div className="flex items-center gap-3">
      {sampleSelect}
      {hasCoverage && (
        <>
          <Separator className="h-7" orientation="vertical" />
          {isLoading ? (
            <Skeleton className="h-5 w-80" />
          ) : (
            <span className="flex items-baseline gap-2">
              <span className="text-lg font-semibold">{plural('summary.genes', scopedGenes.length)}</span>
              <span className="text-sm text-muted-foreground">{scopeParts.join(' · ')}</span>
            </span>
          )}
        </>
      )}
    </div>
  );

  if (!hasCoverage) {
    return (
      <Card>
        <CardContent className="flex flex-col gap-6">
          {header}
          <Empty
            bordered
            iconType="custom"
            icon={SearchIcon}
            title={c('empty.no_coverage_title')}
            description={c('empty.no_coverage_description')}
          />
        </CardContent>
      </Card>
    );
  }

  const allSelected = selectedGenes.length === data.length;
  const selectionSummary =
    selectedGenes.length > 0 ? (
      <TableSelectionSummary count={selectedGenes.length}>
        {!allSelected && (
          <Button
            variant="link"
            className="h-auto p-0 text-xs"
            onClick={() => setRowSelection(Object.fromEntries(data.map(gene => [geneKey(gene), true])))}
          >
            {t('common.table.select_all')}
          </Button>
        )}
        <Button variant="link" className="h-auto p-0 text-xs" onClick={() => setRowSelection({})}>
          {t('common.table.clear_selection')}
        </Button>
      </TableSelectionSummary>
    ) : undefined;

  return (
    <Card>
      <style>{TONE_CSS}</style>
      <CardContent className="flex flex-col gap-6">
        <section className="flex flex-col gap-4" aria-label={c('sections.gene_coverage')}>
          {header}
          {isLoading ? (
            <SummarySkeleton />
          ) : (
            <div className="flex flex-col gap-2.5">
              <DistributionBar items={distributionItems} />
              <DistributionFilter
                items={distributionItems}
                value={selectedStatuses}
                onValueChange={setSelectedStatuses}
                allLabel={c('summary.all')}
              />
            </div>
          )}
        </section>
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end gap-2">
            <CriteriaControl
              depth={depth}
              cutoff={cutoff}
              onDepthChange={setDepth}
              onCutoffChange={setCutoff}
              copy={copy}
            />
            <Separator className="h-8 mx-2" orientation="vertical" />
            <Field label={c('filters.gene')}>
              <InputGroup className="h-8 w-48">
                <InputGroupInput
                  aria-label={c('filters.gene')}
                  placeholder={c('filters.gene_placeholder')}
                  value={geneSearch}
                  onChange={event => setGeneSearch(event.target.value)}
                />
                {geneSearch && (
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton
                      size="icon-xs"
                      aria-label={c('filters.clear_search')}
                      onClick={() => setGeneSearch('')}
                    >
                      <XIcon />
                    </InputGroupButton>
                  </InputGroupAddon>
                )}
              </InputGroup>
            </Field>
            <Field label={c('filters.panel')}>
              <Select value={panelId} onValueChange={setPanelId}>
                <SelectTrigger size="sm" className="w-72" aria-label={c('filters.panel')}>
                  <SelectValue>{panel ? panel.name : c('filters.all_genes')}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_GENES}>{c('filters.all_genes')}</SelectItem>
                  {PANELS.map(option => (
                    <SelectItem key={option.id} value={option.id}>
                      <div>
                        <div>{option.name}</div>
                        <div className="text-xs text-muted-foreground">{getPanelDetail(option)}</div>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <UploadControl
              uploaded={uploaded}
              onOpen={tab => setUploadTab(tab ?? 'in')}
              onRemove={() => setUploaded(undefined)}
              copy={copy}
            />
            {hasActiveFilters && (
              <Button variant="link" className="text-sm py-2 px-3 h-8" onClick={clearFilters}>
                <XIcon size={14} />
                {t('common.actions.clear')}
              </Button>
            )}
          </div>
          <DataTable
            key={`${sample.id}-${showAllDepths}-${depth}-${copy.isFrench}`}
            id="qc-hifi-gene-coverage"
            columns={columns}
            defaultColumnSettings={columnSettings}
            data={isLoading ? [] : data}
            total={isLoading ? 0 : data.length}
            loadingStates={{ total: isLoading, list: isLoading }}
            pagination={{ type: 'locale', state: { pageIndex: 0, pageSize: 10 } }}
            serverOptions={{ defaultSorting: DEFAULT_SORTING }}
            enableColumnOrdering={false}
            enableFullscreen
            toolbarActions={
              <>
                <div className="flex items-center gap-2 mr-2">
                  <Switch
                    id="qc-show-all-depths"
                    size="sm"
                    checked={showAllDepths}
                    onCheckedChange={setShowAllDepths}
                  />
                  <Label htmlFor="qc-show-all-depths">{c('actions.show_all_depths')}</Label>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={isLoading || data.length === 0}
                  onClick={() => exportCsv(selectedGenes.length > 0 ? selectedGenes : data, criteria, sample.id)}
                >
                  <DownloadIcon />
                  {c('actions.export')}
                </Button>
              </>
            }
            enableRowSelectionColumn
            rowSelection={rowSelection}
            onRowSelectionChange={setRowSelection}
            getRowId={geneKey}
            selectionSummary={selectionSummary}
          />
        </div>
      </CardContent>
      {uploadTab && (
        <UploadDialog
          open
          onOpenChange={open => !open && setUploadTab(null)}
          analysisGenes={analysisGenes}
          knownGenes={KNOWN_GENES}
          initialValue={uploaded?.entries.join('\n') ?? ''}
          initialTab={uploaded ? uploadTab : undefined}
          onApply={setUploaded}
        />
      )}
    </Card>
  );
}

export default GeneCoverageView;
