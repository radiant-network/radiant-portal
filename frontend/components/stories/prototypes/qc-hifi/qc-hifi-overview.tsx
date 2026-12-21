import { type ReactNode, useMemo, useState } from 'react';
import { ArrowUpRightIcon, CircleAlertIcon, InfoIcon } from 'lucide-react';

import DistributionBar from '@/components/base/distribution-bar/distribution-bar';
import DistributionFilter from '@/components/base/distribution-bar/distribution-filter';
import PedigreeDiagram, { type PedigreeMember } from '@/components/base/pedigree/pedigree-diagram';
import {
  Alert,
  AlertActions,
  AlertContent,
  AlertDescription,
  AlertIcon,
  AlertTitle,
} from '@/components/base/shadcn/alert';
import { Badge } from '@/components/base/shadcn/badge';
import { Button } from '@/components/base/shadcn/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/base/shadcn/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/base/shadcn/table';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/base/shadcn/tooltip';
import ThresholdBar, { type ThresholdBarZone } from '@/components/base/threshold-bar/threshold-bar';
import { useI18n } from '@/components/hooks/i18n';
import { cn } from '@/components/lib/utils';

import { SAMPLES } from './qc-gene-coverage-mock';
import { DEFAULT_CUTOFF, DEFAULT_DEPTH } from './qc-gene-coverage-rules';
import { type CopyKey, useQcCopy } from './qc-hifi-copy';
import { getDistributionItems } from './qc-hifi-gene-coverage';
import {
  findMetric,
  FLAG_ICONS,
  getRuleVerdict,
  getSampleValues,
  getSexCheck,
  TEXT_TONES,
  useMetricFormat,
  type Verdict,
  VerdictBadge,
  worst,
} from './qc-hifi-metric-rules';
import type { MetricValue } from './qc-metric-details-mock';
import {
  CONTAMINATION_SCALE,
  CONTAMINATION_ZONES,
  FAMILY_MEMBERS,
  getKinshipPairs,
  getKinshipStatus,
  KINSHIP_SCALE,
  KINSHIP_ZONES,
  type KinshipPair,
  type KinshipStatus,
  MEMBER_IDS,
  type MemberKey,
  type OverviewScenario,
  QUALITY_METRICS,
  RELATED_MIN,
  UNRELATED_MAX,
} from './qc-overview-mock';

// ---------- Model: one place that turns a scenario into verdicts, read by the cards and the alert ----------

// clin's indicators, split as in the low-fi: sex and contamination go to Identity, the rest to Sequencing quality.
const QUALITY_INDICATORS: { id: string; bar: string }[] = [
  { id: 'mean_coverage', bar: 'mean-coverage' },
  { id: 'region_15x', bar: 'region-15x' },
  { id: 'uniformity_04', bar: 'uniformity' },
  { id: 'cnv_passing', bar: 'cnv-passing' },
];

const PROBAND_ID = MEMBER_IDS.proband;

type Member = {
  key: MemberKey;
  id: string;
  value: (metricId: string) => MetricValue;
  /** Undefined when the reported sex is undetermined: nothing to compare */
  sex: Verdict | undefined;
  contamination: Verdict;
  identity: Verdict;
  quality: Verdict;
};

type Pair = KinshipPair & { status: KinshipStatus };

const KINSHIP_ORDER: Record<KinshipStatus, number> = { fail: 0, pass: 1 };

const ruleVerdict = (metricId: string, value: MetricValue) => {
  const rules = findMetric(metricId).limit?.rules ?? [];
  return typeof value === 'number' ? getRuleVerdict(rules, value) : 'pass';
};

/**
 * The sample behind the failed pairs: the only member they all share. When one pair fails, both members
 * are shared, so a member with another related pair that passes is cleared (an unrelated pair proves nothing).
 */
function getMismatchedMember(pairs: Pair[], failedPairs: Pair[]): MemberKey | undefined {
  if (!failedPairs.length) return undefined;
  const shared = failedPairs[0].members.filter(key => failedPairs.every(pair => pair.members.includes(key)));
  if (shared.length === 1) return shared[0];
  const cleared = pairs
    .filter(pair => pair.status === 'pass' && pair.expected !== 'unrelated')
    .flatMap(pair => pair.members);
  const suspects = shared.filter(key => !cleared.includes(key));
  return suspects.length === 1 ? suspects[0] : undefined;
}

export function getOverviewModel(scenario: OverviewScenario) {
  const members: Member[] = FAMILY_MEMBERS[scenario.family].map(key => {
    const id = MEMBER_IDS[key];
    const value = getSampleValues(scenario, key);
    const sex = getSexCheck(value('ploidy'), value('reported_sex'));
    const contamination = ruleVerdict('contamination', value('contamination'));
    const quality = worst(QUALITY_INDICATORS.map(indicator => ruleVerdict(indicator.id, value(indicator.id))));
    return { key, id, value, sex, contamination, identity: worst([sex ?? 'pass', contamination]), quality };
  });

  const pairs: Pair[] = getKinshipPairs(scenario)
    .map(pair => ({ ...pair, status: getKinshipStatus(pair.expected, pair.relatedness) }))
    .sort((a, b) => KINSHIP_ORDER[a.status] - KINSHIP_ORDER[b.status]);

  const failedPairs = pairs.filter(pair => pair.status === 'fail');
  const mismatched = getMismatchedMember(pairs, failedPairs);
  const culprits = members
    .filter(member => member.identity === 'fail' || member.key === mismatched)
    .map(member => member.key);
  // No single sample explains these, so the alert names the pairs instead
  const unclearPairs = mismatched ? [] : failedPairs;

  const identity = worst([...members.map(member => member.identity), failedPairs.length ? 'fail' : 'pass']);
  const sexUnchecked = members.some(member => member.sex === undefined);

  return { scenario, members, pairs, failedPairs, culprits, unclearPairs, identity, sexUnchecked };
}

type OverviewModel = ReturnType<typeof getOverviewModel>;

export function useNames(scenario: OverviewScenario) {
  const { t } = useI18n();
  const relation = (key: MemberKey) => t(`common.relationships.${key}`);
  const role = (key: MemberKey) =>
    key === 'proband' && scenario.fetal ? `${relation(key)} · ${t('common.relationships.fetus')}` : relation(key);
  const full = (key: MemberKey) => `${role(key)} (${MEMBER_IDS[key]})`;
  const pair = ({ members }: KinshipPair) => members.map(relation).join(' – ');
  return { relation, role, full, pair };
}

// ---------- Shared pieces ----------

const TONE_BADGES: Record<Exclude<Verdict, 'pass'>, 'amber' | 'red'> = { warning: 'amber', fail: 'red' };

/** Plain value in the surrounding type, or a badge when flagged. Both are 20px high so values line up across a row. */
function ValueChip({ tone, children }: { tone: Verdict; children: string }) {
  const { c } = useQcCopy();
  if (tone === 'pass') return <span className="inline-flex h-5 items-center">{children}</span>;
  const Icon = FLAG_ICONS[tone];
  return (
    <Badge variant={TONE_BADGES[tone]}>
      <Icon aria-hidden />
      <span className="sr-only">{c(`status.${tone}`)}</span>
      {children}
    </Badge>
  );
}

type BarProps = {
  label: string;
  value: number;
  text: string;
  tone: Verdict;
  zones: ThresholdBarZone[];
  min: number;
  max: number;
  ticks?: number[];
  formatTick?: (value: number) => string;
  className?: string;
};

function ValueBar({ label, value, text, tone, zones, min, max, ticks, formatTick, className }: BarProps) {
  const { c } = useQcCopy();
  // The badge above the marker is hidden from screen readers, so the status goes in the label
  return (
    <ThresholdBar
      label={`${label} · ${c(`status.${tone}`)}`}
      value={value}
      zones={zones}
      min={min}
      max={max}
      showValue
      renderValue={() => <ValueChip tone={tone}>{text}</ValueChip>}
      showScale={!!ticks}
      ticks={ticks}
      formatValue={formatTick}
      className={cn('px-4', className)}
    />
  );
}

// Table cells clip their content, which would cut a badge near the end of its bar
const BAR_CELL = 'py-2 [&>div]:overflow-visible';

function InfoTip({ title, lines }: { title: string; lines: string[] }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" aria-label={[title, ...lines].join('. ')} className="text-muted-foreground">
          <InfoIcon className="size-3.5" />
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-sm">
        <span className="flex flex-col gap-0.5">
          <span className="font-semibold">{title}</span>
          {lines.map(line => (
            <span key={line}>{line}</span>
          ))}
        </span>
      </TooltipContent>
    </Tooltip>
  );
}

type VerdictHeaderProps = { title: string; verdict: Verdict; children: ReactNode; action?: ReactNode };

/** The verdict sits right after the title, so it stays in view on wide screens. */
function TitleWithVerdict({ title, verdict }: { title: string; verdict?: Verdict }) {
  return (
    <CardTitle className="flex items-center gap-2">
      {title}
      {verdict && <VerdictBadge verdict={verdict} />}
    </CardTitle>
  );
}

/**
 * Card header on one line, as in Metrics: title, verdict, then what it means.
 * CardHeader keeps a gap for a second row, which would show as extra space here.
 */
function VerdictHeader({ title, verdict, children, action }: VerdictHeaderProps) {
  return (
    <CardHeader style={{ rowGap: 0 }}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1" style={action ? { minHeight: '2rem' } : undefined}>
        <TitleWithVerdict title={title} verdict={verdict} />
        <CardDescription className="flex flex-wrap items-center gap-x-2">{children}</CardDescription>
      </div>
      {action && <CardAction>{action}</CardAction>}
    </CardHeader>
  );
}

function SectionTitle({ children }: { children: ReactNode }) {
  return <h3 className="flex items-center gap-1.5 text-sm font-semibold">{children}</h3>;
}

// ---------- Identity alert (all three views) ----------

export const IDENTITY_CARD_ID = 'qc-identity';

type AlertIssue = { subject: string; cause: string };

/** One issue per sample to blame, then one per failed pair that no single sample explains. */
function useAlertIssues(model: OverviewModel): AlertIssue[] {
  const { t } = useI18n();
  const { c, number, relatedness } = useQcCopy();
  const names = useNames(model.scenario);

  const kinshipCauses = (key: MemberKey) => {
    if (model.unclearPairs.length) return [];
    const others = (pairs: Pair[]) =>
      pairs
        .map(
          pair =>
            `${names.relation(pair.members.find(other => other !== key) ?? key)} (${relatedness(pair.relatedness)})`,
        )
        .join(', ');
    const failed = model.failedPairs.filter(pair => pair.members.includes(key));
    const low = failed.filter(pair => pair.expected !== 'unrelated');
    const high = failed.filter(pair => pair.expected === 'unrelated');
    return [
      low.length > 0 && c('overview.alert_kinship', { limit: relatedness(RELATED_MIN), pairs: others(low) }),
      high.length > 0 && c('overview.alert_kinship_high', { limit: relatedness(UNRELATED_MAX), pairs: others(high) }),
    ];
  };

  const sexCause = (member: Member) => {
    const reported = String(member.value('reported_sex'));
    return c('overview.alert_sex', {
      reported: t(`common.sex.${reported}`, reported).toLowerCase(),
      ploidy: String(member.value('ploidy')),
    });
  };

  const sampleIssues = model.members
    .filter(member => model.culprits.includes(member.key))
    .map(member => ({
      subject: names.full(member.key),
      cause: [
        ...kinshipCauses(member.key),
        member.sex === 'fail' && sexCause(member),
        member.contamination === 'fail' &&
          c('overview.alert_contamination', { value: number(Number(member.value('contamination')), '%') }),
        member.contamination === 'fail' &&
          model.scenario.fetal &&
          member.key === 'proband' &&
          c('overview.alert_fetal'),
      ]
        .filter(Boolean)
        .join(' '),
    }));

  const pairIssues = model.unclearPairs.map(pair => {
    const high = pair.expected === 'unrelated';
    return {
      subject: names.pair(pair),
      cause: c(high ? 'overview.alert_pair_high' : 'overview.alert_pair', {
        value: relatedness(pair.relatedness),
        limit: relatedness(high ? UNRELATED_MAX : RELATED_MIN),
      }),
    };
  });

  return [...sampleIssues, ...pairIssues];
}

type IdentityAlertProps = { scenario: OverviewScenario; onOverview: boolean; onSeeChecks: () => void };

export function IdentityAlert({ scenario, onOverview, onSeeChecks }: IdentityAlertProps) {
  const { c } = useQcCopy();
  const model = useMemo(() => getOverviewModel(scenario), [scenario]);
  const issues = useAlertIssues(model);
  if (model.identity !== 'fail') return null;

  return (
    <Alert variant="error" bordered>
      <AlertIcon>
        <CircleAlertIcon />
      </AlertIcon>
      <AlertContent>
        <AlertTitle>{c('overview.alert_title', { sample: issues.map(issue => issue.subject).join(', ') })}</AlertTitle>
        <AlertDescription>
          {issues.map(issue => (
            <p key={issue.subject}>{issues.length > 1 ? `${issue.subject} · ${issue.cause}` : issue.cause}</p>
          ))}
        </AlertDescription>
        {/* On the Overview the checks are right below, so no button */}
        {!onOverview && (
          <AlertActions>
            {/* Explicit variant: the alert colours its button from data-variant */}
            <Button variant="default" size="sm" onClick={onSeeChecks}>
              {c('overview.alert_action')}
            </Button>
          </AlertActions>
        )}
      </AlertContent>
    </Alert>
  );
}

// ---------- Identity card ----------

function FamilyPedigree({ model }: { model: OverviewModel }) {
  const { c } = useQcCopy();
  const names = useNames(model.scenario);
  const { family, fetal } = model.scenario;

  const isSuspect = (key: MemberKey) =>
    model.culprits.includes(key) || model.unclearPairs.some(pair => pair.members.includes(key));

  const toMember = (key: MemberKey): PedigreeMember => {
    const member = model.members.find(candidate => candidate.key === key);
    const reported = member?.value('reported_sex');
    const sex = reported === 'male' || reported === 'female' ? reported : 'unknown';
    return {
      key,
      label: names.relation(key),
      sublabel: member ? member.id : c('overview.not_sequenced'),
      sex: key === 'father' ? 'male' : sex,
      isProband: key === 'proband',
      isAffected: key === 'proband',
      isSequenced: !!member,
      status: isSuspect(key) ? 'error' : undefined,
      pregnancy: key === 'proband' && fetal ? { outcome: 'ongoing' } : undefined,
    };
  };

  const offspring: MemberKey[] = family === 'trio' ? ['proband'] : ['proband', 'sister'];
  return (
    <PedigreeDiagram
      father={toMember('father')}
      mother={toMember('mother')}
      offspring={offspring.map(toMember)}
      className="flex justify-center"
    />
  );
}

/** The pairs behind the tree: who, what they should be, and the bar. The limits are in the section's tooltip. */
function RelatednessList({ model }: { model: OverviewModel }) {
  const { c, relatedness } = useQcCopy();
  const names = useNames(model.scenario);

  return (
    <ul className="flex max-w-104 flex-col divide-y">
      {model.pairs.map((pair, index) => {
        const label = names.pair(pair);
        const expected = c(`overview.expected.${pair.expected}`);
        return (
          <li key={pair.members.join('-')} className="flex items-start gap-4 py-3 first:pt-0 last:pb-0">
            <span className="flex w-36 shrink-0 flex-col pt-1">
              <span className="whitespace-nowrap text-sm font-medium">{label}</span>
              <span className="text-xs text-muted-foreground">{expected}</span>
            </span>
            <ValueBar
              label={`${c('overview.relatedness')} ${label}`}
              value={pair.relatedness}
              text={relatedness(pair.relatedness)}
              tone={pair.status}
              zones={KINSHIP_ZONES[pair.expected]}
              min={KINSHIP_SCALE.min}
              max={KINSHIP_SCALE.max}
              // The scale reads as an axis under the last row only
              ticks={index === model.pairs.length - 1 ? KINSHIP_SCALE.ticks : undefined}
              formatTick={relatedness}
              className="max-w-64 flex-1"
            />
          </li>
        );
      })}
    </ul>
  );
}

/** One section: the tree draws the family, the list gives the numbers behind it. */
function RelatednessSection({ model }: { model: OverviewModel }) {
  const { c, relatedness } = useQcCopy();
  const lines = [
    c('overview.limits_related', { limit: relatedness(RELATED_MIN) }),
    c('overview.limits_unrelated', { limit: relatedness(UNRELATED_MAX) }),
  ];
  return (
    <section className="flex flex-col gap-2">
      <SectionTitle>
        {c('overview.relatedness')}
        <InfoTip title={c('overview.limits_title')} lines={lines} />
      </SectionTitle>
      <div className="grid items-center gap-6 rounded-md border p-6 lg:grid-cols-[minmax(20rem,1fr)_minmax(0,1fr)]">
        <FamilyPedigree model={model} />
        <RelatednessList model={model} />
      </div>
    </section>
  );
}

function SexContaminationTable({ model }: { model: OverviewModel }) {
  const { t } = useI18n();
  const { c, number } = useQcCopy();
  const names = useNames(model.scenario);

  return (
    <div className="flex flex-col gap-2">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{c('sample.label')}</TableHead>
            <TableHead>{c('overview.reported_sex')}</TableHead>
            <TableHead>{c('overview.measured_sex')}</TableHead>
            <TableHead className="w-80 @min-[88rem]:w-60">{c('overview.contamination')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {model.members.map((member, index) => {
            const reported = String(member.value('reported_sex'));
            const contamination = Number(member.value('contamination'));
            return (
              <TableRow key={member.key}>
                <TableCell className="font-medium">{names.full(member.key)}</TableCell>
                <TableCell className={cn(member.sex === undefined && 'text-muted-foreground')}>
                  {member.sex === undefined ? c('overview.undetermined') : t(`common.sex.${reported}`, reported)}
                </TableCell>
                <TableCell>
                  <ValueChip tone={member.sex ?? 'pass'}>{String(member.value('ploidy'))}</ValueChip>
                </TableCell>
                <TableCell className={BAR_CELL}>
                  <ValueBar
                    label={`${c('overview.contamination')} ${names.full(member.key)}`}
                    value={contamination}
                    text={number(contamination, '%')}
                    tone={member.contamination}
                    zones={CONTAMINATION_ZONES}
                    min={CONTAMINATION_SCALE.min}
                    max={CONTAMINATION_SCALE.max}
                    ticks={index === model.members.length - 1 ? CONTAMINATION_SCALE.ticks : undefined}
                    formatTick={value => number(value, '%')}
                    // Room on the right for a badge near the end of the scale
                    className="max-w-68 pr-8"
                  />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {model.sexUnchecked && <p className="text-xs text-muted-foreground">{c('overview.no_sex_check')}</p>}
    </div>
  );
}

/**
 * Not passed: the card is open, so a count is enough. Passed: the card is closed, so the line names the checks.
 */
function useIdentitySummary(model: OverviewModel) {
  const { c, ratio } = useQcCopy();
  const checks = [
    ...model.pairs.map(pair => pair.status),
    ...model.members.flatMap(member => [member.sex, member.contamination]),
  ].filter(verdict => !!verdict);
  const solo = model.scenario.family === 'solo';
  const passKey: CopyKey = model.sexUnchecked
    ? `overview.identity_pass${solo ? '_solo' : ''}_no_sex`
    : `overview.identity_pass${solo ? '_solo' : ''}`;
  const notPassed = checks.filter(verdict => verdict !== 'pass').length;
  return [
    notPassed ? ratio('overview.checks_not_passed', notPassed, checks.length) : c(passKey),
    model.sexUnchecked && c('overview.fetal_sex_not_checked_short'),
  ]
    .filter(Boolean)
    .join(' · ');
}

function IdentityCard({ model }: { model: OverviewModel }) {
  const { c } = useQcCopy();
  // One toggle for all the checks: open when something is wrong, one line when all is well
  const [open, setOpen] = useState(model.identity !== 'pass');
  const summary = useIdentitySummary(model);
  const solo = model.scenario.family === 'solo';

  return (
    <Card id={IDENTITY_CARD_ID} tabIndex={-1} className="outline-none">
      <VerdictHeader title={c('overview.identity_title')} verdict={model.identity}>
        {summary}
        <Button variant="link" size="sm" className="h-auto p-0" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? c('overview.hide_checks') : c('overview.show_checks')}
        </Button>
      </VerdictHeader>
      {open && (
        <CardContent className="@container">
          {/* Side by side once each half fits its content, about a 1500px wide window */}
          <div className={cn('grid items-start gap-6', !solo && '@min-[88rem]:grid-cols-2')}>
            {!solo && <RelatednessSection model={model} />}
            <section className="flex min-w-0 flex-col gap-2">
              <SectionTitle>{c('overview.sex_contamination')}</SectionTitle>
              <SexContaminationTable model={model} />
            </section>
          </div>
        </CardContent>
      )}
    </Card>
  );
}

// ---------- Sequencing quality card ----------

// TODO: stand-in for the MultiQC HTML report the pipeline writes per family
function openMultiQcReport() {
  const html = '<!DOCTYPE html><title>MultiQC</title><p style="font:14px sans-serif">MultiQC report (stand-in)</p>';
  window.open(URL.createObjectURL(new Blob([html], { type: 'text/html' })), '_blank', 'noopener');
}

const HAS_METRICS = new Set(SAMPLES.map(sample => sample.id));

type QualitySampleProps = { name: string; verdict: Verdict; onOpen?: () => void };

/** Sample name, a link to its metrics. Flagged: the link takes the status colour, with the status icon on its right. */
function QualitySample({ name, verdict, onOpen }: QualitySampleProps) {
  const { c } = useQcCopy();
  const flagged = verdict !== 'pass';
  const Icon = flagged ? FLAG_ICONS[verdict] : undefined;
  const status = flagged ? c(`status.${verdict}`) : undefined;
  const tone = flagged ? TEXT_TONES[verdict] : undefined;

  if (!onOpen) {
    return (
      <span className={cn('inline-flex items-center gap-1 font-medium', tone)}>
        {name}
        {Icon && <Icon className="size-4" aria-hidden />}
        {status && <span className="sr-only">{status}</span>}
      </span>
    );
  }
  return (
    <Button
      variant="link"
      size="sm"
      className={cn('h-auto p-0', tone)}
      aria-label={[c('overview.open_metrics', { sample: name }), status].filter(Boolean).join(' · ')}
      onClick={onOpen}
    >
      {name}
      {Icon && <Icon aria-hidden />}
    </Button>
  );
}

type QualityCardProps = { model: OverviewModel; onOpenMetrics: (sampleId: string) => void };

function QualityCard({ model, onOpenMetrics }: QualityCardProps) {
  const { c, ratio } = useQcCopy();
  const format = useMetricFormat();
  const names = useNames(model.scenario);
  const outside = model.members.filter(member => member.quality !== 'pass').length;
  const limitLines = QUALITY_INDICATORS.map(({ id }) => {
    const metric = findMetric(id);
    return c('metrics.limit_line', { label: format.label(metric), rules: format.rules(metric) ?? '' });
  });

  return (
    <Card>
      <VerdictHeader
        title={c('overview.quality_title')}
        verdict={worst(model.members.map(member => member.quality))}
        action={
          <Button variant="outline" size="sm" aria-label={c('overview.multiqc_a11y')} onClick={openMultiQcReport}>
            {c('overview.multiqc')}
            {/* Same icon and place as AnchorLink's external links */}
            <ArrowUpRightIcon />
          </Button>
        }
      >
        {outside ? ratio('overview.samples_outside_limits', outside, model.members.length) : c('overview.quality_pass')}
        <InfoTip title={c('metrics.limits_title')} lines={limitLines} />
      </VerdictHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-80">{c('sample.label')}</TableHead>
              {QUALITY_INDICATORS.map(({ id }) => {
                const metric = findMetric(id);
                return (
                  <TableHead key={id} className="h-auto py-2 align-top">
                    <span className="flex flex-col px-4">
                      <span>{c(`overview.column.${id}` as CopyKey)}</span>
                      <span className="text-xs font-normal text-muted-foreground">{format.rules(metric)}</span>
                    </span>
                  </TableHead>
                );
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {model.members.map(member => (
              <TableRow key={member.key}>
                <TableCell>
                  <QualitySample
                    name={names.full(member.key)}
                    verdict={member.quality}
                    // The sister has no Metrics mock: her name is plain text
                    onOpen={HAS_METRICS.has(member.id) ? () => onOpenMetrics(member.id) : undefined}
                  />
                </TableCell>
                {QUALITY_INDICATORS.map(({ id, bar }) => {
                  const metric = findMetric(id);
                  const geometry = QUALITY_METRICS.find(candidate => candidate.id === bar);
                  const value = Number(member.value(id));
                  return (
                    <TableCell key={id} className={BAR_CELL}>
                      <ValueBar
                        label={`${format.label(metric)} ${names.full(member.key)}`}
                        value={value}
                        text={format.value(metric, value)}
                        tone={ruleVerdict(id, value)}
                        zones={geometry?.zones ?? []}
                        min={geometry?.min ?? 0}
                        max={geometry?.max ?? 100}
                        className="max-w-40"
                      />
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

// ---------- Gene coverage card ----------

type OpenGeneCoverage = (sampleId: string, statuses: string[]) => void;

const NO_STATUSES: string[] = [];

const OVERVIEW_CRITERIA = { depth: DEFAULT_DEPTH, cutoff: DEFAULT_CUTOFF };

type CoverageCardProps = { model: OverviewModel; onOpenGeneCoverage: OpenGeneCoverage };

function CoverageCard({ model, onOpenGeneCoverage }: CoverageCardProps) {
  const copy = useQcCopy();
  const names = useNames(model.scenario);
  const sample = SAMPLES.find(candidate => candidate.id === PROBAND_ID) ?? SAMPLES[0];
  const items = useMemo(() => getDistributionItems(sample.genes, OVERVIEW_CRITERIA, copy), [sample, copy.isFrench]);
  const criteria = copy.c('summary.criteria', { depth: DEFAULT_DEPTH, cutoff: `≥ ${copy.percent(DEFAULT_CUTOFF)}` });

  return (
    <Card>
      <CardHeader>
        <CardTitle>{copy.c('sections.gene_coverage')}</CardTitle>
        <CardDescription>
          {copy.c('overview.coverage_scope', {
            sample: names.full('proband'),
            criteria,
            genes: copy.plural('summary.genes', sample.genes.length),
          })}
        </CardDescription>
        <CardAction>
          <Button variant="outline" size="sm" onClick={() => onOpenGeneCoverage(sample.id, NO_STATUSES)}>
            {copy.c('overview.open_gene_coverage')}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-2.5">
        <DistributionBar items={items} />
        <DistributionFilter
          items={items}
          value={NO_STATUSES}
          onValueChange={statuses => onOpenGeneCoverage(sample.id, statuses)}
          allLabel={copy.c('summary.all')}
        />
      </CardContent>
    </Card>
  );
}

// ---------- View ----------

type OverviewViewProps = {
  scenario: OverviewScenario;
  /** Changes each time the alert asks for the checks */
  identityRequest: number;
  onOpenMetrics: (sampleId: string) => void;
  onOpenGeneCoverage: OpenGeneCoverage;
};

function OverviewView({ scenario, identityRequest, onOpenMetrics, onOpenGeneCoverage }: OverviewViewProps) {
  const model = useMemo(() => getOverviewModel(scenario), [scenario]);
  return (
    <div className="flex flex-col gap-3">
      {/* Keyed so the checks reopen from the alert, and reset when a story control changes the scenario */}
      <IdentityCard key={`${JSON.stringify(scenario)}-${identityRequest}`} model={model} />
      <QualityCard model={model} onOpenMetrics={onOpenMetrics} />
      <CoverageCard model={model} onOpenGeneCoverage={onOpenGeneCoverage} />
    </div>
  );
}

export default OverviewView;
