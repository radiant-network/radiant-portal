import type { TFunction } from 'i18next';

import type { GeneCoverageAppliedRule } from '@/api/api';

export type CoverageCriteria = {
  depth: number;
  completeness: number;
};

type Translate = TFunction<string, undefined>;

export function formatPercent(t: Translate, value: number) {
  return t('case_entity.qc.gene_coverage.percent', { value });
}

export function formatCompleteness(t: Translate, completeness: number) {
  const percent = formatPercent(t, completeness);
  return completeness === 100 ? percent : `≥ ${percent}`;
}

/** At a completeness at or below the warning floor, no gene can be Warning. */
export function getStatusLegend(
  t: Translate,
  rule: GeneCoverageAppliedRule,
  { depth, completeness }: CoverageCriteria,
) {
  const floor = rule.warning_floor;
  const lines = [
    t('case_entity.qc.gene_coverage.legend.pass', { completeness: formatCompleteness(t, completeness), depth }),
  ];
  if (completeness > floor) {
    lines.push(
      t('case_entity.qc.gene_coverage.legend.warning', { floor, completeness: formatPercent(t, completeness) }),
    );
  }
  lines.push(t('case_entity.qc.gene_coverage.legend.fail', { limit: formatPercent(t, Math.min(completeness, floor)) }));
  lines.push(t('case_entity.qc.gene_coverage.legend.tints'));
  return lines;
}
