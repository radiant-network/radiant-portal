import type { ReactNode } from 'react';
import { DownloadIcon, InfoIcon } from 'lucide-react';

import InformationField from '@/components/base/information/information-field';
import { Button } from '@/components/base/shadcn/button';
import { Card, CardContent } from '@/components/base/shadcn/card';
import { Separator } from '@/components/base/shadcn/separator';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/base/shadcn/tooltip';
import { useI18n } from '@/components/hooks/i18n';
import { cn } from '@/components/lib/utils';

import type { MockSample } from './qc-gene-coverage-mock';
import { type CopyKey, useQcCopy } from './qc-hifi-copy';
import {
  FLAG_ICONS,
  getMetricVerdict,
  LIMITED_METRICS,
  ROW_TONES,
  type SampleValues,
  SEVERITY,
  TEXT_TONES,
  useMetricFormat,
  VerdictBadge,
  worst,
} from './qc-hifi-metric-rules';
import { METRIC_GROUPS, type MetricGroup, type MetricRow, SEQUENCING_RUNS } from './qc-metric-details-mock';

// The column count comes from the minimum: a 420px max track would be counted at 420 and leave a third column out.
const METRIC_GRID_CSS = `
.qc-metric-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 22.5rem), 1fr)); align-items: start; }
@supports (display: grid-lanes) { .qc-metric-grid { display: grid-lanes; } }
`;

// TODO: stand-in for the DRAGEN QC_report.json the pipeline writes per sample
function downloadDragenReport(sampleId: string, values: SampleValues) {
  const samplesQc = Object.fromEntries(
    METRIC_GROUPS.map(group => [
      group.id,
      Object.fromEntries(group.metrics.map(metric => [metric.id, values(metric.id)])),
    ]),
  );
  const report = { SamplesQC: [{ sample: sampleId, ...samplesQc }], SequencingQC: SEQUENCING_RUNS[sampleId] };
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
  link.download = `${sampleId}.QC_report.json`;
  link.click();
  URL.revokeObjectURL(link.href);
}

function MetricLine({ metric, values }: { metric: MetricRow; values: SampleValues }) {
  const { c } = useQcCopy();
  const format = useMetricFormat();
  const verdict = getMetricVerdict(metric, values);
  const ruleText = format.rules(metric);
  const text = format.value(metric, values(metric.id));

  if (!verdict || verdict === 'pass') {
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

function MetricSection({ group, values }: { group: MetricGroup; values: SampleValues }) {
  const { c } = useQcCopy();
  const titleId = `qc-metrics-${group.id}`;
  const severity = (metric: MetricRow) => SEVERITY[getMetricVerdict(metric, values) ?? 'pass'];
  const metrics = [...group.metrics].sort((a, b) => severity(b) - severity(a));

  return (
    <section className="flex w-full max-w-105 flex-col gap-2" aria-labelledby={titleId}>
      <div className="flex items-baseline justify-between gap-2 pb-1">
        <h3 id={titleId} className="text-base font-semibold">
          {c(`metrics.group.${group.id}` as CopyKey)}
        </h3>
        <span className="text-xs text-muted-foreground">
          {[group.source, group.sourceDetail && c(group.sourceDetail)].filter(Boolean).join(' · ')}
        </span>
      </div>
      {metrics.map(metric => (
        <MetricLine key={metric.id} metric={metric} values={values} />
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

type MetricsViewProps = { sample: MockSample; values: SampleValues; sampleSelect: ReactNode };

function MetricsView({ sample, values, sampleSelect }: MetricsViewProps) {
  const { c, ratio } = useQcCopy();
  const format = useMetricFormat();

  // A check that can't run counts in neither number
  const verdicts = LIMITED_METRICS.map(metric => getMetricVerdict(metric, values)).filter(verdict => !!verdict);
  const outside = verdicts.filter(verdict => verdict !== 'pass').length;
  const limitLines = format.limitLines(values);

  return (
    <Card>
      <CardContent className="flex flex-col gap-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            {sampleSelect}
            <Separator className="h-7" orientation="vertical" />
            <VerdictBadge verdict={worst(verdicts)} />
            <span className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
              {outside
                ? ratio('metrics.outside_limits', outside, verdicts.length)
                : c('metrics.within_limits', { count: verdicts.length })}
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
            variant="outline"
            size="sm"
            className="shrink-0"
            aria-label={c('metrics.download_report_a11y')}
            onClick={() => downloadDragenReport(sample.id, values)}
          >
            <DownloadIcon />
            {c('metrics.download_report')}
          </Button>
        </div>
        <style>{METRIC_GRID_CSS}</style>
        <div className="qc-metric-grid gap-16">
          {METRIC_GROUPS.map(group => (
            <MetricSection key={group.id} group={group} values={values} />
          ))}
        </div>
        <RunFooter sampleId={sample.id} />
      </CardContent>
    </Card>
  );
}

export default MetricsView;
