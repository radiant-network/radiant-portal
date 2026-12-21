import type { ThresholdBarZone } from '@/components/base/threshold-bar/threshold-bar';

import type { CopyKey } from './qc-hifi-copy';
import { QUALITY_METRICS } from './qc-overview-mock';

export type MetricUnit = 'x' | '%' | 'M' | '';

export type MetricLimitRule = { verdict: 'warning' | 'fail'; operator: '<' | '>'; value: number };

export type MetricLimit = { zones: ThresholdBarZone[]; rules: MetricLimitRule[] };

export type MetricValue = number | string | [number, number];

export type MetricRow = {
  id: string;
  unit?: MetricUnit;
  values: Record<string, MetricValue>;
  limit?: MetricLimit;
  sexCheck?: boolean;
};

export type MetricGroup = { id: string; source: string; sourceDetail?: CopyKey; metrics: MetricRow[] };

export type SequencingRun = { runName: string; runDate: string; sequencer: string; captureKit: string };

const overviewMetric = (id: string) => {
  const metric = QUALITY_METRICS.find(candidate => candidate.id === id);
  if (!metric) throw new Error(`Unknown overview metric ${id}`);
  return metric;
};

function fromOverview(overviewId: string, id: string, unit: MetricUnit, rule: MetricLimitRule): MetricRow {
  const metric = overviewMetric(overviewId);
  return { id, unit, values: metric.values, limit: { zones: metric.zones, rules: [rule] } };
}

const CONTAMINATION: MetricRow = {
  id: 'contamination',
  unit: '%',
  values: { DM189234: 0.4, DM189235: 0.6, DM189236: 1.1 },
  limit: {
    zones: [
      { to: 2, variant: 'emerald' },
      { to: 5, variant: 'amber' },
      { to: 100, variant: 'red' },
    ],
    rules: [
      { verdict: 'warning', operator: '>', value: 2 },
      { verdict: 'fail', operator: '>', value: 5 },
    ],
  },
};

const row = (id: string, unit: MetricUnit, proband: MetricValue, mother: MetricValue, father: MetricValue) => ({
  id,
  unit,
  values: { DM189234: proband, DM189235: mother, DM189236: father },
});

export const METRIC_GROUPS: MetricGroup[] = [
  {
    id: 'coverage',
    source: 'DRAGEN',
    sourceDetail: 'metrics.source.qc_region',
    metrics: [
      fromOverview('mean-coverage', 'mean_coverage', 'x', { verdict: 'fail', operator: '<', value: 100 }),
      row('median_coverage', 'x', 163, 142, 117),
      row('mean_median_ratio', '', 0.99, 0.99, 1.01),
      fromOverview('region-15x', 'region_15x', '%', { verdict: 'fail', operator: '<', value: 95 }),
      row('region_20x', '%', 98.7, 97.8, 95.9),
      row('region_50x', '%', 97.6, 95.4, 91.2),
      row('region_100x', '%', 88.2, 79.6, 64.1),
      row('uniformity_02', '%', 97.6, 97.1, 96.2),
      fromOverview('uniformity', 'uniformity_04', '%', { verdict: 'warning', operator: '<', value: 93.91 }),
    ],
  },
  {
    id: 'alignment',
    source: 'DRAGEN',
    metrics: [
      row('total_reads', 'M', 247.5, 221.8, 189.3),
      row('mapped_reads', 'M', 245.3, 219.6, 186.9),
      row('unique_reads', 'M', 188.8, 170.2, 139.5),
      row('paired_reads', 'M', 243.7, 218.1, 185.4),
      CONTAMINATION,
      row('read_length', '', 101, 101, 101),
      row('insert_size', '', 134, 141, 128),
      row('mapq', 'M', 225.4, 201.3, 170.8),
      row('duplicates', '%', 24.3, 23.1, 26.8),
    ],
  },
  {
    id: 'variants',
    source: 'DRAGEN · gVCF',
    metrics: [
      row('variants_total', '', 492828, 488114, 501372),
      row('snv', '', 408419, 404870, 415233),
      row('insertions', '', 39326, 38902, 40118),
      row('deletions', '', 43006, 42412, 44021),
      row('titv', '', 2.32, 2.31, 2.29),
      row('hethom', '', 0.9, 1.62, 0.94),
      row('interpretable', '%', 98.8, 98.4, 97.1),
    ],
  },
  {
    id: 'cnv',
    source: 'DRAGEN',
    metrics: [
      fromOverview('cnv-passing', 'cnv_passing', '', { verdict: 'warning', operator: '>', value: 504 }),
      row('amplifications', '', [88, 106], [97, 118], [241, 302]),
      row('cnv_deletions', '', [124, 157], [143, 171], [289, 344]),
      row('segments', '', 10798, 10412, 12904),
      row('coverage_mad', '', 0.0762, 0.0811, 0.1194),
    ],
  },
  {
    id: 'capture',
    source: 'Picard',
    metrics: [
      row('mean_target', 'x', 179.8, 156.3, 131.2),
      row('median_target', 'x', 175, 152, 126),
      row('fold80', '', 1.45, 1.48, 1.61),
      row('enrichment', '', 48.0, 47.2, 44.9),
      row('selected_bases', '%', 82.5, 81.9, 79.4),
      row('off_bait', '%', 17.5, 18.1, 20.6),
      row('zero_cov_targets', '%', 0.67, 0.71, 0.94),
      row('at_dropout', '', 3.17, 3.4, 4.02),
      row('gc_dropout', '', 0.0, 0.01, 0.12),
    ],
  },
  {
    id: 'sex',
    source: 'DRAGEN',
    metrics: [
      row('reported_sex', '', 'male', 'female', 'male'),
      { ...row('ploidy', '', 'XY', 'XX', 'XY'), sexCheck: true },
      row('x_ratio', '', 0.66, 1.31, 0.65),
      row('y_ratio', '', 0.49, 0.0, 0.47),
    ],
  },
];

export const SEQUENCING_RUNS: Record<string, SequencingRun> = {
  DM189234: {
    runName: '20260629_LH00336_0448_B23LFFTLT3',
    runDate: '2026-06-29',
    sequencer: 'LH00336',
    captureKit: 'Roche HyperExomeV2',
  },
  DM189235: {
    runName: '20260629_LH00336_0448_B23LFFTLT3',
    runDate: '2026-06-29',
    sequencer: 'LH00336',
    captureKit: 'Roche HyperExomeV2',
  },
  DM189236: {
    runName: '20260702_LH00412_0115_A23MKWQLT3',
    runDate: '2026-07-02',
    sequencer: 'LH00412',
    captureKit: 'Roche HyperExomeV2',
  },
};
