import type { PedigreeMember } from '@/components/base/pedigree/pedigree-diagram';
import type { ThresholdBarZone } from '@/components/base/threshold-bar/threshold-bar';

export const FAMILY: { father: PedigreeMember; mother: PedigreeMember; proband: PedigreeMember } = {
  father: { key: 'father', label: 'Father', sublabel: 'DM189236', sex: 'male' },
  mother: { key: 'mother', label: 'Mother', sublabel: 'DM189235', sex: 'female' },
  proband: { key: 'proband', label: 'Proband', sublabel: 'DM189234', sex: 'male', isProband: true, isAffected: true },
};

export type QcSample = { id: string; role: string };

export const QC_SAMPLES: QcSample[] = [
  { id: 'DM189234', role: 'Proband' },
  { id: 'DM189235', role: 'Mother' },
  { id: 'DM189236', role: 'Father' },
];

export const KINSHIP_MIN = 0;
export const KINSHIP_MAX = 0.6;
export const KINSHIP_TICKS = [0.2, 0.35];

export type KinshipPair = {
  id: string;
  pair: string;
  expected: string;
  zones: ThresholdBarZone[];
  value: number;
};

const PARENT_CHILD_ZONES: ThresholdBarZone[] = [
  { to: 0.2, variant: 'red' },
  { to: 0.35, variant: 'grey' },
  { to: KINSHIP_MAX, variant: 'emerald' },
];

const UNRELATED_ZONES: ThresholdBarZone[] = [
  { to: 0.2, variant: 'emerald' },
  { to: 0.35, variant: 'grey' },
  { to: KINSHIP_MAX, variant: 'red' },
];

export const KINSHIP_PAIRS: KinshipPair[] = [
  {
    id: 'proband-mother',
    pair: 'Proband–Mother',
    expected: 'Parent–child ≥ 0.35',
    zones: PARENT_CHILD_ZONES,
    value: 0.49,
  },
  {
    id: 'proband-father',
    pair: 'Proband–Father',
    expected: 'Parent–child ≥ 0.35',
    zones: PARENT_CHILD_ZONES,
    value: 0.51,
  },
  { id: 'mother-father', pair: 'Mother–Father', expected: 'Unrelated < 0.20', zones: UNRELATED_ZONES, value: 0.02 },
];

export const CONTAMINATION_MIN = 0;
export const CONTAMINATION_MAX = 8;
export const CONTAMINATION_TICKS = [2, 5];

export const CONTAMINATION_ZONES: ThresholdBarZone[] = [
  { to: 2, variant: 'emerald' },
  { to: 5, variant: 'amber' },
  { to: CONTAMINATION_MAX, variant: 'red' },
];

export type SexCheck = {
  sampleId: string;
  reportedSex: string;
  measuredSex: string;
  contamination: number;
};

export const SEX_CHECKS: SexCheck[] = [
  { sampleId: 'DM189234', reportedSex: 'Male', measuredSex: 'XY', contamination: 0.4 },
  { sampleId: 'DM189235', reportedSex: 'Female', measuredSex: 'XX', contamination: 0.6 },
  { sampleId: 'DM189236', reportedSex: 'Male', measuredSex: 'XY', contamination: 1.1 },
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
