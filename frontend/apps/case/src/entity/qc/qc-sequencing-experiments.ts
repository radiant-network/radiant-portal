import { type CaseEntity, type CaseSequencingExperiment, SampleBatchHistologyCodeEnum } from '@/api/api';

import type { OpenInSample } from './gene-coverage/table/cells/open-in-cell';

/** The samples that have gene coverage: all of them, except the tumor of a tumor-normal case. */
export function getQcSequencingExperiments(caseEntity?: CaseEntity): CaseSequencingExperiment[] {
  const sequencingExperiments = caseEntity?.sequencing_experiments ?? [];
  const hasNormal = sequencingExperiments.some(seqExp => seqExp.histology_code === SampleBatchHistologyCodeEnum.Normal);

  return sequencingExperiments.filter(
    seqExp => !(hasNormal && seqExp.histology_code === SampleBatchHistologyCodeEnum.Tumoral),
  );
}

export function getQcSeqId(sequencingExperiments: CaseSequencingExperiment[], searchParamSeqId: string | null) {
  const fromUrl = sequencingExperiments.find(seqExp => `${seqExp.seq_id}` === searchParamSeqId);
  const proband = sequencingExperiments.find(seqExp => seqExp.relationship_to_proband === 'proband');

  return (fromUrl ?? proband ?? sequencingExperiments[0])?.seq_id;
}

export function getOpenInSample(caseEntity: CaseEntity, seqExp: CaseSequencingExperiment): OpenInSample {
  return {
    caseId: caseEntity.case_id,
    seqId: seqExp.seq_id,
    isSomatic: caseEntity.case_type === 'somatic',
    hasSnv: seqExp.has_snv,
    hasCnv: seqExp.has_cnv,
    hasIgvFiles: caseEntity.has_igv_files,
  };
}
