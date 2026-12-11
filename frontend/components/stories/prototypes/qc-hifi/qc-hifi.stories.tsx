import { type ReactNode, useMemo, useState } from 'react';
import { BrowserRouter } from 'react-router';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { DotIcon, TriangleAlertIcon } from 'lucide-react';

import AffectedStatusBadge from '@/components/base/badges/affected-status-badge';
import { createAppColumnHelper, type TableColumnDef } from '@/components/base/data-table/data-table';
import DisplayTable from '@/components/base/data-table/display-table';
import DistributionBar, { type DistributionBarColor } from '@/components/base/distribution-bar/distribution-bar';
import DistributionFilter from '@/components/base/distribution-bar/distribution-filter';
import DistributionSwatch from '@/components/base/distribution-bar/distribution-swatch';
import InformationField from '@/components/base/information/information-field';
import PedigreeDiagram from '@/components/base/pedigree/pedigree-diagram';
import { Badge } from '@/components/base/shadcn/badge';
import { Button } from '@/components/base/shadcn/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/base/shadcn/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/base/shadcn/select';
import { Separator } from '@/components/base/shadcn/separator';
import { Tabs, TabsList, TabsTrigger } from '@/components/base/shadcn/tabs';
import ThresholdBar, { type ThresholdBarZone } from '@/components/base/threshold-bar/threshold-bar';
import { useI18n } from '@/components/hooks/i18n';

import { type MockSample, SAMPLES } from './qc-gene-coverage-mock';
import { type CoverageCriteria, DEFAULT_CUTOFF, DEFAULT_DEPTH } from './qc-gene-coverage-rules';
import { useQcCopy } from './qc-hifi-copy';
import GeneCoverageView, { type GeneCoverageState, getDistributionItems } from './qc-hifi-gene-coverage';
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

function SampleValue({ sample }: { sample: MockSample }) {
  const { t } = useI18n();
  return (
    <span className="inline-flex gap-1">
      <span className="font-bold">{t(`common.relationships.${sample.relationship}`)}</span>
      <span>{`(${sample.id})`}</span>
    </span>
  );
}

// TODO: stand-in for the Variants sample select, which is not a standalone component yet
function SampleSelect({ sample, onValueChange }: { sample: MockSample; onValueChange: (value: string) => void }) {
  const { t } = useI18n();
  const { c } = useQcCopy();
  return (
    <Select value={sample.id} onValueChange={onValueChange}>
      <SelectTrigger className="w-auto gap-2" size="xs" aria-label={c('sample.label')}>
        <SelectValue>
          <SampleValue sample={sample} />
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {SAMPLES.map(option => (
          <SelectItem key={option.id} value={option.id}>
            <div>
              <SampleValue sample={option} />
              <div className="flex items-center text-xs text-muted-foreground">
                {`${t('case_entity.variants.filters.sequencing_id')} ${option.seqId}`}
                {option.affected && (
                  <>
                    <DotIcon />
                    <AffectedStatusBadge status={option.affected} />
                  </>
                )}
              </div>
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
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
  const copy = useQcCopy();
  const sample = SAMPLES[0];
  const distributionItems = useMemo(
    () => getDistributionItems(sample.genes, OVERVIEW_CRITERIA, copy),
    [sample, copy.isFrench],
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Gene Coverage</CardTitle>
        <CardDescription>
          {`${sample.label} · All genes · ${DEFAULT_DEPTH}x on ${DEFAULT_CUTOFF}% of bases · ${sample.genes.length} genes`}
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
          allLabel={copy.c('summary.all')}
        />
      </CardContent>
    </Card>
  );
}

function OverviewPrototype({ onOpenGeneCoverage }: { onOpenGeneCoverage: (statuses: string[]) => void }) {
  return (
    <div className="flex flex-col gap-3">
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

function MetricDetailsPrototype({ sampleSelect }: { sampleSelect: ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <Card className="py-4">
        <CardContent className="flex items-center gap-3">
          {sampleSelect}
          <Separator className="h-7" orientation="vertical" />
          <Badge variant="green">Pass</Badge>
          <span className="text-sm">All threshold metrics are within the lab limits.</span>
        </CardContent>
      </Card>
      <div className="grid grid-cols-3 gap-3">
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
  { value: OVERVIEW_SECTION, label: 'sections.overview' },
  { value: GENE_COVERAGE_SECTION, label: 'sections.gene_coverage' },
  { value: METRIC_DETAILS_SECTION, label: 'sections.metric_details' },
] as const;

const DEFAULT_QC_SECTION = OVERVIEW_SECTION;

const SEQ_ID_PARAM = 'seq_id';

// Kept in the URL like the Variants tab, so the sample survives a tab switch and a reload.
function getInitialSampleId() {
  const seqId = Number(new URLSearchParams(window.location.search).get(SEQ_ID_PARAM));
  return (SAMPLES.find(sample => sample.seqId === seqId) ?? SAMPLES[0]).id;
}

function writeSeqIdParam(sample: MockSample) {
  const url = new URL(window.location.href);
  url.searchParams.set(SEQ_ID_PARAM, String(sample.seqId));
  window.history.replaceState(null, '', url);
}

type QcPrototypeProps = { initialSection?: string; geneCoverageState?: GeneCoverageState };

function QcPrototype({ initialSection = DEFAULT_QC_SECTION, geneCoverageState }: QcPrototypeProps) {
  const { c } = useQcCopy();
  const [section, setSection] = useState(initialSection);
  const [sampleId, setSampleId] = useState(getInitialSampleId);
  const [initialStatuses, setInitialStatuses] = useState<string[]>(NO_STATUSES);

  const sample = SAMPLES.find(({ id }) => id === sampleId) ?? SAMPLES[0];

  const selectSample = (value: string) => {
    const next = SAMPLES.find(({ id }) => id === value) ?? SAMPLES[0];
    setSampleId(next.id);
    writeSeqIdParam(next);
  };

  const handleSectionChange = (value: string) => {
    setInitialStatuses(NO_STATUSES);
    setSection(value);
  };

  const openGeneCoverage = (statuses: string[]) => {
    setInitialStatuses(statuses);
    selectSample(SAMPLES[0].id);
    setSection(GENE_COVERAGE_SECTION);
  };

  const sampleSelect = <SampleSelect sample={sample} onValueChange={selectSample} />;

  return (
    <div className="bg-muted min-h-screen flex flex-col gap-3 p-3">
      <Tabs value={section} onValueChange={handleSectionChange}>
        <TabsList aria-label={c('sections.label')}>
          {QC_SECTIONS.map(({ value, label }) => (
            <TabsTrigger key={value} value={value}>
              {c(label)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {section === OVERVIEW_SECTION && <OverviewPrototype onOpenGeneCoverage={openGeneCoverage} />}
      {section === GENE_COVERAGE_SECTION && (
        <GeneCoverageView
          sample={sample}
          sampleSelect={sampleSelect}
          initialStatuses={initialStatuses}
          state={geneCoverageState}
        />
      )}
      {section === METRIC_DETAILS_SECTION && <MetricDetailsPrototype sampleSelect={sampleSelect} />}
    </div>
  );
}

const meta = {
  title: 'Prototypes/QC Hi-fi',
  component: QcPrototype,
  parameters: { layout: 'fullscreen' },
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

export const GeneCoverage: Story = { args: { initialSection: GENE_COVERAGE_SECTION } };

export const GeneCoverageLoading: Story = {
  args: { initialSection: GENE_COVERAGE_SECTION, geneCoverageState: 'loading' },
};

export const GeneCoverageNoCoverage: Story = {
  args: { initialSection: GENE_COVERAGE_SECTION, geneCoverageState: 'no_coverage' },
};
