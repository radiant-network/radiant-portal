import type { ReactNode } from 'react';
import { CircleXIcon, DownloadIcon, InfoIcon, type LucideIcon, TriangleAlertIcon } from 'lucide-react';

import InformationField from '@/components/base/information/information-field';
import { Badge } from '@/components/base/shadcn/badge';
import { Button } from '@/components/base/shadcn/button';
import { Card, CardContent } from '@/components/base/shadcn/card';
import { Separator } from '@/components/base/shadcn/separator';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/base/shadcn/tooltip';
import { useI18n } from '@/components/hooks/i18n';
import { cn } from '@/components/lib/utils';

import type { MockSample } from './qc-gene-coverage-mock';
import { type CopyKey, useQcCopy } from './qc-hifi-copy';
import {
  METRIC_GROUPS,
  type MetricGroup,
  type MetricLimitRule,
  type MetricRow,
  type MetricValue,
  SEQUENCING_RUNS,
} from './qc-metric-details-mock';

type Verdict = 'pass' | 'warning' | 'fail';
type Flag = Exclude<Verdict, 'pass'>;

const SEVERITY: Record<Verdict, number> = { pass: 0, warning: 1, fail: 2 };

const BADGE_VARIANTS: Record<Verdict, 'green' | 'amber' | 'red'> = { pass: 'green', warning: 'amber', fail: 'red' };

const FLAG_ICONS: Record<Flag, LucideIcon> = { warning: TriangleAlertIcon, fail: CircleXIcon };

const ROW_TONES: Record<Flag, string> = { warning: 'bg-badge-amber', fail: 'bg-badge-red' };

const TEXT_TONES: Record<Flag, string> = {
  warning: 'text-badge-amber-foreground',
  fail: 'text-badge-red-foreground',
};

// The column count comes from the minimum: a 420px max track would be counted at 420 and leave a third column out.
const METRIC_GRID_CSS = `
.qc-metric-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 22.5rem), 1fr)); align-items: start; }
@supports (display: grid-lanes) { .qc-metric-grid { display: grid-lanes; } }
`;

function breaksRule(rule: MetricLimitRule, value: number) {
  return rule.operator === '<' ? value < rule.value : value > rule.value;
}

const PLOIDY_SEX: Record<string, string> = { XY: 'male', XX: 'female' };

const reportedSex = METRIC_GROUPS.flatMap(group => group.metrics).find(metric => metric.id === 'reported_sex');

function getSexVerdict(sampleId: string, ploidy: MetricValue): Verdict {
  const estimated = typeof ploidy === 'string' ? PLOIDY_SEX[ploidy] : undefined;
  if (!estimated) return 'warning';
  return estimated === reportedSex?.values[sampleId] ? 'pass' : 'fail';
}

const hasLimit = (metric: MetricRow) => !!metric.limit || !!metric.sexCheck;

// TODO: stand-in for the DRAGEN QC_report.json the pipeline writes per sample
function downloadDragenReport(sampleId: string) {
  const samplesQc = Object.fromEntries(
    METRIC_GROUPS.map(group => [
      group.id,
      Object.fromEntries(group.metrics.map(metric => [metric.id, metric.values[sampleId]])),
    ]),
  );
  const report = { SamplesQC: [{ sample: sampleId, ...samplesQc }], SequencingQC: SEQUENCING_RUNS[sampleId] };
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
  link.download = `${sampleId}.QC_report.json`;
  link.click();
  URL.revokeObjectURL(link.href);
}

function getMetricVerdict(metric: MetricRow, sampleId: string): Verdict {
  const value = metric.values[sampleId];
  if (metric.sexCheck) return getSexVerdict(sampleId, value);
  if (!metric.limit || typeof value !== 'number') return 'pass';
  return metric.limit.rules
    .filter(rule => breaksRule(rule, value))
    .reduce<Verdict>((worst, rule) => (SEVERITY[rule.verdict] > SEVERITY[worst] ? rule.verdict : worst), 'pass');
}

const worst = (verdicts: Verdict[]) =>
  verdicts.reduce<Verdict>((acc, verdict) => (SEVERITY[verdict] > SEVERITY[acc] ? verdict : acc), 'pass');

function useMetricFormat() {
  const { t } = useI18n();
  const { c, number } = useQcCopy();

  const label = (metric: MetricRow) => c(`metrics.label.${metric.id}` as CopyKey);

  const value = (metric: MetricRow, raw: MetricValue) => {
    if (Array.isArray(raw)) return `${number(raw[0])} / ${number(raw[1])}`;
    if (typeof raw === 'number') return number(raw, metric.unit);
    return metric.id === 'reported_sex' ? t(`common.sex.${raw}`, raw) : raw;
  };

  const rules = (metric: MetricRow) =>
    metric.sexCheck
      ? c('metrics.sex_rule')
      : metric.limit?.rules
          .map(rule => `${c(`status.${rule.verdict}`)} ${rule.operator} ${number(rule.value, metric.unit)}`)
          .join(' · ');

  return { label, value, rules };
}

function VerdictBadge({ verdict }: { verdict: Verdict }) {
  const { c } = useQcCopy();
  const Icon = verdict === 'pass' ? undefined : FLAG_ICONS[verdict];
  return (
    <Badge variant={BADGE_VARIANTS[verdict]}>
      {Icon && <Icon />}
      {c(`status.${verdict}`)}
    </Badge>
  );
}

function MetricLine({ metric, sampleId }: { metric: MetricRow; sampleId: string }) {
  const { c } = useQcCopy();
  const format = useMetricFormat();
  const verdict = getMetricVerdict(metric, sampleId);
  const ruleText = format.rules(metric);
  const text = format.value(metric, metric.values[sampleId]);

  if (verdict === 'pass') {
    return (
      <InformationField label={format.label(metric)} valueAlign="right" divider>
        {text}
      </InformationField>
    );
  }

  const Icon = FLAG_ICONS[verdict];
  return (
    <div
      className={cn(
        '-mx-2 flex items-start justify-between gap-3 px-2 py-1.5 text-sm',
        ROW_TONES[verdict],
        TEXT_TONES[verdict],
      )}
    >
      <span className="flex flex-col">
        <span className="font-medium">{format.label(metric)}</span>
        <span className="text-xs">{ruleText}</span>
      </span>
      <span className="inline-flex shrink-0 items-center gap-1 font-semibold">
        <Icon className="size-4" aria-hidden />
        <span className="sr-only">{c(`status.${verdict}`)}</span>
        {text}
      </span>
    </div>
  );
}

function MetricSection({ group, sampleId }: { group: MetricGroup; sampleId: string }) {
  const { c } = useQcCopy();
  const titleId = `qc-metrics-${group.id}`;
  const metrics = [...group.metrics].sort(
    (a, b) => SEVERITY[getMetricVerdict(b, sampleId)] - SEVERITY[getMetricVerdict(a, sampleId)],
  );

  return (
    <section className="flex w-full max-w-105 flex-col gap-2" aria-labelledby={titleId}>
      <div className="flex items-baseline justify-between gap-2 pb-1">
        <h3 id={titleId} className="text-base font-semibold">
          {c(`metrics.group.${group.id}` as CopyKey)}
        </h3>
        <span className="text-xs text-muted-foreground">{group.source}</span>
      </div>
      {metrics.map(metric => (
        <MetricLine key={metric.id} metric={metric} sampleId={sampleId} />
      ))}
    </section>
  );
}

function RunFooter({ sampleId }: { sampleId: string }) {
  const { t } = useI18n();
  const { c } = useQcCopy();
  const run = SEQUENCING_RUNS[sampleId];
  if (!run) return null;

  const items = [
    { label: t('case_entity.details.run_name'), value: run.runName },
    { label: t('case_entity.details.run_date'), value: run.runDate },
    { label: t('case_entity.details.sequencer'), value: run.sequencer },
    { label: t('case_entity.details.capture_kit'), value: run.captureKit },
  ];

  return (
    <dl
      aria-label={c('metrics.run_label')}
      className="flex flex-wrap gap-x-6 gap-y-1 border-t pt-4 text-xs text-muted-foreground"
    >
      {items.map(item => (
        <div key={item.label} className="flex gap-1.5">
          <dt>{item.label}</dt>
          <dd className="text-foreground">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

type MetricsViewProps = { sample: MockSample; sampleSelect: ReactNode };

function MetricsView({ sample, sampleSelect }: MetricsViewProps) {
  const { c } = useQcCopy();
  const format = useMetricFormat();

  const limited = METRIC_GROUPS.flatMap(group => group.metrics).filter(hasLimit);
  const flagged = limited.filter(metric => getMetricVerdict(metric, sample.id) !== 'pass');
  const verdict = worst(flagged.map(metric => getMetricVerdict(metric, sample.id)));

  const limitLines = limited.map(metric =>
    c('metrics.limit_line', { label: format.label(metric), rules: format.rules(metric) ?? '' }),
  );

  return (
    <Card>
      <CardContent className="flex flex-col gap-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            {sampleSelect}
            <Separator className="h-7" orientation="vertical" />
            <VerdictBadge verdict={verdict} />
            <span className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
              {c('metrics.within_limits', { met: limited.length - flagged.length, total: limited.length })}
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={[c('metrics.limits_title'), ...limitLines].join('. ')}
                    className="text-muted-foreground"
                  >
                    <InfoIcon className="size-3.5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent className="max-w-sm">
                  <span className="flex flex-col gap-0.5">
                    <span className="font-semibold">{c('metrics.limits_title')}</span>
                    {limitLines.map(line => (
                      <span key={line}>{line}</span>
                    ))}
                  </span>
                </TooltipContent>
              </Tooltip>
            </span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="shrink-0"
            aria-label={c('metrics.download_report_a11y')}
            onClick={() => downloadDragenReport(sample.id)}
          >
            <DownloadIcon />
            {c('metrics.download_report')}
          </Button>
        </div>
        <style>{METRIC_GRID_CSS}</style>
        <div className="qc-metric-grid gap-16">
          {METRIC_GROUPS.map(group => (
            <MetricSection key={group.id} group={group} sampleId={sample.id} />
          ))}
        </div>
        <RunFooter sampleId={sample.id} />
      </CardContent>
    </Card>
  );
}

export default MetricsView;
