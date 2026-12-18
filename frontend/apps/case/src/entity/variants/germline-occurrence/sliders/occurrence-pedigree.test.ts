import { describe, expect, it } from 'vitest';

import type {
  CaseEntity,
  CasePatientClinicalInformation,
  CaseSequencingExperiment,
  ExpandedGermlineSNVOccurrence,
} from '@/api/api';

import { buildOccurrencePedigree } from './occurrence-pedigree';

const t = (key: string, options?: { context?: string }) => (options?.context ? `${key}_${options.context}` : key);

const NOT_SEQUENCED = 'preview_sheet.occurrence_details.sections.pedigree.not_sequenced';

const member = (relationship: string, overrides: Partial<CasePatientClinicalInformation> = {}) =>
  ({
    relationship_to_proband: relationship,
    sex_code: relationship === 'mother' ? 'female' : 'male',
    affected_status_code: 'not_affected',
    life_status_code: 'alive',
    ...overrides,
  }) as CasePatientClinicalInformation;

const sequencing = (relationship: string, sample: string, strategy = 'wgs') =>
  ({
    relationship_to_proband: relationship,
    sample_submitter_id: sample,
    experimental_strategy_code: strategy,
    affected_status_code: 'not_affected',
  }) as CaseSequencingExperiment;

const caseOf = (members: CasePatientClinicalInformation[], sequencings: CaseSequencingExperiment[]) =>
  ({ members, sequencing_experiments: sequencings }) as CaseEntity;

const OCCURRENCE = {
  zygosity: 'HET',
  genotype_quality: 99,
  father_zygosity: 'WT',
  father_gq: 98,
  mother_zygosity: 'HET',
  mother_gq: 15,
} as ExpandedGermlineSNVOccurrence;

const PROBAND_SEQUENCING = sequencing('proband', 'S1');

const TRIO = caseOf(
  [
    member('proband', { sex_code: 'female', affected_status_code: 'affected' }),
    member('father', { life_status_code: 'deceased' }),
    member('mother'),
  ],
  [PROBAND_SEQUENCING, sequencing('father', 'S2'), sequencing('mother', 'S3')],
);

const build = (
  caseEntity: CaseEntity,
  {
    occurrence = OCCURRENCE,
    occurrenceSequencing = PROBAND_SEQUENCING,
  }: { occurrence?: ExpandedGermlineSNVOccurrence; occurrenceSequencing?: CaseSequencingExperiment | null } = {},
) => buildOccurrencePedigree({ caseEntity, occurrence, occurrenceSequencing: occurrenceSequencing ?? undefined, t });

describe('buildOccurrencePedigree', () => {
  it('draws the trio with each member sample, zygosity and genotype quality', () => {
    expect(build(TRIO)).toEqual({
      father: {
        key: 'father',
        label: 'common.relationships.father',
        sublabel: 'S2',
        sex: 'male',
        isProband: false,
        isAffected: false,
        isDeceased: true,
        isSequenced: true,
        zygosity: 'WT',
        genotypeQuality: 98,
      },
      mother: {
        key: 'mother',
        label: 'common.relationships.mother',
        sublabel: 'S3',
        sex: 'female',
        isProband: false,
        isAffected: false,
        isDeceased: false,
        isSequenced: true,
        zygosity: 'HET',
        genotypeQuality: 15,
      },
      offspring: [
        {
          key: 'proband',
          label: 'common.relationships.proband',
          sublabel: 'S1',
          sex: 'female',
          isProband: true,
          isAffected: true,
          isDeceased: false,
          isSequenced: true,
          zygosity: 'HET',
          genotypeQuality: 99,
        },
      ],
    });
  });

  it('draws a parent missing from the case as not sequenced, with no zygosity nor genotype quality', () => {
    const duo = caseOf([member('proband'), member('mother')], [PROBAND_SEQUENCING, sequencing('mother', 'S3')]);

    const { father } = build(duo)!;

    expect(father).toMatchObject({ sex: 'male', isSequenced: false, sublabel: NOT_SEQUENCED });
    expect(father).not.toHaveProperty('zygosity');
    expect(father).not.toHaveProperty('genotypeQuality');
  });

  it('draws a parent of the case with no sequencing as not sequenced, in the feminine for a mother', () => {
    const duo = caseOf(
      [member('proband'), member('father'), member('mother')],
      [PROBAND_SEQUENCING, sequencing('father', 'S2')],
    );

    const { mother } = build(duo)!;

    expect(mother).toMatchObject({ isSequenced: false, sublabel: `${NOT_SEQUENCED}_female` });
    expect(mother).not.toHaveProperty('zygosity');
  });

  it('draws a not sequenced mother of unknown sex in the feminine', () => {
    const duo = caseOf(
      [member('proband'), member('father'), member('mother', { sex_code: 'unknown' })],
      [PROBAND_SEQUENCING, sequencing('father', 'S2')],
    );

    expect(build(duo)!.mother).toMatchObject({ sex: 'unknown', sublabel: `${NOT_SEQUENCED}_female` });
  });

  it('shows no genotype quality for a proband GQ of 0, the value the API sends for a missing one', () => {
    const [proband] = build(TRIO, { occurrence: { ...OCCURRENCE, genotype_quality: 0 } })!.offspring;

    expect(proband.zygosity).toBe('HET');
    expect(proband.genotypeQuality).toBeUndefined();
  });

  it('shows the parent sequencing of the proband strategy', () => {
    const caseEntity = caseOf(
      [member('proband'), member('father'), member('mother')],
      [PROBAND_SEQUENCING, sequencing('father', 'S2-WXS', 'wxs'), sequencing('father', 'S2-WGS', 'wgs')],
    );

    expect(build(caseEntity)!.father.sublabel).toBe('S2-WGS');
  });

  it('draws a parent sequenced in another strategy only as not sequenced', () => {
    const caseEntity = caseOf(
      [member('proband'), member('father'), member('mother')],
      [PROBAND_SEQUENCING, sequencing('father', 'S2'), sequencing('mother', 'S3-WXS', 'wxs')],
    );

    const { mother } = build(caseEntity)!;

    expect(mother).toMatchObject({ isSequenced: false, sublabel: `${NOT_SEQUENCED}_female` });
    expect(mother).not.toHaveProperty('zygosity');
  });

  it('draws a sequenced parent with no zygosity on the occurrence, out of its task, as not sequenced', () => {
    const { mother } = build(TRIO, { occurrence: { ...OCCURRENCE, mother_zygosity: undefined } })!;

    expect(mother).toMatchObject({ isSequenced: false, sublabel: `${NOT_SEQUENCED}_female` });
    expect(mother).not.toHaveProperty('genotypeQuality');
  });

  it('draws no pedigree when no parent is sequenced', () => {
    const solo = caseOf([member('proband'), member('father'), member('mother')], [PROBAND_SEQUENCING]);

    expect(build(solo)).toBeUndefined();
  });

  it('draws no pedigree on the occurrence of a parent sequencing', () => {
    expect(build(TRIO, { occurrenceSequencing: sequencing('mother', 'S3') })).toBeUndefined();
  });

  it('draws no pedigree when the occurrence sequencing is not in the case', () => {
    expect(build(TRIO, { occurrenceSequencing: null })).toBeUndefined();
  });

  it('draws no pedigree on a prenatal case, whose proband is the pregnant mother and father the fetus father', () => {
    const prenatal = caseOf(
      [member('proband', { sex_code: 'female' }), member('father'), member('fetus', { sex_code: 'unknown' })],
      [PROBAND_SEQUENCING, sequencing('father', 'S2'), sequencing('fetus', 'S4')],
    );

    expect(build(prenatal)).toBeUndefined();
  });
});
