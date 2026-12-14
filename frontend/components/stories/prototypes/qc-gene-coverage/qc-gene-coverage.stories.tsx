import { type ReactNode, useMemo, useState } from 'react';
import { BrowserRouter } from 'react-router';
import type { Meta, StoryObj } from '@storybook/react-vite';
import type { RowSelectionState } from '@tanstack/react-table';
import { DotIcon, DownloadIcon, InfoIcon, RotateCcwIcon, TriangleAlertIcon, UploadIcon, XIcon } from 'lucide-react';

import AffectedStatusBadge from '@/components/base/badges/affected-status-badge';
import DataTable, {
  createAppColumnHelper,
  createColumnSettings,
  type TableColumnDef,
} from '@/components/base/data-table/data-table';
import TableSelectionSummary from '@/components/base/data-table/data-table-selection-summary';
import DisplayTable from '@/components/base/data-table/display-table';
import DistributionBar, {
  type DistributionBarColor,
  type DistributionBarItem,
} from '@/components/base/distribution-bar/distribution-bar';
import DistributionFilter from '@/components/base/distribution-bar/distribution-filter';
import DistributionSwatch from '@/components/base/distribution-bar/distribution-swatch';
import InformationField from '@/components/base/information/information-field';
import AnchorLink from '@/components/base/navigation/anchor-link';
import PedigreeDiagram from '@/components/base/pedigree/pedigree-diagram';
import { Badge } from '@/components/base/shadcn/badge';
import { Button } from '@/components/base/shadcn/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/base/shadcn/card';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/base/shadcn/input-group';
import { Label } from '@/components/base/shadcn/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/base/shadcn/select';
import { Separator } from '@/components/base/shadcn/separator';
import { Switch } from '@/components/base/shadcn/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/base/shadcn/tabs';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/base/shadcn/tooltip';
import ThresholdBar, { type ThresholdBarZone } from '@/components/base/threshold-bar/threshold-bar';
import { cn } from '@/components/lib/utils';

import { type MockPanel, type MockSample, PANELS, SAMPLES } from './qc-gene-coverage-mock';
import {
  type CoverageCriteria,
  type CoverageStatus,
  CUTOFFS,
  DEFAULT_CUTOFF,
  DEFAULT_DEPTH,
  DEPTHS,
  type GeneCoverage,
  getCellTone,
  getStatus,
  pctAt,
  sortWorstFirst,
  WARNING_FLOOR,
} from './qc-gene-coverage-rules';
import { METRIC_GROUPS, type MetricGroup } from './qc-metric-details-mock';
import {
  CONTAMINATION_MAX,
  CONTAMINATION_MIN,
  CONTAMINATION_TICKS,
  CONTAMINATION_ZONES,
  FAMILY,
  KINSHIP_MAX,
  KINSHIP_MIN,
  KINSHIP_PAIRS,
  KINSHIP_TICKS,
  type KinshipPair,
  QC_SAMPLES,
  type QcSample,
  QUALITY_METRICS,
  type QualityMetric,
  SEX_CHECKS,
  type SexCheck,
} from './qc-overview-mock';

// Classes already used by the Badge, so Tailwind generates them (stories are not scanned).
const TONE_CLASSES: Record<CoverageStatus, string> = {
  pass: '',
  warning: 'bg-badge-amber text-badge-amber-foreground qc-tone-amber',
  fail: 'bg-badge-red text-badge-red-foreground qc-tone-red',
  unmappable: '',
};

// Plain CSS: stories are not scanned by Tailwind. Tinted cells: row line at 10% of the tone; chosen depth
// column: side borders at 30% of the tone on tinted cells, neutral elsewhere.
const SELECTED_DEPTH_FRAME = 'border-l border-r qc-selected-depth';
const mix = (color: string, amount: number) => `color-mix(in oklab, ${color} ${amount}%, transparent)`;
const sides = (color: string) => `border-left-color: ${mix(color, 30)}; border-right-color: ${mix(color, 30)};`;
const AMBER = 'var(--radiant-amber-800)';
const RED = 'var(--radiant-red-700)';
// TODO: in apps/, add `group-hover:bg-badge-*` to TONE_CLASSES instead of the hover rules below
const TONE_CSS = `
.qc-tone-amber { border-bottom-color: ${mix(AMBER, 10)}; }
.qc-tone-red { border-bottom-color: ${mix(RED, 10)}; }
tr:hover > .qc-tone-amber { background-color: var(--color-badge-amber); }
tr:hover > .qc-tone-red { background-color: var(--color-badge-red); }
.qc-selected-depth { ${sides('var(--neutral-foreground)')} }
.qc-selected-depth.qc-tone-amber { ${sides(AMBER)} }
.qc-selected-depth.qc-tone-red { ${sides(RED)} }
`;

const STATUS_BADGES: Record<CoverageStatus, { label: string; variant: 'green' | 'amber' | 'red' | 'neutral' }> = {
  pass: { label: 'Pass', variant: 'green' },
  warning: { label: 'Warning', variant: 'amber' },
  fail: { label: 'Fail', variant: 'red' },
  unmappable: { label: 'Unmappable', variant: 'neutral' },
};

const ALL_GENES = 'all';

// Prototype links: the real targets come with the integration.
const OPEN_IN_LINKS = ['SNV', 'CNV', 'IGV'];

const columnHelper = createAppColumnHelper<GeneCoverage>();

function getColumns(criteria: CoverageCriteria, showAllDepths: boolean) {
  const shownDepths: readonly number[] = showAllDepths ? DEPTHS : [criteria.depth];

  return [
    columnHelper.accessor(row => row.gene, {
      id: 'gene',
      header: 'Gene',
      cell: info => <span className="font-semibold">{info.getValue()}</span>,
      enableSorting: false,
    }),
    columnHelper.accessor(row => row, {
      id: 'status',
      header: 'Status',
      cell: info => {
        const badge = STATUS_BADGES[getStatus(info.getValue(), criteria)];
        return <Badge variant={badge.variant}>{badge.label}</Badge>;
      },
      enableSorting: false,
    }),
    columnHelper.accessor(row => row.size, {
      id: 'size',
      header: 'Size (bp)',
      cell: info => info.getValue().toLocaleString('en'),
      enableSorting: false,
    }),
    columnHelper.accessor(row => row.mean, {
      id: 'mean',
      header: 'Mean cov.',
      cell: info => `${info.getValue().toFixed(1)}x`,
      enableSorting: false,
    }),
    ...shownDepths.map(depth => {
      const isSelected = depth === criteria.depth;
      const frameClassName = showAllDepths && isSelected ? SELECTED_DEPTH_FRAME : undefined;
      return columnHelper.accessor(row => pctAt(row, depth), {
        id: `pct_${depth}`,
        header: () => <span className={isSelected ? 'font-semibold' : undefined}>{`% ≥ ${depth}x`}</span>,
        cell: info => <span className={isSelected ? 'font-semibold' : undefined}>{info.getValue().toFixed(1)}</span>,
        enableSorting: false,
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
      header: 'Open in',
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

const defaultColumnSettings = createColumnSettings([
  { id: 'gene', visible: true, label: 'Gene' },
  { id: 'status', visible: true, label: 'Status' },
  { id: 'size', visible: true, label: 'Size (bp)' },
  { id: 'mean', visible: true, label: 'Mean cov.' },
  ...DEPTHS.map(depth => ({ id: `pct_${depth}`, visible: true, label: `% ≥ ${depth}x` })),
  { id: 'open_in', visible: true, label: 'Open in' },
]);

// Bar and legend order: best to worst, unmappable last.
const DISTRIBUTION_STATUSES: { status: CoverageStatus; color: DistributionBarColor }[] = [
  { status: 'pass', color: 'emerald' },
  { status: 'warning', color: 'amber' },
  { status: 'fail', color: 'red' },
  { status: 'unmappable', color: 'grey' },
];

function getDistributionItems(genes: GeneCoverage[], criteria: CoverageCriteria): DistributionBarItem[] {
  return DISTRIBUTION_STATUSES.map(({ status, color }) => ({
    key: status,
    label: STATUS_BADGES[status].label,
    value: genes.filter(gene => getStatus(gene, criteria) === status).length,
    color,
  }));
}

/** Panel and gene search narrow the genes; the uploaded list will combine with them the same way. */
function filterGenes(genes: GeneCoverage[], panel: MockPanel | undefined, search: string) {
  const query = search.trim().toLowerCase();
  return genes.filter(gene => (!panel || panel.genes.includes(gene.gene)) && gene.gene.toLowerCase().includes(query));
}

function getPanelDetail(panel: MockPanel, sampleGenes: GeneCoverage[]) {
  const missing = panel.genes.filter(symbol => !sampleGenes.some(gene => gene.gene === symbol)).length;
  const genes = `${panel.genes.length} ${panel.genes.length === 1 ? 'gene' : 'genes'}`;
  return `${genes} · ${missing === 0 ? 'all in this analysis' : `${missing} not in this analysis`}`;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium">{label}</span>
      {children}
    </div>
  );
}

function formatCutoff(cutoff: number) {
  return cutoff === 100 ? '100%' : `≥ ${cutoff}%`;
}

type SampleSelectProps = {
  value: string;
  onValueChange: (value: string) => void;
  compact?: boolean;
};

function SampleValue({ sample }: { sample: MockSample }) {
  return (
    <div className="inline-flex gap-1">
      <span className="font-bold">{sample.role}</span>
      <span>{`(Seq. ID ${sample.seqId})`}</span>
    </div>
  );
}

function SampleSelect({ value, onValueChange, compact = false }: SampleSelectProps) {
  const selected = SAMPLES.find(({ id }) => id === value);
  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger
        className={compact ? 'w-auto gap-2' : 'w-56'}
        size={compact ? 'xs' : 'default'}
        aria-label="Sample"
      >
        <SelectValue>{selected && <SampleValue sample={selected} />}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {SAMPLES.map(option => (
          <SelectItem key={option.id} value={option.id}>
            <div>
              <SampleValue sample={option} />
              <div className="flex items-center text-xs text-muted-foreground">
                {`Sample ID ${option.id}`}
                <DotIcon />
                <AffectedStatusBadge status={option.affected} />
              </div>
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

// At a cutoff at or below the warning floor, no gene can be Warning.
function StatusLegend({ depth, cutoff }: CoverageCriteria) {
  const legend = [
    `Pass: ${formatCutoff(cutoff)} of bases at ${depth}x`,
    cutoff > WARNING_FLOOR && `Warning: ${WARNING_FLOOR}%–${cutoff}%`,
    `Fail: below ${Math.min(cutoff, WARNING_FLOOR)}%`,
    'Tints apply the same rule at each depth.',
  ].filter((line): line is string => Boolean(line));
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" aria-label={legend.join('. ')} className="text-muted-foreground">
          <InfoIcon className="size-3.5" />
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">
        <span className="flex flex-col gap-0.5">
          {legend.map(line => (
            <span key={line}>{line}</span>
          ))}
        </span>
      </TooltipContent>
    </Tooltip>
  );
}

function GeneCoveragePrototype({ initialStatuses }: { initialStatuses: string[] }) {
  const [sampleId, setSampleId] = useState(SAMPLES[0].id);
  const [geneSearch, setGeneSearch] = useState('');
  const [panelId, setPanelId] = useState(ALL_GENES);
  const [depth, setDepth] = useState<number>(DEFAULT_DEPTH);
  const [cutoff, setCutoff] = useState<number>(DEFAULT_CUTOFF);
  const [showAllDepths, setShowAllDepths] = useState(false);
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>(initialStatuses);
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});

  const sample = SAMPLES.find(({ id }) => id === sampleId) ?? SAMPLES[0];
  const panel = PANELS.find(({ id }) => id === panelId);
  const criteria = useMemo(() => ({ depth, cutoff }), [depth, cutoff]);
  const columns = useMemo(() => getColumns(criteria, showAllDepths), [criteria, showAllDepths]);
  // The distribution follows every filter except the status pills, which only filter the table
  const scopedGenes = useMemo(() => filterGenes(sample.genes, panel, geneSearch), [sample, panel, geneSearch]);
  const data = useMemo(
    () =>
      sortWorstFirst(scopedGenes, criteria).filter(
        gene => selectedStatuses.length === 0 || selectedStatuses.includes(getStatus(gene, criteria)),
      ),
    [scopedGenes, criteria, selectedStatuses],
  );
  const distributionItems = useMemo(() => getDistributionItems(scopedGenes, criteria), [scopedGenes, criteria]);
  const selectedGenes = sample.genes.filter(gene => rowSelection[gene.gene]);
  const cutoffLabel = formatCutoff(cutoff);
  const isLabDefault = depth === DEFAULT_DEPTH && cutoff === DEFAULT_CUTOFF;
  const hasGeneFilters = geneSearch !== '' || panelId !== ALL_GENES;
  const allSelected = data.every(gene => rowSelection[gene.gene]);

  const handleSampleChange = (value: string) => {
    setSampleId(value);
    setRowSelection({});
  };

  const resetCriteria = () => {
    setDepth(DEFAULT_DEPTH);
    setCutoff(DEFAULT_CUTOFF);
  };

  const clearGeneFilters = () => {
    setGeneSearch('');
    setPanelId(ALL_GENES);
  };

  return (
    <Card>
      <style>{TONE_CSS}</style>
      <CardContent className="flex flex-col gap-3">
        <div className="mb-3 flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <SampleSelect value={sampleId} onValueChange={handleSampleChange} compact />
            <Separator className="h-7" orientation="vertical" />
            <span className="flex items-baseline gap-2">
              <span className="text-lg font-semibold">{`${scopedGenes.length} genes`}</span>
              <span className="text-sm text-muted-foreground">
                {`${panel?.name ?? 'All genes of the analysis'} · ${depth}x on ${cutoffLabel} of bases`}
              </span>
            </span>
          </div>
          <div className="flex flex-col gap-2.5">
            <DistributionBar items={distributionItems} />
            <DistributionFilter
              items={distributionItems}
              value={selectedStatuses}
              onValueChange={setSelectedStatuses}
              allLabel="All"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div className="flex flex-col gap-2">
            <span className="flex items-center gap-1.5 text-sm font-medium leading-none">
              Coverage criteria
              <StatusLegend depth={depth} cutoff={cutoff} />
            </span>
            <div className="flex items-center gap-2">
              <Select value={String(depth)} onValueChange={value => setDepth(Number(value))}>
                <SelectTrigger size="sm" className="w-auto gap-1.5" aria-label="Depth">
                  <span className="text-muted-foreground">Depth</span>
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
              <Select value={String(cutoff)} onValueChange={value => setCutoff(Number(value))}>
                <SelectTrigger size="sm" className="w-auto gap-1.5" aria-label="Bases">
                  <span className="text-muted-foreground">Bases</span>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CUTOFFS.map(option => (
                    <SelectItem key={option} value={String(option)}>
                      {formatCutoff(option)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {!isLabDefault && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="link" size="sm" onClick={resetCriteria}>
                      <RotateCcwIcon />
                      Reset
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{`Reset to default (${DEFAULT_DEPTH}x, ${formatCutoff(DEFAULT_CUTOFF)})`}</TooltipContent>
                </Tooltip>
              )}
            </div>
          </div>
          <Separator className="mx-2 h-8" orientation="vertical" />
          <Field label="Filter by gene">
            <InputGroup className="h-8 w-48">
              <InputGroupInput
                aria-label="Filter by gene"
                placeholder="e.g. BRAF"
                value={geneSearch}
                onChange={event => setGeneSearch(event.target.value)}
              />
              {geneSearch && (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton size="icon-xs" aria-label="Clear gene filter" onClick={() => setGeneSearch('')}>
                    <XIcon />
                  </InputGroupButton>
                </InputGroupAddon>
              )}
            </InputGroup>
          </Field>
          <Field label="Panel">
            <Select value={panelId} onValueChange={setPanelId}>
              <SelectTrigger size="sm" className="w-72" aria-label="Panel">
                <SelectValue>{panel ? panel.name : 'All genes'}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_GENES}>All genes</SelectItem>
                {PANELS.map(option => (
                  <SelectItem key={option.id} value={option.id}>
                    <div>
                      <div>{option.name}</div>
                      <div className="text-xs text-muted-foreground">{getPanelDetail(option, sample.genes)}</div>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Button variant="outline" size="sm" disabled>
            <UploadIcon />
            Upload a gene list
          </Button>
          {hasGeneFilters && (
            <Button variant="link" size="sm" onClick={clearGeneFilters}>
              <XIcon />
              Clear
            </Button>
          )}
        </div>

        <DataTable
          key={`${sampleId}-${panelId}-${geneSearch}-${depth}-${cutoff}-${showAllDepths}-${selectedStatuses.join()}`}
          id="qc-gene-coverage-prototype"
          columns={columns}
          defaultColumnSettings={defaultColumnSettings}
          data={data}
          total={data.length}
          loadingStates={{ total: false, list: false }}
          pagination={{ type: 'locale', state: { pageIndex: 0, pageSize: 10 } }}
          enableColumnOrdering={false}
          enableFullscreen
          toolbarActions={
            <>
              <div className="flex items-center gap-2 mr-2">
                <Switch id="qc-show-all-depths" size="sm" checked={showAllDepths} onCheckedChange={setShowAllDepths} />
                <Label htmlFor="qc-show-all-depths">Show all depths</Label>
              </div>
              <Button variant="ghost" size="sm" disabled>
                <DownloadIcon />
                Export (CSV)
              </Button>
            </>
          }
          enableRowSelectionColumn
          rowSelection={rowSelection}
          onRowSelectionChange={setRowSelection}
          getRowId={row => row.gene}
          selectionSummary={
            selectedGenes.length > 0 ? (
              <TableSelectionSummary count={selectedGenes.length}>
                {!allSelected && (
                  <Button
                    variant="link"
                    className="h-auto p-0 text-xs"
                    onClick={() =>
                      setRowSelection({ ...rowSelection, ...Object.fromEntries(data.map(gene => [gene.gene, true])) })
                    }
                  >
                    Select all
                  </Button>
                )}
                <Button variant="link" className="h-auto p-0 text-xs" onClick={() => setRowSelection({})}>
                  Clear selection
                </Button>
              </TableSelectionSummary>
            ) : undefined
          }
        />
      </CardContent>
    </Card>
  );
}

type QcVerdict = 'pass' | 'warning' | 'fail';

const VERDICT_ORDER: QcVerdict[] = ['pass', 'warning', 'fail'];

const VERDICT_BADGES: Record<QcVerdict, { label: string; variant: 'green' | 'amber' | 'red' }> = {
  pass: { label: 'Pass', variant: 'green' },
  warning: { label: 'Warning', variant: 'amber' },
  fail: { label: 'Fail', variant: 'red' },
};

const OVERVIEW_CRITERIA: CoverageCriteria = { depth: DEFAULT_DEPTH, cutoff: DEFAULT_CUTOFF };

const NO_STATUSES: string[] = [];

const KINSHIP_LEGEND: { color: DistributionBarColor; label: string }[] = [
  { color: 'emerald', label: 'Pass' },
  { color: 'red', label: 'Fail' },
  { color: 'grey', label: 'Not defined yet (0.20–0.35) · pending lab' },
];

const formatKinship = (value: number) => value.toFixed(2);
const formatPercent = (value: number) => `${value}%`;

function getZoneVerdict(zones: ThresholdBarZone[], value: number): QcVerdict {
  const variant = (zones.find(zone => value < zone.to) ?? zones.at(-1))?.variant;
  if (variant === 'red') return 'fail';
  if (variant === 'amber') return 'warning';
  return 'pass';
}

const worstVerdict = (verdicts: QcVerdict[]) =>
  VERDICT_ORDER[Math.max(0, ...verdicts.map(verdict => VERDICT_ORDER.indexOf(verdict)))];

function getSampleVerdict(sampleId: string) {
  return worstVerdict(QUALITY_METRICS.map(metric => getZoneVerdict(metric.zones, metric.values[sampleId])));
}

function getSampleRole(sampleId: string) {
  return QC_SAMPLES.find(({ id }) => id === sampleId)?.role ?? sampleId;
}

function VerdictBadge({ verdict, children }: { verdict: QcVerdict; children?: ReactNode }) {
  return <Badge variant={VERDICT_BADGES[verdict].variant}>{children ?? VERDICT_BADGES[verdict].label}</Badge>;
}

function SectionHeading({ children }: { children: ReactNode }) {
  return <span className="text-xs font-semibold uppercase text-muted-foreground">{children}</span>;
}

function SampleHeader({ sample }: { sample: QcSample }) {
  return (
    <span className="flex flex-col">
      <span>{sample.role}</span>
      <span className="text-xs font-normal text-muted-foreground">{sample.id}</span>
    </span>
  );
}

const kinshipColumnHelper = createAppColumnHelper<KinshipPair>();

const KINSHIP_COLUMNS = [
  kinshipColumnHelper.accessor(row => row.pair, { id: 'pair', header: 'Pair', cell: info => info.getValue() }),
  kinshipColumnHelper.accessor(row => row.expected, {
    id: 'expected',
    header: 'Expected',
    cell: info => info.getValue(),
  }),
  kinshipColumnHelper.accessor(row => row, {
    id: 'kinship',
    header: 'Kinship',
    size: 320,
    cell: info => (
      <ThresholdBar
        zones={info.getValue().zones}
        value={info.getValue().value}
        min={KINSHIP_MIN}
        max={KINSHIP_MAX}
        ticks={KINSHIP_TICKS}
        formatValue={formatKinship}
        label={`Kinship ${info.getValue().pair}`}
      />
    ),
  }),
  kinshipColumnHelper.accessor(row => row.value, {
    id: 'value',
    header: 'Value',
    cell: info => <span className="font-semibold">{formatKinship(info.getValue())}</span>,
  }),
] as TableColumnDef<KinshipPair, any>[];

const sexColumnHelper = createAppColumnHelper<SexCheck>();

const SEX_COLUMNS = [
  sexColumnHelper.accessor(row => row.sampleId, {
    id: 'sample',
    header: 'Sample',
    cell: info => `${getSampleRole(info.getValue())} (${info.getValue()})`,
  }),
  sexColumnHelper.accessor(row => row.reportedSex, {
    id: 'reported_sex',
    header: 'Reported Sex',
    cell: info => info.getValue(),
  }),
  sexColumnHelper.accessor(row => row.measuredSex, {
    id: 'measured_sex',
    header: 'Measured Sex (Ploidy)',
    cell: info => info.getValue(),
  }),
  sexColumnHelper.accessor(row => row, {
    id: 'contamination',
    header: 'Contamination',
    size: 320,
    cell: info => (
      <ThresholdBar
        zones={CONTAMINATION_ZONES}
        value={info.getValue().contamination}
        min={CONTAMINATION_MIN}
        max={CONTAMINATION_MAX}
        ticks={CONTAMINATION_TICKS}
        formatValue={formatPercent}
        label={`Contamination ${getSampleRole(info.getValue().sampleId)}`}
      />
    ),
  }),
  sexColumnHelper.accessor(row => row.contamination, {
    id: 'value',
    header: 'Value',
    cell: info => <span className="font-semibold">{formatPercent(info.getValue())}</span>,
  }),
] as TableColumnDef<SexCheck, any>[];

function IdentityCard() {
  const [showChecks, setShowChecks] = useState(false);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Identity</CardTitle>
        <CardDescription>Does each sample match the right person?</CardDescription>
        <CardAction>
          <VerdictBadge verdict="pass" />
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span>{`Sex, contamination and kinship pass for ${QC_SAMPLES.length} samples.`}</span>
          <Button variant="link" className="px-0" aria-expanded={showChecks} onClick={() => setShowChecks(!showChecks)}>
            {showChecks ? 'Hide checks' : 'Show checks'}
          </Button>
        </div>
        {showChecks && (
          <>
            <section className="flex flex-col gap-3">
              <SectionHeading>Family</SectionHeading>
              <div className="rounded-md bg-muted-subdued p-4">
                <PedigreeDiagram
                  father={FAMILY.father}
                  mother={FAMILY.mother}
                  offspring={[FAMILY.proband]}
                  className="flex justify-center"
                />
              </div>
            </section>
            <section className="flex flex-col gap-3">
              <SectionHeading>{`Kinship · ${KINSHIP_PAIRS.length} pairs`}</SectionHeading>
              <DisplayTable data={KINSHIP_PAIRS} columns={KINSHIP_COLUMNS} />
              <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
                {KINSHIP_LEGEND.map(({ color, label }, index) => (
                  <li key={color} className="flex items-center gap-2">
                    <DistributionSwatch color={color} index={index} />
                    {label}
                  </li>
                ))}
              </ul>
            </section>
            <section className="flex flex-col gap-3">
              <SectionHeading>Sex and contamination</SectionHeading>
              <DisplayTable data={SEX_CHECKS} columns={SEX_COLUMNS} />
            </section>
          </>
        )}
      </CardContent>
    </Card>
  );
}

type QualityRow = { id: string; label: string; rule?: string; metric?: QualityMetric };

const QUALITY_ROWS: QualityRow[] = [
  { id: 'verdict', label: 'Verdict' },
  ...QUALITY_METRICS.map(metric => ({ id: metric.id, label: metric.label, rule: metric.rule, metric })),
];

function QualityValue({ metric, sample }: { metric: QualityMetric; sample: QcSample }) {
  const value = metric.values[sample.id];
  const verdict = getZoneVerdict(metric.zones, value);
  const text = `${value}${metric.unit}`;

  return (
    // The table cell clips its first div: this wrapper gives the value room past the bar ends
    <div>
      <ThresholdBar
        zones={metric.zones}
        value={value}
        min={metric.min}
        max={metric.max}
        label={`${metric.label} ${sample.role}`}
        showValue
        renderValue={() =>
          verdict === 'pass' ? (
            <span className="font-semibold">{text}</span>
          ) : (
            <VerdictBadge verdict={verdict}>
              <TriangleAlertIcon />
              {text}
            </VerdictBadge>
          )
        }
        className="w-32"
      />
    </div>
  );
}

const qualityColumnHelper = createAppColumnHelper<QualityRow>();

const QUALITY_COLUMNS = [
  qualityColumnHelper.accessor(row => row, {
    id: 'indicator',
    header: 'Indicator',
    size: 220,
    cell: info => (
      <span className="flex flex-col">
        <span className="font-medium">{info.getValue().label}</span>
        {info.getValue().rule && <span className="text-xs text-muted-foreground">{info.getValue().rule}</span>}
      </span>
    ),
  }),
  ...QC_SAMPLES.map(sample =>
    qualityColumnHelper.accessor(row => row.metric, {
      id: sample.id,
      header: () => <SampleHeader sample={sample} />,
      cell: info => {
        const metric = info.getValue();
        return metric ? (
          <QualityValue metric={metric} sample={sample} />
        ) : (
          <VerdictBadge verdict={getSampleVerdict(sample.id)} />
        );
      },
    }),
  ),
] as TableColumnDef<QualityRow, any>[];

function SequencingQualityCard() {
  const verdicts = QC_SAMPLES.map(sample => getSampleVerdict(sample.id));
  const verdict = worstVerdict(verdicts);
  const count = verdicts.filter(sampleVerdict => sampleVerdict === verdict).length;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sequencing Quality</CardTitle>
        <CardDescription>
          Did sequencing work for each person? The bars place each value against its threshold.
        </CardDescription>
        <CardAction>
          <VerdictBadge verdict={verdict}>
            {verdict === 'pass'
              ? undefined
              : `${VERDICT_BADGES[verdict].label} · ${count} sample${count > 1 ? 's' : ''}`}
          </VerdictBadge>
        </CardAction>
      </CardHeader>
      <CardContent>
        <DisplayTable data={QUALITY_ROWS} columns={QUALITY_COLUMNS} fullHeight />
      </CardContent>
    </Card>
  );
}

function GeneCoverageSummaryCard({ onOpenGeneCoverage }: { onOpenGeneCoverage: (statuses: string[]) => void }) {
  const sample = SAMPLES[0];
  const distributionItems = useMemo(() => getDistributionItems(sample.genes, OVERVIEW_CRITERIA), [sample]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Gene Coverage</CardTitle>
        <CardDescription>
          {`${sample.role} (${sample.id}) · All genes · ${DEFAULT_DEPTH}x on ${formatCutoff(DEFAULT_CUTOFF)} of bases · ${sample.genes.length} genes`}
        </CardDescription>
        <CardAction>
          <Button variant="outline" onClick={() => onOpenGeneCoverage(NO_STATUSES)}>
            Open gene coverage
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-2.5">
        <DistributionBar items={distributionItems} />
        <DistributionFilter
          items={distributionItems}
          value={NO_STATUSES}
          onValueChange={onOpenGeneCoverage}
          allLabel="All"
        />
      </CardContent>
    </Card>
  );
}

function OverviewPrototype({ onOpenGeneCoverage }: { onOpenGeneCoverage: (statuses: string[]) => void }) {
  return (
    <div className="flex flex-col gap-4">
      <IdentityCard />
      <SequencingQualityCard />
      <GeneCoverageSummaryCard onOpenGeneCoverage={onOpenGeneCoverage} />
    </div>
  );
}

function MetricGroupCard({ group }: { group: MetricGroup }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle>{group.title}</CardTitle>
        <Badge variant="outline">{group.source}</Badge>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {group.metrics.map(metric => (
          <InformationField key={metric.label} label={metric.label} valueAlign="right" divider>
            {metric.value}
          </InformationField>
        ))}
      </CardContent>
    </Card>
  );
}

function MetricDetailsPrototype() {
  const [sampleId, setSampleId] = useState(SAMPLES[0].id);

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardContent className="flex flex-col gap-4">
          <Field label="Sample">
            <SampleSelect value={sampleId} onValueChange={setSampleId} />
          </Field>
          <div className="flex items-center gap-3 border-t pt-4">
            <Badge variant="green">Pass</Badge>
            <span className="text-sm">All threshold metrics are within the lab limits.</span>
          </div>
        </CardContent>
      </Card>
      <div className="grid grid-cols-3 gap-4">
        {METRIC_GROUPS.map(group => (
          <MetricGroupCard key={group.id} group={group} />
        ))}
      </div>
    </div>
  );
}

const OVERVIEW_SECTION = 'overview';
const GENE_COVERAGE_SECTION = 'gene-coverage';
const METRIC_DETAILS_SECTION = 'metric-details';

const QC_SECTIONS = [
  { value: OVERVIEW_SECTION, label: 'Overview' },
  { value: GENE_COVERAGE_SECTION, label: 'Gene coverage' },
  { value: METRIC_DETAILS_SECTION, label: 'Metric details' },
];

const DEFAULT_QC_SECTION = OVERVIEW_SECTION;

function QcPrototype() {
  const [section, setSection] = useState(DEFAULT_QC_SECTION);
  const [initialStatuses, setInitialStatuses] = useState<string[]>(NO_STATUSES);

  const handleSectionChange = (value: string) => {
    if (!value) return;
    setInitialStatuses(NO_STATUSES);
    setSection(value);
  };

  const openGeneCoverage = (statuses: string[]) => {
    setInitialStatuses(statuses);
    setSection(GENE_COVERAGE_SECTION);
  };

  return (
    <div className="flex flex-col gap-4">
      <Tabs value={section} onValueChange={handleSectionChange}>
        <TabsList aria-label="QC sections">
          {QC_SECTIONS.map(({ value, label }) => (
            <TabsTrigger key={value} value={value}>
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {section === OVERVIEW_SECTION && <OverviewPrototype onOpenGeneCoverage={openGeneCoverage} />}
      {section === GENE_COVERAGE_SECTION && <GeneCoveragePrototype initialStatuses={initialStatuses} />}
      {section === METRIC_DETAILS_SECTION && <MetricDetailsPrototype />}
    </div>
  );
}

const meta = {
  title: 'Prototypes/QC Gene Coverage',
  component: QcPrototype,
  decorators: [
    Story => (
      <BrowserRouter>
        <Story />
      </BrowserRouter>
    ),
  ],
} satisfies Meta<typeof QcPrototype>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
