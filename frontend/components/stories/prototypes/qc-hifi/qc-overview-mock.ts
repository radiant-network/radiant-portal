import type { ThresholdBarZone } from '@/components/base/threshold-bar/threshold-bar';

// Overview scenarios, as the low-fi prototype's controls: family, identity check, fetal analysis.

export type FamilyId = 'solo' | 'trio' | 'quartet' | 'mother_sibling';

export type OverviewScenario = {
  family: FamilyId;
  identityFails: boolean;
  fetal: boolean;
  /** Fetal only: late in a pregnancy the sex can be known, and is then checked like any other */
  fetalSexReported: boolean;
};

export const DEFAULT_SCENARIO: OverviewScenario = {
  family: 'trio',
  identityFails: false,
  fetal: false,
  fetalSexReported: false,
};

export type MemberKey = 'proband' | 'mother' | 'father' | 'sister';

export const MEMBER_IDS: Record<MemberKey, string> = {
  proband: 'DM189234',
  mother: 'DM189235',
  father: 'DM189236',
  sister: 'DM189237',
};

export const FAMILY_MEMBERS: Record<FamilyId, MemberKey[]> = {
  solo: ['proband'],
  trio: ['proband', 'mother', 'father'],
  quartet: ['proband', 'mother', 'father', 'sister'],
  mother_sibling: ['proband', 'mother', 'sister'],
};

/** The sister is not in the Metrics mock: her values for the Overview metrics. */
export const SISTER_VALUES: Record<string, number | string> = {
  reported_sex: 'female',
  ploidy: 'XX',
  contamination: 0.8,
  mean_coverage: 150,
  region_15x: 98.5,
  uniformity_04: 94.6,
  cnv_passing: 226,
};

/** Values a failed identity check changes, per family. Relatedness overrides are in KINSHIP_FAILS. */
export function getValueOverride(scenario: OverviewScenario, member: MemberKey, metricId: string) {
  const sexUnknown = scenario.fetal && !scenario.fetalSexReported;
  if (member === 'proband' && metricId === 'reported_sex' && sexUnknown) return 'unknown';
  if (scenario.family !== 'solo' || !scenario.identityFails || member !== 'proband') return undefined;
  // Solo has no relatedness: a fetal sample fails on contamination (maternal cells), any other on sex.
  if (scenario.fetal) return metricId === 'contamination' ? 7.8 : undefined;
  return metricId === 'ploidy' ? 'XX' : undefined;
}

// Somalier relatedness per pair.
export type KinshipExpected = 'parent_child' | 'siblings' | 'unrelated';

export type KinshipStatus = 'pass' | 'fail' | 'not_defined';

export const RELATED_MIN = 0.35;
export const UNRELATED_MAX = 0.2;

export function getKinshipStatus(expected: KinshipExpected, value: number): KinshipStatus {
  if (expected === 'unrelated') {
    if (value < UNRELATED_MAX) return 'pass';
    return value >= RELATED_MIN ? 'fail' : 'not_defined';
  }
  if (value >= RELATED_MIN) return 'pass';
  return value < UNRELATED_MAX ? 'fail' : 'not_defined';
}

export const KINSHIP_SCALE = { min: 0, max: 0.6, ticks: [UNRELATED_MAX, RELATED_MIN] };

const RELATED_ZONES: ThresholdBarZone[] = [
  { to: UNRELATED_MAX, variant: 'red' },
  { to: RELATED_MIN, variant: 'grey' },
  { to: KINSHIP_SCALE.max, variant: 'emerald' },
];

export const KINSHIP_ZONES: Record<KinshipExpected, ThresholdBarZone[]> = {
  parent_child: RELATED_ZONES,
  siblings: RELATED_ZONES,
  unrelated: [
    { to: UNRELATED_MAX, variant: 'emerald' },
    { to: RELATED_MIN, variant: 'grey' },
    { to: KINSHIP_SCALE.max, variant: 'red' },
  ],
};

export type KinshipPair = { members: [MemberKey, MemberKey]; expected: KinshipExpected; relatedness: number };

const PAIR = (a: MemberKey, b: MemberKey, expected: KinshipExpected, relatedness: number): KinshipPair => ({
  members: [a, b],
  expected,
  relatedness,
});

const KINSHIP_PAIRS: Record<FamilyId, KinshipPair[]> = {
  solo: [],
  trio: [
    PAIR('proband', 'mother', 'parent_child', 0.49),
    PAIR('proband', 'father', 'parent_child', 0.51),
    PAIR('mother', 'father', 'unrelated', 0.02),
  ],
  quartet: [
    PAIR('proband', 'mother', 'parent_child', 0.49),
    PAIR('proband', 'father', 'parent_child', 0.51),
    PAIR('sister', 'mother', 'parent_child', 0.5),
    PAIR('sister', 'father', 'parent_child', 0.5),
    PAIR('proband', 'sister', 'siblings', 0.48),
    PAIR('mother', 'father', 'unrelated', 0.02),
  ],
  mother_sibling: [
    PAIR('proband', 'mother', 'parent_child', 0.49),
    PAIR('sister', 'mother', 'parent_child', 0.5),
    PAIR('proband', 'sister', 'siblings', 0.48),
  ],
};

/** A failed identity check: the father is not related to the children, or the sister to anyone. */
const KINSHIP_FAILS: Record<FamilyId, Record<string, number>> = {
  solo: {},
  trio: { 'proband-father': 0.03 },
  quartet: { 'proband-father': 0.03, 'sister-father': 0.04 },
  mother_sibling: { 'sister-mother': 0.03, 'proband-sister': 0.04 },
};

export function getKinshipPairs({ family, identityFails }: OverviewScenario) {
  return KINSHIP_PAIRS[family].map(pair => ({
    ...pair,
    relatedness: (identityFails && KINSHIP_FAILS[family][pair.members.join('-')]) || pair.relatedness,
  }));
}

export const CONTAMINATION_SCALE = { min: 0, max: 8, ticks: [2, 5] };

export const CONTAMINATION_ZONES: ThresholdBarZone[] = [
  { to: 2, variant: 'emerald' },
  { to: 5, variant: 'amber' },
  { to: CONTAMINATION_SCALE.max, variant: 'red' },
];

export type QualityMetric = {
  id: string;
  label: string;
  rule: string;
  unit: string;
  min: number;
  max: number;
  zones: ThresholdBarZone[];
  /** Value per sample id */
  values: Record<string, number>;
};

export const QUALITY_METRICS: QualityMetric[] = [
  {
    id: 'mean-coverage',
    label: 'Mean coverage',
    rule: 'Fail < 100x',
    unit: 'x',
    min: 0,
    max: 250,
    zones: [
      { to: 100, variant: 'red' },
      { to: 250, variant: 'emerald' },
    ],
    values: { DM189234: 162, DM189235: 141, DM189236: 118 },
  },
  {
    id: 'region-15x',
    label: 'Region ≥ 15x',
    rule: 'Fail < 95%',
    unit: '%',
    min: 90,
    max: 100,
    zones: [
      { to: 95, variant: 'red' },
      { to: 100, variant: 'emerald' },
    ],
    values: { DM189234: 98.9, DM189235: 98.1, DM189236: 96.4 },
  },
  {
    id: 'uniformity',
    label: 'Uniformity',
    rule: 'Warning < 93.91%',
    unit: '%',
    min: 85,
    max: 100,
    zones: [
      { to: 93.91, variant: 'amber' },
      { to: 100, variant: 'emerald' },
    ],
    values: { DM189234: 95.2, DM189235: 94.1, DM189236: 92.8 },
  },
  {
    id: 'cnv-passing',
    label: 'CNVs passing filters',
    rule: 'Warning > 504',
    unit: '',
    min: 0,
    max: 800,
    zones: [
      { to: 504, variant: 'emerald' },
      { to: 800, variant: 'amber' },
    ],
    values: { DM189234: 212, DM189235: 240, DM189236: 530 },
  },
];
