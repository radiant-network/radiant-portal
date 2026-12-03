import { type ReactNode, useMemo, useState } from 'react';
import { BrowserRouter } from 'react-router';
import type { Meta, StoryObj } from '@storybook/react-vite';
import type { RowSelectionState } from '@tanstack/react-table';
import { DownloadIcon, UploadIcon } from 'lucide-react';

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
import InformationField from '@/components/base/information/information-field';
import AnchorLink from '@/components/base/navigation/anchor-link';
import { Badge } from '@/components/base/shadcn/badge';
import { Button } from '@/components/base/shadcn/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/base/shadcn/card';
import { Input } from '@/components/base/shadcn/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/base/shadcn/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/base/shadcn/toggle-group';
import { cn } from '@/components/lib/utils';

import { type MockPanel, PANELS, SAMPLES } from './qc-gene-coverage-mock';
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
  getWeightedMeanCoverage,
  pctAt,
  sortWorstFirst,
} from './qc-gene-coverage-rules';
import { METRIC_GROUPS, type MetricGroup } from './qc-metric-details-mock';

// Classes already used by the Badge, so Tailwind generates them (stories are not scanned).
const TONE_CLASSES: Record<CoverageStatus, string> = {
  pass: 'bg-badge-green text-badge-green-foreground',
  warning: 'bg-badge-amber text-badge-amber-foreground',
  fail: 'bg-badge-red text-badge-red-foreground',
  unmappable: '',
};

// Plain CSS: stories are not scanned by Tailwind, and `border-primary` would recolour the row separators too.
const SELECTED_DEPTH_FRAME = 'border-l border-r qc-selected-depth';
const SELECTED_DEPTH_FRAME_CSS =
  '.qc-selected-depth { border-left-color: var(--primary); border-right-color: var(--primary); }';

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

function getPanelLabel(panel: MockPanel, sampleGenes: GeneCoverage[]) {
  const inSample = panel.genes.filter(symbol => sampleGenes.some(gene => gene.gene === symbol)).length;
  return `${panel.name} (${inSample}/${panel.genes.length})`;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium">{label}</span>
      {children}
    </div>
  );
}

function SampleSelect({ value, onValueChange }: { value: string; onValueChange: (value: string) => void }) {
  return (
    <Field label="Sample">
      <Select value={value} onValueChange={onValueChange}>
        <SelectTrigger className="w-56" aria-label="Sample">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {SAMPLES.map(option => (
            <SelectItem key={option.id} value={option.id}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

function GeneCoveragePrototype() {
  const [sampleId, setSampleId] = useState(SAMPLES[0].id);
  const [geneSearch, setGeneSearch] = useState('');
  const [panelId, setPanelId] = useState(ALL_GENES);
  const [depth, setDepth] = useState<number>(DEFAULT_DEPTH);
  const [cutoff, setCutoff] = useState<number>(DEFAULT_CUTOFF);
  const [showAllDepths, setShowAllDepths] = useState(false);
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([]);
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
  const cutoffLabel = cutoff === 100 ? '100%' : `≥ ${cutoff}%`;
  const isLabDefault = depth === DEFAULT_DEPTH && cutoff === DEFAULT_CUTOFF;

  const handleSampleChange = (value: string) => {
    setSampleId(value);
    setRowSelection({});
  };

  return (
    <div className="flex flex-col gap-4">
      <style>{SELECTED_DEPTH_FRAME_CSS}</style>
      <Card>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end gap-4">
            <SampleSelect value={sampleId} onValueChange={handleSampleChange} />
            <Field label="Gene">
              <Input
                className="w-56"
                aria-label="Gene"
                placeholder="Search by gene"
                value={geneSearch}
                onChange={event => setGeneSearch(event.target.value)}
              />
            </Field>
            <Field label="Panel">
              <Select value={panelId} onValueChange={setPanelId}>
                <SelectTrigger className="w-64" aria-label="Panel">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_GENES}>All genes of the analysis</SelectItem>
                  {PANELS.map(option => (
                    <SelectItem key={option.id} value={option.id}>
                      {getPanelLabel(option, sample.genes)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Button variant="outline" disabled>
              <UploadIcon />
              Upload a gene list
            </Button>
          </div>
          <div className="flex flex-col gap-3 border-t pt-4">
            <span className="text-xs font-semibold uppercase text-muted-foreground">Coverage criteria</span>
            <div className="flex flex-wrap items-end gap-4">
              <Field label="Minimum depth">
                <Select value={String(depth)} onValueChange={value => setDepth(Number(value))}>
                  <SelectTrigger className="w-40" aria-label="Minimum depth">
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
              </Field>
              <Field label="Bases at this depth">
                <Select value={String(cutoff)} onValueChange={value => setCutoff(Number(value))}>
                  <SelectTrigger className="w-40" aria-label="Bases at this depth">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CUTOFFS.map(option => (
                      <SelectItem key={option} value={String(option)}>
                        {option === 100 ? '100%' : `≥ ${option}%`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              {!isLabDefault && (
                <Button
                  variant="link"
                  onClick={() => {
                    setDepth(DEFAULT_DEPTH);
                    setCutoff(DEFAULT_CUTOFF);
                  }}
                >
                  Reset to default (15x on 100%)
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle>{`${scopedGenes.length} genes · ${depth}x on ${cutoffLabel} of bases`}</CardTitle>
          <span className="text-sm text-muted-foreground">
            {`${sample.label} · weighted mean coverage `}
            <span className="font-semibold text-foreground">{`${getWeightedMeanCoverage(scopedGenes).toFixed(0)}x`}</span>
          </span>
        </CardHeader>
        <CardContent className="flex flex-col gap-2.5">
          <DistributionBar items={distributionItems} />
          <DistributionFilter
            items={distributionItems}
            value={selectedStatuses}
            onValueChange={setSelectedStatuses}
            allLabel="All"
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>{`${data.length} Genes`}</CardTitle>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setShowAllDepths(!showAllDepths)}>
              {showAllDepths ? 'Hide other depths' : 'Show all depths'}
            </Button>
            <Button variant="outline" disabled>
              <DownloadIcon />
              Export (CSV)
            </Button>
          </div>
        </CardHeader>
        <CardContent>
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
            enableRowSelectionColumn
            rowSelection={rowSelection}
            onRowSelectionChange={setRowSelection}
            getRowId={row => row.gene}
            selectionSummary={
              selectedGenes.length > 0 ? <TableSelectionSummary count={selectedGenes.length} /> : undefined
            }
          />
        </CardContent>
      </Card>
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
          <SampleSelect value={sampleId} onValueChange={setSampleId} />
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

const QC_SECTIONS = [
  { value: 'overview', label: 'Overview' },
  { value: 'gene-coverage', label: 'Gene coverage' },
  { value: 'metric-details', label: 'Metric details' },
];

const DEFAULT_QC_SECTION = 'gene-coverage';

function QcPrototype() {
  const [section, setSection] = useState(DEFAULT_QC_SECTION);

  return (
    <div className="flex flex-col gap-4">
      <ToggleGroup
        type="single"
        variant="outline"
        value={section}
        aria-label="QC sections"
        className="self-start"
        onValueChange={value => value && setSection(value)}
      >
        {QC_SECTIONS.map(({ value, label }) => (
          <ToggleGroupItem key={value} value={value}>
            {label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {section === 'overview' && (
        <Card>
          <CardContent className="text-sm text-muted-foreground">Overview: not prototyped yet.</CardContent>
        </Card>
      )}
      {section === 'gene-coverage' && <GeneCoveragePrototype />}
      {section === 'metric-details' && <MetricDetailsPrototype />}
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
