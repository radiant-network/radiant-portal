import type { ReactNode } from 'react';
import { CircleAlertIcon, type LucideIcon, TriangleAlertIcon } from 'lucide-react';

import { Badge } from '@/components/base/shadcn/badge';
import { useI18n } from '@/components/hooks/i18n';

import { type CopyKey, useQcCopy } from './qc-hifi-copy';
import { METRIC_GROUPS, type MetricLimitRule, type MetricRow, type MetricValue } from './qc-metric-details-mock';
import { getValueOverride, MEMBER_IDS, type MemberKey, type OverviewScenario, SISTER_VALUES } from './qc-overview-mock';

// Shared by Metrics and Overview, so the two views can't disagree on a verdict.

export type Verdict = 'pass' | 'warning' | 'fail';
export type Flag = Exclude<Verdict, 'pass'>;

export const SEVERITY: Record<Verdict, number> = { pass: 0, warning: 1, fail: 2 };

const BADGE_VARIANTS: Record<Verdict, 'green' | 'amber' | 'red'> = { pass: 'green', warning: 'amber', fail: 'red' };

export const FLAG_ICONS: Record<Flag, LucideIcon> = { warning: TriangleAlertIcon, fail: CircleAlertIcon };

export const ROW_TONES: Record<Flag, string> = { warning: 'bg-badge-amber', fail: 'bg-badge-red' };

export const TEXT_TONES: Record<Flag, string> = {
  warning: 'text-badge-amber-foreground',
  fail: 'text-badge-red-foreground',
};

export const ALL_METRICS = METRIC_GROUPS.flatMap(group => group.metrics);

export function findMetric(id: string) {
  const metric = ALL_METRICS.find(candidate => candidate.id === id);
  if (!metric) throw new Error(`Unknown metric ${id}`);
  return metric;
}

export function breaksRule(rule: MetricLimitRule, value: number) {
  return rule.operator === '<' ? value < rule.value : value > rule.value;
}

const PLOIDY_SEX: Record<string, string> = { XY: 'male', XX: 'female' };

/** One sample's value per metric, with the story scenario applied, so all the views show the same values. */
export type SampleValues = (metricId: string) => MetricValue;

export function getSampleValues(scenario: OverviewScenario, key: MemberKey): SampleValues {
  return metricId =>
    getValueOverride(scenario, key, metricId) ??
    (key === 'sister' ? SISTER_VALUES[metricId] : findMetric(metricId).values[MEMBER_IDS[key]]);
}

/** Undefined when there is nothing to compare: the reported sex is unknown (e.g. an undetermined fetal sex). */
export function getSexCheck(ploidy: MetricValue, reportedSex: MetricValue): Verdict | undefined {
  if (reportedSex !== 'male' && reportedSex !== 'female') return undefined;
  const estimated = typeof ploidy === 'string' ? PLOIDY_SEX[ploidy] : undefined;
  if (!estimated) return 'warning';
  return estimated === reportedSex ? 'pass' : 'fail';
}

export const hasLimit = (metric: MetricRow) => !!metric.limit || !!metric.sexCheck;

export const LIMITED_METRICS = ALL_METRICS.filter(hasLimit);

export const worst = (verdicts: Verdict[]) =>
  verdicts.reduce<Verdict>((acc, verdict) => (SEVERITY[verdict] > SEVERITY[acc] ? verdict : acc), 'pass');

export function getRuleVerdict(rules: MetricLimitRule[], value: number): Verdict {
  return worst(rules.filter(rule => breaksRule(rule, value)).map(rule => rule.verdict));
}

/** Undefined when the metric has no limit, or when its check can't run (see getSexCheck). */
export function getMetricVerdict(metric: MetricRow, values: SampleValues): Verdict | undefined {
  const value = values(metric.id);
  if (metric.sexCheck) return getSexCheck(value, values('reported_sex'));
  if (!metric.limit || typeof value !== 'number') return undefined;
  return getRuleVerdict(metric.limit.rules, value);
}

export function useMetricFormat() {
  const { t } = useI18n();
  const { c, number } = useQcCopy();

  const label = (metric: MetricRow) => c(`metrics.label.${metric.id}` as CopyKey);

  const value = (metric: MetricRow, raw: MetricValue) => {
    if (Array.isArray(raw)) return `${number(raw[0])} / ${number(raw[1])}`;
    if (typeof raw === 'number') return number(raw, metric.unit);
    if (raw === 'unknown') return c('overview.undetermined');
    return metric.id === 'reported_sex' ? t(`common.sex.${raw}`, raw) : raw;
  };

  const rules = (metric: MetricRow) =>
    metric.sexCheck
      ? c('metrics.sex_rule')
      : metric.limit?.rules
          .map(rule => `${c(`status.${rule.verdict}`)} ${rule.operator} ${number(rule.value, metric.unit)}`)
          .join(' · ');

  const limitLines = (values: SampleValues) =>
    LIMITED_METRICS.map(metric =>
      c('metrics.limit_line', {
        label: label(metric),
        rules: getMetricVerdict(metric, values) ? (rules(metric) ?? '') : c('metrics.not_checked'),
      }),
    );

  return { label, value, rules, limitLines };
}

/** The word says the status, so no icon: icons are for flagged values only (see FLAG_ICONS). */
export function VerdictBadge({ verdict, children }: { verdict: Verdict; children?: ReactNode }) {
  const { c } = useQcCopy();
  return <Badge variant={BADGE_VARIANTS[verdict]}>{children ?? c(`status.${verdict}`)}</Badge>;
}
