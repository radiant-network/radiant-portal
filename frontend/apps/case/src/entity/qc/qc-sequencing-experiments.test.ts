import { describe, expect, it } from 'vitest';

import type { CaseEntity, CaseSequencingExperiment } from '@/api/api';

import { getOpenInSample, getQcSeqId, getQcSequencingExperiments } from './qc-sequencing-experiments';

const PROBAND = { seq_id: 1, relationship_to_proband: 'proband' } as CaseSequencingExperiment;
const FATHER = { seq_id: 2, relationship_to_proband: 'father' } as CaseSequencingExperiment;
const TUMOR = { seq_id: 3, relationship_to_proband: 'proband', histology_code: 'tumoral' } as CaseSequencingExperiment;
const NORMAL = { seq_id: 4, relationship_to_proband: 'proband', histology_code: 'normal' } as CaseSequencingExperiment;

function caseWith(...sequencingExperiments: CaseSequencingExperiment[]) {
  return { sequencing_experiments: sequencingExperiments } as CaseEntity;
}

describe('getQcSequencingExperiments', () => {
  it('drops the tumor of a tumor-normal case', () => {
    expect(getQcSequencingExperiments(caseWith(TUMOR, NORMAL))).toEqual([NORMAL]);
  });

  it('keeps the tumor of a tumor-only case', () => {
    expect(getQcSequencingExperiments(caseWith(TUMOR))).toEqual([TUMOR]);
  });
});

describe('getQcSeqId', () => {
  it('keeps the seq ID of the URL when it names a QC sample', () => {
    expect(getQcSeqId([PROBAND, FATHER], '2')).toBe(2);
  });

  it.each([null, '99'])('falls back to the proband for the URL seq ID %s', seqId => {
    expect(getQcSeqId([FATHER, PROBAND], seqId)).toBe(1);
  });
});

describe('getOpenInSample', () => {
  const SNV_ONLY = { seq_id: 5, has_snv: true, has_cnv: false } as CaseSequencingExperiment;

  it('takes the variants of the sample and the alignment files of the case', () => {
    const caseEntity = { case_id: 12, case_type: 'germline', has_igv_files: true } as CaseEntity;

    expect(getOpenInSample(caseEntity, SNV_ONLY)).toEqual({
      caseId: 12,
      seqId: 5,
      isSomatic: false,
      hasSnv: true,
      hasCnv: false,
      hasIgvFiles: true,
    });
  });

  it('marks a somatic case', () => {
    const caseEntity = { case_id: 12, case_type: 'somatic', has_igv_files: false } as CaseEntity;

    expect(getOpenInSample(caseEntity, SNV_ONLY).isSomatic).toBe(true);
  });
});
