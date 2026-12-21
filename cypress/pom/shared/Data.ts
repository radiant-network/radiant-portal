/// <reference types="cypress"/>

const CASE_GERMLINE_VALUE = '1225';
const DIAGLAB_GERMLINE_VALUE = 'LDM-CHUSJ';
const PATIENT_GERMLINE_VALUE = '1558';
const CASE_SOMATIC_VALUE = '1226';
const REL_PROBAND_VALUE = 'proband';

export const data = {
  case: {
    case: CASE_GERMLINE_VALUE,
    patient: PATIENT_GERMLINE_VALUE,
    mrn: 'MRN-283773',
    primary_condition_name: 'neurodevelopmental disorder',
    primary_condition_id: 'MONDO:0700092',
    sample: 'S13224',
    run: '1617',
    seq: {
      seq_id: '1044',
      sequencer_id: 'A00516',
      protocol: 'TruSeq DNA PCR-Free',
    },
  },
  assignmentCandidates: {
    tenant: 'cypress',
    case: CASE_GERMLINE_VALUE,
    diagnostic_lab: DIAGLAB_GERMLINE_VALUE,
    // No tenant has cases in two diagnostic labs anymore: OrgScoping is skipped until one does.
    case_other_lab: 'NO_CASE_OTHER_LAB',
    diagnostic_lab_other: 'LDM-CHUSJ',
    // Every account of the pool has this name; the email is the account of the run (cy.getUsername)
    self: {
      first_name: 'Cypress',
      last_name: 'Cypress',
    },
    other_lab_only: {
      first_name: 'Test Cypress',
      last_name: 'Other Lab',
      email: 'cypress@other.lab',
    },
    accented: {
      first_name: 'Cyprèss',
      last_name: 'Âccented',
      email: 'cypress@accented.com',
      search_unaccented: 'âcc',
      search_accented: 'acc',
    },
    no_result: 'zzz',
  },
  patientLookup: {
    // A sequencing center: the accounts of the pool hold no can_read_pii there
    organization_without_pii: 'CQGC',
    unknown_identifier: 'Cypress-Lookup-Unknown',
  },
  file: {
    name: 'variants.CA1225.snv.vep.slivar.vcf.gz',
    format: 'vcf',
    type: 'snv',
    case: CASE_GERMLINE_VALUE,
    relationship_code: REL_PROBAND_VALUE,
    patient: PATIENT_GERMLINE_VALUE,
    task: '1000092',
    sequencing: '1044',
  },
  variantGermline: {
    locus_id: '-7757831234369093632',
    variant: 'chr5:g.90855813C>G',
    gene: 'ADGRV1',
    gene_id: 'ENSG00000164199',
    hpo: {
      condition: 'Abnormal electroretinogram',
      hpo_id: 'HP:0000512',
    },
    igv: {
      proband: 'S13224',
      father: 'S13226',
      mother: 'S13225',
    },
    sqon: '{"content":[{"content":{"field":"hgvsg","value":["chr5:g.90855813C>G"]},"op":"in"}],"op":"and"}',
  },
  caseSomatic: {
    case: CASE_SOMATIC_VALUE,
    seq: {
      seq_id: '1047',
    },
    task_tn: {
      task_id: '1000060',
    },
  },
  variantSomatic: {
    locus_id: '-8929279848199749632',
    cmc_id: '43568042',
    sqon: '{"content":[{"content":{"field":"hgvsg","value":["chr1:g.21836953C>T"]},"op":"in"}],"op":"and"}',
  },
  cnvGermline: {
    task_id: '1175',
    cnv_variant: 'GAIN:chr22:23709336-23719924',
    sqon: '{"content":[{"content":{"field":"name","value":["DRAGEN:GAIN:chr22:23709336-23719924"]},"op":"in"}],"op":"and"}',
  },
  cnvOverlappingGenes: {
    gene: 'GUSBP11',
  },
};
