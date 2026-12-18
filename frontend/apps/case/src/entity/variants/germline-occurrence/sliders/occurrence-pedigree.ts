import type {
  CaseEntity,
  CasePatientClinicalInformation,
  CaseSequencingExperiment,
  ExpandedGermlineSNVOccurrence,
} from '@/api/api';
import { FETUS, PROBAND } from '@/components/base/constants';
import type { PedigreeMember, PedigreeSex } from '@/components/base/pedigree/pedigree-diagram';

const FATHER = 'father';
const MOTHER = 'mother';

type Translate = (key: string, options?: { context?: string }) => string;

type Relation = typeof PROBAND | typeof FATHER | typeof MOTHER;

type OccurrencePedigreeInput = {
  caseEntity: CaseEntity;
  occurrence: ExpandedGermlineSNVOccurrence;
  /** The sequencing the occurrence was called on */
  occurrenceSequencing?: CaseSequencingExperiment;
  t: Translate;
};

export type OccurrencePedigree = {
  father: PedigreeMember;
  mother: PedigreeMember;
  offspring: PedigreeMember[];
};

const DEFAULT_SEX: Record<Relation, PedigreeSex> = { proband: 'unknown', father: 'male', mother: 'female' };

function toSex(code: string | undefined, relation: Relation): PedigreeSex {
  if (code === 'male' || code === 'female') return code;
  return code ? 'unknown' : DEFAULT_SEX[relation];
}

/**
 * The parent sequencing with calls on the occurrence: one of the proband's strategy (WGS, WXS), in the occurrence's
 * task, the only parents the ETL sets a zygosity for.
 */
function findParentSequencing(caseEntity: CaseEntity, relation: Relation, strategy: string, zygosity?: string) {
  if (zygosity === undefined) return undefined;
  return caseEntity.sequencing_experiments.find(
    seq => seq.relationship_to_proband === relation && seq.experimental_strategy_code === strategy,
  );
}

function toMember(
  relation: Relation,
  member: CasePatientClinicalInformation | undefined,
  sequencing: CaseSequencingExperiment | undefined,
  call: { zygosity?: string; genotypeQuality?: number },
  t: Translate,
): PedigreeMember {
  const sex = toSex(member?.sex_code, relation);
  const isSequenced = sequencing !== undefined;

  return {
    key: relation,
    label: t(`common.relationships.${relation}`),
    sublabel: isSequenced
      ? sequencing.sample_submitter_id
      : t('preview_sheet.occurrence_details.sections.pedigree.not_sequenced', {
          context: sex === 'female' || relation === MOTHER ? 'female' : undefined,
        }),
    sex,
    isProband: relation === PROBAND,
    isAffected: (member?.affected_status_code ?? sequencing?.affected_status_code) === 'affected',
    isDeceased: member?.life_status_code === 'deceased',
    isSequenced,
    ...(isSequenced && { zygosity: call.zygosity, genotypeQuality: call.genotypeQuality }),
  };
}

/**
 * The trio of the proband's occurrence, or undefined when the occurrence is not the proband's, when no parent has
 * calls on it, or on a prenatal case. Both parents are always drawn; one without calls is drawn as not sequenced.
 */
export function buildOccurrencePedigree({
  caseEntity,
  occurrence,
  occurrenceSequencing,
  t,
}: OccurrencePedigreeInput): OccurrencePedigree | undefined {
  if (occurrenceSequencing?.relationship_to_proband !== PROBAND) return undefined;
  // On a prenatal case the proband is the pregnant mother and "father" the fetus's: a trio would misdraw them
  if (caseEntity.members.some(member => member.relationship_to_proband === FETUS)) return undefined;

  const strategy = occurrenceSequencing.experimental_strategy_code;
  const fatherSequencing = findParentSequencing(caseEntity, FATHER, strategy, occurrence.father_zygosity);
  const motherSequencing = findParentSequencing(caseEntity, MOTHER, strategy, occurrence.mother_zygosity);
  if (!fatherSequencing && !motherSequencing) return undefined;

  const memberOf = (relation: Relation) =>
    caseEntity.members.find(member => member.relationship_to_proband === relation);

  return {
    father: toMember(
      FATHER,
      memberOf(FATHER),
      fatherSequencing,
      { zygosity: occurrence.father_zygosity, genotypeQuality: occurrence.father_gq },
      t,
    ),
    mother: toMember(
      MOTHER,
      memberOf(MOTHER),
      motherSequencing,
      { zygosity: occurrence.mother_zygosity, genotypeQuality: occurrence.mother_gq },
      t,
    ),
    offspring: [
      toMember(
        PROBAND,
        memberOf(PROBAND),
        occurrenceSequencing,
        // The API sends 0 for a missing proband GQ, unlike the parents' optional ones
        { zygosity: occurrence.zygosity, genotypeQuality: occurrence.genotype_quality || undefined },
        t,
      ),
    ],
  };
}
