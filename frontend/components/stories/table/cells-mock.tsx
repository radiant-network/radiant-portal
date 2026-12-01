import { type ReactNode, useState } from 'react';
import { User } from 'lucide-react';

import type { CaseEntity, CaseStatus, Term, VepImpact } from '@/api/api';
import { CaseEntityContext } from '@/apps/case/src/entity/case-entity-context';
import GermlineInterpretationDialog from '@/apps/case/src/entity/variants/germline-occurrence/interpretation/germline-interpretation-dialog';
import ClingenCell from '@/apps/case/src/entity/variants/germline-occurrence/table/cells/clingen-cell';
import CNVIGVCell from '@/apps/case/src/entity/variants/germline-occurrence/table/cells/cnv-igv-cell';
import CNVNameCell from '@/apps/case/src/entity/variants/germline-occurrence/table/cells/cnv-name-cell';
import ComphetGenesCell from '@/apps/case/src/entity/variants/germline-occurrence/table/cells/comphet-genes-cell';
import OverlapTypeGeneCell from '@/apps/case/src/entity/variants/germline-occurrence/table/cells/overlap-type-gene-cell';
import InterpretationCell from '@/apps/case/src/entity/variants/interpretation/interpretation-cell';
import HgvsgCell from '@/apps/case/src/entity/variants/table/cells/hgvsg-cell';
import OccurrenceActionsMenu from '@/apps/case/src/entity/variants/table/cells/occurrence-actions-cell';
import OverlappingGeneLinkCell from '@/apps/case/src/entity/variants/table/cells/overlapping-gene-link-cell';
import CaseActionsMenuCell from '@/apps/case/src/exploration/table/cells/case-actions-menu-cell';
import UninterpretedCasePreviewCell from '@/apps/variant/src/entity/cases/table/cells/uninterpreted-case-preview-cell';
import AssignmentPicker from '@/components/base/assignation/assignment-picker';
import type { AvatarUser } from '@/components/base/avatar';
import AffectedStatusCell from '@/components/base/data-table/cells/affected-status-cell';
import AminoAcidChangeCell from '@/components/base/data-table/cells/amino-acid-change-cell';
import AnalysisTypeCodeCell, {
  AnalysisTypeCodeCellTooltip,
} from '@/components/base/data-table/cells/analysis-type-code-cell';
import AnchorLinkCell from '@/components/base/data-table/cells/anchor-link-cell';
import BadgeCell from '@/components/base/data-table/cells/badge-cell';
import BadgeListCell from '@/components/base/data-table/cells/badge-list-cell';
import BooleanCell from '@/components/base/data-table/cells/boolean-cell';
import CaseLinkCell from '@/components/base/data-table/cells/case-link-cell';
import ClassificationCell from '@/components/base/data-table/cells/classification-cell';
import CmcCell from '@/components/base/data-table/cells/cmc-cell';
import ConditionCell from '@/components/base/data-table/cells/condition-cell';
import DateCell from '@/components/base/data-table/cells/date-cell';
import DialogListCell from '@/components/base/data-table/cells/dialog-list-cell';
import DocumentSizeCell from '@/components/base/data-table/cells/document-size-cell';
import GeneCell from '@/components/base/data-table/cells/gene-cell';
import GnomadCell from '@/components/base/data-table/cells/gnomad-cell';
import ManeCell from '@/components/base/data-table/cells/mane-cell';
import MostDeleteriousConsequenceCell from '@/components/base/data-table/cells/most-deleterious-consequence-cell';
import NumberCell from '@/components/base/data-table/cells/number-cell';
import NumberListCell from '@/components/base/data-table/cells/number-list-cell';
import OmimCell from '@/components/base/data-table/cells/omim-cell';
import ParticipantFrequencyCell from '@/components/base/data-table/cells/participant-frequency-cell';
import PhenotypeConditionLinkCell from '@/components/base/data-table/cells/phenotype-condition-link-cell';
import PinRowCell from '@/components/base/data-table/cells/pin-row-cell';
import PriorityIndicatorCell from '@/components/base/data-table/cells/priority-indicator-cell';
import RatingCell from '@/components/base/data-table/cells/rating-cell';
import RelationshipToProbandCell from '@/components/base/data-table/cells/relationship-to-proband-cell';
import RowExpandCell from '@/components/base/data-table/cells/row-expand-cell';
import RowSelectionCell from '@/components/base/data-table/cells/row-selection-cell';
import StatusCell from '@/components/base/data-table/cells/status-cell';
import TaskTypeCell from '@/components/base/data-table/cells/task-type-cell';
import TextCell from '@/components/base/data-table/cells/text-cell';
import TextListCell from '@/components/base/data-table/cells/text-list-cell';
import TextTooltipCell from '@/components/base/data-table/cells/text-tooltip-cell';
import ZygosityCell from '@/components/base/data-table/cells/zygosity-cell';
import { createAppColumnHelper, type TableColumnDef } from '@/components/base/data-table/data-table';
import { createColumnSettings } from '@/components/base/data-table/data-table';
import TooltipHeader from '@/components/base/data-table/headers/table-tooltip-header';
import AnchorLink from '@/components/base/navigation/anchor-link';
import { TenantContext } from '@/components/hooks/use-tenant';

const observed_phenotypes = [
  {
    id: 'HP:0001680',
    name: 'Coarctation of aorta',
  },
  {
    id: 'HP:0000028',
    name: 'Cryptorchidism',
  },
  {
    id: 'HP:0001998',
    name: 'Neonatal hypoglycemia',
  },
  {
    id: 'HP:0002197',
    name: 'Generalized-onset seizure',
  },
  {
    id: 'HP:0010519',
    name: 'Increased fetal movement',
  },
  {
    id: 'HP:0001631',
    name: 'Atrial septal defect',
  },
  {
    id: 'HP:0002575',
    name: 'Tracheoesophageal fistula',
  },
  {
    id: 'HP:0001787',
    name: 'Abnormal delivery',
  },
  {
    id: 'HP:0000062',
    name: 'Ambiguous genitalia',
  },
  {
    id: 'HP:0001518',
    name: 'Small for gestational age',
  },
  {
    id: 'HP:0001562',
    name: 'Oligohydramnios',
  },
  {
    id: 'HP:0030244',
    name: 'Maternal fever in pregnancy',
  },
  {
    id: 'HP:0001558',
    name: 'Decreased fetal movement',
  },
  {
    id: 'HP:0000953',
    name: 'Hyperpigmentation of the skin',
  },
  {
    id: 'HP:0003517',
    name: 'Birth length greater than 97th percentile',
  },
];

// Settings
export const defaultColumnSettings = createColumnSettings([]);

/**
 * Base cell
 */
export type BaseCellMockData = {
  baseText?: string;
  link?: string;
  status_code?: CaseStatus;
  badge?: string;
  badge_list?: string[];
  date?: string;
  phenotype_condition?: string;
  phenotype_condition_name?: string;
  text?: string;
  tooltips?: string;
  boolean_value?: boolean;
  number_value?: number;
  number_list_value?: number[];
  text_list_value?: string[];
  clinvar?: string[];
  rsnumber?: string;
  symbol?: string;
  gnomad_v3_af?: number;
  cmc_sample_mutated?: number;
  cmc_sample_ratio?: number;
  cmc_mutation_url?: string;
  is_canonical?: boolean;
  is_mane_plus?: boolean;
  is_mane_select?: boolean;
  vep_impact?: VepImpact;
  aa_change?: string;
  aa_change_description?: string;
  picked_consequences?: string[];
  omim_inheritance_code?: string[];
  germline_pf_wgs?: number;
  locus_id?: string;
  zygosity?: string;
  priority_code?: 'asap' | 'routine' | 'stat' | 'urgent' | undefined;
  case_type?: 'somatic' | 'germline' | 'germline_family';
  sample_id: number;
  relationship_to_proband?: string;
  review_status_stars?: number;
  review_status?: string;
  affected_status: 'affected' | 'non_affected' | 'unknown' | undefined;
  condition_id?: string;
  condition_name?: string;
  observed_phenotypes?: {
    id: string;
    name: string;
  }[];
  size?: number;
  case_id?: number;
  patient_id?: number;
  ad_ratio?: number;
  chromosome?: string;
  exomiser_acmg_classification?: string;
  exomiser_acmg_evidence?: string;
  start?: number;
  end?: number;
  ref?: string;
  alt?: string;
  hgvsg?: string;
  type?: string;
  name?: string;
  length?: number;
  cnv_id?: string;
  seq_id?: string;
  task_id?: number;
  transcript_id?: string;
  has_interpretation?: boolean;
};

const baseCellColumnHelper = createAppColumnHelper<BaseCellMockData>();

/*
 * First set of cell components
 *   - PinRowCell
 *   - RowExpandCell
 *   - RowSelectionCell
 *   - TextCell
 *   - AnchorLinkCell
 *   - CaseLinkCell
 *   - StatusCell
 *   - BadgeCel
 *   - BadgeListCell
 *   - PhenotypeConditionLinkCell
 *   - TextTooltipCell
 *   - NumberCell
 *   - NumberListCell
 *   - TextListCell
 *   - DateCell
 *   - BooleanCell
 */
export const firstSetCellColumns = [
  {
    id: 'pinRow',
    cell: PinRowCell,
    header: 'PinRowCell',
    size: 52,
    enableResizing: false,
    enablePinning: false,
  },
  {
    id: 'expand',
    cell: RowExpandCell,
    header: 'RowExpandCell',
    size: 52,
    enableResizing: false,
    enablePinning: false,
  },
  {
    id: 'selection',
    cell: RowSelectionCell,
    header: 'RowSelectionCell',
    size: 52,
    enableResizing: false,
    enablePinning: false,
  },
  baseCellColumnHelper.accessor(row => row.baseText, {
    id: 'baseText',
    cell: info => <TextCell>{info.getValue()}</TextCell>,
    header: 'TextCell',
  }),
  baseCellColumnHelper.accessor(row => row.link, {
    id: 'link',
    cell: info => <AnchorLinkCell>{info.getValue()}</AnchorLinkCell>,
    header: 'AnchorLinkCell',
  }),
  baseCellColumnHelper.accessor(row => row.case_id, {
    id: 'CaseLinkCell',
    cell: info => {
      const caseId = info.getValue() ?? info.row.index + 1;
      return <CaseLinkCell caseId={caseId}>{caseId}</CaseLinkCell>;
    },
    header: 'CaseLinkCell',
  }),
  baseCellColumnHelper.accessor(row => row.status_code, {
    id: 'status_code',
    cell: info => <StatusCell status={info.getValue()} />,
    header: 'StatusCell',
  }),
  baseCellColumnHelper.accessor(row => row.badge, {
    id: 'badge',
    cell: info => (
      <BadgeCell variant="secondary" tooltip="A tooltips for badge cell">
        {info.getValue()}
      </BadgeCell>
    ),
    header: 'BadgeCell',
  }),
  baseCellColumnHelper.accessor(row => row.badge, {
    id: 'task_type',
    cell: info => <TaskTypeCell name={info.getValue()} />,
    header: 'TaskTypeCell',
    size: 96,
  }),
  baseCellColumnHelper.accessor(row => row.badge_list, {
    id: 'badge_list',
    cell: info => <BadgeListCell variant="secondary" badges={info.getValue()} />,
    header: 'BadgeListCell',
  }),
  baseCellColumnHelper.accessor(row => row.phenotype_condition, {
    id: 'phenotype_condition',
    cell: info => (
      <PhenotypeConditionLinkCell code={info.getValue()} name={info.row.original.phenotype_condition_name} />
    ),
    header: 'PhenotypeConditionLinkCell',
    size: 200,
  }),
  baseCellColumnHelper.accessor(row => row.text, {
    id: 'text',
    cell: info => <TextTooltipCell tooltipText={info.row.original.tooltips}>{info.getValue()}</TextTooltipCell>,
    header: 'TextTooltipCell',
  }),
  baseCellColumnHelper.accessor(row => row.number_value, {
    id: 'number_value',
    cell: info => <NumberCell value={info.getValue()} fractionDigits={4} />,
    header: 'NumberCell',
    minSize: 100,
  }),
  baseCellColumnHelper.accessor(row => row.number_list_value, {
    id: 'number_list_value',
    cell: info => <NumberListCell values={info.getValue()} fractionDigits={2} />,
    header: 'NumberListCell',
    minSize: 250,
  }),
  baseCellColumnHelper.accessor(row => row.text_list_value, {
    id: 'text_list_value',
    cell: info => <TextListCell values={info.getValue()} />,
    header: 'TextListCell',
  }),
  baseCellColumnHelper.accessor(row => row.date, {
    id: 'date',
    cell: info => <DateCell date={info.getValue()} />,
    header: 'DateCell',
  }),
  baseCellColumnHelper.accessor(row => row.boolean_value, {
    id: 'boolean_value',
    cell: info => <BooleanCell value={info.getValue() ?? false} />,
    header: 'BooleanCell',
  }),
] as TableColumnDef<BaseCellMockData, any>[];

export const firstSetCellData = [
  {
    link: 'AnchorLinkCell 1',
    status_code: 'unknown',
    badge: 'loremp',
    badge_list: ['loremp', 'ipsum'],
    date: '2022-02-12T13:08:00Z',
    phenotype_condition: 'code',
    phenotype_condition_name: 'Condition Name',
    baseText: 'text 1',
    text: 'no tooltips',
    tooltips: undefined,
    number_list_value: [10, 20, 30],
    text_list_value: ['RUN-2026', '1617'],
    boolean_value: true,
  },
  {
    link: 'AnchorLinkCell 2',
    status_code: 'draft',
    badge: 'loremp',
    badge_list: ['loremp', 'ipsum'],
    date: '2022-02-12T13:08:00Z',
    phenotype_condition: 'code',
    phenotype_condition_name: 'Condition Name',
    baseText: 'text 2',
    text: 'no tooltips',
    tooltips: undefined,
    number_value: 100,
    number_list_value: [5.5, 12.75, 8.25, 15.0],
    text_list_value: ['1679'],
  },
  {
    link: 'AnchorLinkCell 3',
    status_code: 'submitted',
    badge: 'ipsum',
    badge_list: ['loremp'],
    date: '2021-01-10T13:08:00Z',
    phenotype_condition: 'code',
    phenotype_condition_name: 'Condition Name',
    text: 'Tooltips',
    tooltips: 'This is a tooltips',
    number_value: 1,
    number_list_value: [100.123, 200.456],
    text_list_value: ['RUN-RELAPSE', '1704', '1617'],
    boolean_value: true,
  },
  {
    link: 'AnchorLinkCell 4',
    status_code: 'in_progress',
    badge: 'amet',
    baseText: 'text 3',
    badge_list: ['sit', 'amet', 'consectetur'],
    date: '2001-05-12T13:08:00Z',
    phenotype_condition: 'code',
    phenotype_condition_name: 'Condition Name',
    text: 'Tooltips',
    tooltips: 'This is a tooltips',
    number_value: 0.1,
    number_list_value: [1, 2, 3, 4, 5],
    text_list_value: [],
  },
  {
    link: 'AnchorLinkCell 5',
    baseText: 'text 4',
    status_code: 'revoke',
    badge: 'consectetur',
    badge_list: ['ipsum', 'sit', 'ipsum', 'volutpat'],
    date: '2025-05-22T13:08:00Z',
    phenotype_condition: 'code',
    phenotype_condition_name: 'Condition Name',
    text: 'Tooltips',
    tooltips: 'This is a tooltips',
    number_value: 0.5,
    number_list_value: [42.0, 84.5],
    boolean_value: true,
  },
  {
    link: 'AnchorLinkCell 6',
    status_code: 'completed',
    badge: 'loremp ipsum',
    badge_list: ['ipsum', 'sit', 'volutpat'],
    date: '2021-12-16T13:08:00Z',
    phenotype_condition: 'code',
    phenotype_condition_name: 'Condition Name',
    text: 'Tooltips',
    tooltips: 'This is a tooltips',
    number_value: 0.95,
    number_list_value: [0.01, 0.02, 0.03],
  },
  {
    link: 'AnchorLinkCell 7',
    status_code: 'incomplete',
    badge: 'consectetur',
    badge_list: ['loremp'],
    date: '2023-09-12T13:08:00Z',
    phenotype_condition: 'code',
    phenotype_condition_name: 'Condition Name',
    text: 'Tooltips',
    tooltips: 'This is a tooltips',
    number_value: 0.005,
    number_list_value: [1000.01, 1234.56, 7890.12],
  },
  {
    link: undefined,
    status_code: undefined,
    baseText: undefined,
    badge: undefined,
    badge_list: undefined,
    date: undefined,
    phenotype_condition: undefined,
    phenotype_condition_name: undefined,
    text: undefined,
    tooltips: undefined,
    number_value: undefined,
    number_list_value: undefined,
    text_list_value: undefined,
  },
];

/*
 * Second set of cell components
 *   - ClassificationCell
 *   - AnchorLinkCell (rsnumber example)
 *   - GeneCell
 *   - GnomadCell
 *   - ManeCell
 *   - MostDeleteriousConsequenceCell
 *   - AminoAcidChangeCell
 *   - OmimCell
 *   - ParticipantFrequencyCell
 *   - ZygosityCell
 */
export const secondSetCellColumns = [
  baseCellColumnHelper.accessor(row => row.clinvar, {
    id: 'clinvar',
    cell: info => <ClassificationCell codes={info.getValue()} />,
    header: 'ClassificationCell',
  }),
  baseCellColumnHelper.accessor(row => row.rsnumber, {
    id: 'rsnumber',
    cell: info => (
      <AnchorLinkCell
        href={info.getValue() ? `https://www.ncbi.nlm.nih.gov/snp/${info.getValue()}` : undefined}
        target="_blank"
        external
      />
    ),
    header: 'AnchorLinkCell(rsnumber)',
  }),
  baseCellColumnHelper.accessor(row => row.symbol, {
    id: 'symbol',
    cell: info => <GeneCell symbol={info.getValue()} />,
    header: 'GeneCell',
  }),
  baseCellColumnHelper.accessor(row => row.gnomad_v3_af, {
    id: 'gnomad_v3_af',
    cell: info => <GnomadCell value={info.getValue()} />,
    header: 'GnomadCell',
  }),
  baseCellColumnHelper.accessor(row => row, {
    id: 'cmc_sample_mutated',
    cell: info => (
      <CmcCell
        sampleMutated={info.getValue().cmc_sample_mutated}
        sampleRatio={info.getValue().cmc_sample_ratio}
        mutationUrl={info.getValue().cmc_mutation_url}
      />
    ),
    header: 'CmcCell',
  }),
  baseCellColumnHelper.accessor(row => row, {
    id: 'mane-cell',
    cell: info => (
      <ManeCell
        isManePlus={info.getValue().is_mane_plus}
        isManeSelect={info.getValue().is_mane_select}
        isCanonical={info.getValue().is_canonical}
      />
    ),
    header: 'ManeCell',
  }),
  baseCellColumnHelper.accessor(row => row, {
    id: 'picked_consequences',
    cell: info => (
      <MostDeleteriousConsequenceCell
        vepImpact={info.getValue().vep_impact}
        consequences={info.getValue().picked_consequences}
      />
    ),
    header: 'MostDeleteriousConsequenceCell',
    size: 225,
    minSize: 160,
  }),
  baseCellColumnHelper.accessor(row => row.aa_change, {
    id: 'aa_change',
    cell: info => <AminoAcidChangeCell value={info.getValue()} description={info.row.original.aa_change_description} />,
    header: 'AminoAcidChangeCell',
    size: 124,
    minSize: 40,
  }),
  baseCellColumnHelper.accessor(row => row.omim_inheritance_code, {
    id: 'omim_inheritance_code',
    cell: info => <OmimCell codes={info.getValue()} />,
    header: 'OmimCell',
    minSize: 120,
    enableSorting: false,
  }),
  baseCellColumnHelper.accessor(row => row.germline_pf_wgs, {
    id: 'germline_pf_wgs',
    cell: info => <ParticipantFrequencyCell locusId={info.row.original.locus_id} value={info.getValue()} />,
    header: 'ParticipantFrequencyCell',
    minSize: 120,
  }),
  baseCellColumnHelper.accessor(row => row.zygosity, {
    id: 'zygosity',
    cell: info => <ZygosityCell value={info.getValue()} />,
    header: 'ZygosityCell',
    minSize: 120,
    enableSorting: false,
  }),
];

export const secondSetCellData = [
  {
    clinvar: ['other', 'association_not_found', 'uncertain_significance'],
    rsnumber: '123',
    symbol: 'PCDHB8',
    gnomad_v3_af: 100,
    cmc_sample_mutated: 3,
    cmc_sample_ratio: 0.0000693,
    cmc_mutation_url: 'https://cancer.sanger.ac.uk/cosmic/search?q=COSV1000',
    is_mane_plus: true,
    aa_change: 'p.Val234GlyfsTer4',
    picked_consequences: ['frameshift_variant'],
    vep_impact: 'HIGH',
    omim_inheritance_code: ['AD', 'AR', 'DD', 'DR'],
    germline_pf_wgs: 0.5,
    locus_id: '-7485572602358923261',
    zygosity: 'HEM',
  },
  {
    clinvar: ['likely_benign', 'likely_pathogenic', '_low_penetrance', 'low_penetrance'],
    rsnumber: '12312312',
    symbol: 'HLA-B',
    gnomad_v3_af: 1,
    cmc_sample_mutated: 6,
    cmc_sample_ratio: 0.000134,
    is_canonical: true,
    aa_change: 'p.Val234GlyfsTer4',
    aa_change_description: 'Amino acid substitution',
    picked_consequences: ['frameshift_variant'],
    vep_impact: 'MODERATE',
    omim_inheritance_code: ['IC', 'Mi', 'Mu', 'NA'],
    germline_pf_wgs: 0.1,
    locus_id: '-7485572602358923261',
    zygosity: 'HET',
  },
  {
    clinvar: ['risk_factor', 'association', 'uncertain_risk_allele', 'pathogenic'],
    rsnumber: '89978213',
    symbol: 'PLXNA1',
    gnomad_v3_af: 0.2,
    cmc_sample_mutated: 12,
    cmc_mutation_url: 'https://cancer.sanger.ac.uk/cosmic/search?q=COSV1001',
    is_mane_select: true,
    aa_change: 'p.Glu182_Leu183insProLeuSerGlnGluSerGlnValGluGluProLeuSerGlnGluSerGlnValGluGlu',
    picked_consequences: ['frameshift_variant'],
    vep_impact: 'LOW',
    omim_inheritance_code: ['NRT', 'SMo', 'Smu', 'XL'],
    germline_pf_wgs: 100,
    locus_id: '-7485572602358923261',
    zygosity: 'HOM',
  },
  {
    clinvar: [
      'pathogenic',
      'protective',
      'conflicting_classifications_of_pathogenicity',
      'conflicting_interpretations_of_pathogenicity',
    ],
    rsnumber: '123123129',
    symbol: 'USF1',
    gnomad_v3_af: 0.1,
    cmc_sample_mutated: 1,
    cmc_sample_ratio: 0,
    cmc_mutation_url: 'https://cancer.sanger.ac.uk/cosmic/search?q=COSV1002',
    is_mane_plus: true,
    is_canonical: true,
    is_mane_select: true,
    aa_change: undefined,
    picked_consequences: ['intron_variant'],
    vep_impact: 'MODIFIER',
    omim_inheritance_code: ['XLD', 'XLR', 'YL'],
    germline_pf_wgs: 0.0001,
    locus_id: '-7485572602358923261',
    zygosity: 'WT',
  },
  {
    clinvar: [
      'conflicting_interpretations_of_pathogenicity',
      'not_provided',
      'established_risk_allele',
      'likely_risk_allele',
    ],
    rsnumber: '2',
    symbol: 'NEGR1',
    gnomad_v3_af: 0.01,
    cmc_sample_mutated: 245,
    cmc_sample_ratio: 0.0123,
    cmc_mutation_url: 'https://cancer.sanger.ac.uk/cosmic/search?q=COSV1003',
    is_mane_plus: true,
    is_mane_select: true,
    aa_change: 'p.Val234GlyfsTer4',
    picked_consequences: ['frameshift_variant'],
    vep_impact: 'MODIFIER',
    omim_inheritance_code: ['NRT', 'SMo'],
    germline_pf_wgs: 0.01,
    locus_id: '-7485572602358923261',
    zygosity: 'UNK',
  },
  {
    clinvar: ['likely_risk_allele', 'drug_response', 'benign', 'confers_sensitivity', ''],
    rsnumber: '1',
    symbol: 'DCAF15',
    gnomad_v3_af: 0.001,
    is_mane_plus: true,
    is_canonical: true,
    aa_change: 'p.Leu119ProfsTer19',
    picked_consequences: ['uncertain_significance'],
    vep_impact: 'HIGH',
    omim_inheritance_code: ['null'],
    germline_pf_wgs: 0.1,
    locus_id: '-7485572602358923261',
    zygosity: 'HEM',
  },
  {
    clinvar: ['', null],
    rsnumber: '1',
    symbol: 'DCAF15',
    gnomad_v3_af: 0.001,
    is_mane_plus: true,
    is_canonical: true,
    aa_change: 'p.Leu119ProfsTer19',
    picked_consequences: ['uncertain_significance'],
    vep_impact: 'HIGH',
    omim_inheritance_code: ['null'],
    germline_pf_wgs: 0.1,
    locus_id: '-7485572602358923261',
    zygosity: 'HEM',
  },
  {
    clinvar: undefined,
    rsnumber: undefined,
    symbol: undefined,
    gnomad_v3_af: undefined,
    cmc_sample_mutated: undefined,
    cmc_sample_ratio: undefined,
    cmc_mutation_url: undefined,
    is_mane_plus: undefined,
    is_canonical: undefined,
    is_mane_select: undefined,
    aa_change: undefined,
    picked_consequences: undefined,
    vep_impact: undefined,
    omim_inheritance_code: undefined,
    germline_pf_wgs: undefined,
    locus_id: undefined,
    zygosity: undefined,
    hgvsg: undefined,
  },
];

/**
 * Third set of cell components
 *   - PriorityIndicatorCell
 *   - AnalysisTypeCodeCell (AnalysisTypeCodeCellTooltip)
 *   - RelationshipToProbandCell
 *   - RatingCell
 *   - DocumentSizeCell
 */
export const thirdSetCellColumns = [
  baseCellColumnHelper.accessor(row => row.priority_code, {
    id: 'priority_code',
    cell: info => <PriorityIndicatorCell code={info.getValue()} />,
    header: 'PriorityIndicatorCell',
    size: 124,
    minSize: 124,
  }),
  baseCellColumnHelper.accessor(row => row.case_type, {
    id: 'case_type',
    cell: info => <AnalysisTypeCodeCell code={info.getValue()} />,
    header: () => <TooltipHeader tooltip={<AnalysisTypeCodeCellTooltip />}>AnalysisTypeCodeCell</TooltipHeader>,
    size: 120,
    minSize: 120,
    enableSorting: false,
  }),
  baseCellColumnHelper.accessor(row => row.sample_id, {
    id: 'sample_id',
    cell: info => (
      <RelationshipToProbandCell relationship={info.row.original.relationship_to_proband}>
        <>{info.getValue()}</>
      </RelationshipToProbandCell>
    ),
    header: () => (
      <TooltipHeader tooltip={"In this case, sample_id is used as children. It's optional"}>
        RelationshipProbandCell
      </TooltipHeader>
    ),
  }),
  baseCellColumnHelper.accessor(row => row.review_status_stars, {
    id: 'review_status_stars',
    cell: info => <RatingCell rating={info.getValue()} tooltip={info.row.original.review_status} />,
    header: 'RatingCell',
    minSize: 60,
    maxSize: 150,
    size: 120,
  }),
  baseCellColumnHelper.accessor(row => row.affected_status, {
    id: 'affected_status',
    cell: info => <AffectedStatusCell status={info.getValue()} />,
    header: 'AffectedStatusCell',
    minSize: 60,
    maxSize: 150,
    size: 120,
  }),
  baseCellColumnHelper.accessor(row => row.condition_name, {
    id: 'condition_name',
    cell: info => <ConditionCell conditionId={info.row.original.condition_id} conditionName={info.getValue()} />,
    header: 'ConditionCell',
    minSize: 60,
    maxSize: 150,
    size: 120,
  }),
  baseCellColumnHelper.accessor(row => row.observed_phenotypes, {
    id: 'observed_phenotypes',
    cell: info => {
      const items = ((info.getValue() as Term[]) ?? []).sort((a, b) => {
        const nameA = a.name || '';
        const nameB = b.name || '';
        return nameA.localeCompare(nameB);
      });

      return (
        <DialogListCell
          header={'test'}
          items={items}
          renderItem={item => (
            <AnchorLink
              href={`https://purl.obolibrary.org/obo/${item.id?.replace(':', '_')}`}
              size="xs"
              variant="secondary"
              target="_blank"
            >
              {item.name} <span className="font-mono text-xs text-muted-foreground">({item.id})</span>
            </AnchorLink>
          )}
          visibleCount={2}
        />
      );
    },
    header: 'DialogListCell',
    minSize: 60,
    maxSize: 150,
    size: 120,
  }),
  baseCellColumnHelper.accessor(row => row.size, {
    id: 'size',
    cell: info => <DocumentSizeCell value={info.getValue()} />,
    header: 'DocumentSizeCell',
    size: 124,
    minSize: 124,
  }),
];

export const thirdSetCellData = [
  {
    locus_id: '-7744322778257424381',
    hgvsg: 'NM_000000.1:c.1234A>G',
    chromosome: '5',
    start: 141178734,
    rsnumber: 'rs782180361',
    exomiser_acmg_classification: '',
    exomiser_acpmg_evidence: '',
    relationship_to_proband: 'proband',
    priority_code: 'asap',
    case_type: 'somatic',
    review_status_stars: 1,
    review_status: 'review status 1 stars',
    affected_status: 'affected',
    condition_id: 'HP:12345',
    condition_name: 'Abnormal Delivery',
    observed_phenotypes,
    size: 8,
  },
  {
    locus_id: '-7485572602358923261',
    hgvsg: 'NM_000000.1:c.1234A>G',
    chromosome: '6',
    start: 31356430,
    rsnumber: 'rs753354858',
    priority_code: 'routine',
    case_type: 'germline',
    sample_id: 2,
    relationship_to_proband: 'mother',
    review_status_stars: 2,
    review_status: 'review status 2 stars',
    affected_status: 'affected',
    condition_id: 'HP:32345',
    condition_name: 'Abnormal Delivery',
    observed_phenotypes: observed_phenotypes.slice(0, 5),
    size: 12345,
  },
  {
    locus_id: '-7485572602358923261',
    hgvsg: 'NM_000000.1:c.1234A>G',
    chromosome: '6',
    start: 31356430,
    rsnumber: 'rs753354858',
    priority_code: 'stat',
    case_type: 'germline_family',
    sample_id: 3,
    relationship_to_proband: 'father',
    review_status_stars: 3,
    review_status: 'review status 3 stars',
    affected_status: 'non_affected',
    condition_id: 'HP:32345',
    condition_name: 'Abnormal Delivery',
    observed_phenotypes: observed_phenotypes.slice(0, 2),
    size: 25000000,
  },
  {
    locus_id: '-7485572602358923261',
    hgvsg: 'NM_000000.1:c.1234A>G',
    chromosome: '6',
    start: 31356430,
    rsnumber: 'rs753354858',
    priority_code: 'urgent',
    case_type: 'germline_family',
    sample_id: 4,
    relationship_to_proband: 'sister',
    review_status_stars: 4,
    review_status: 'review status 4 stars',
    affected_status: 'unknown',
    condition_id: 'HP:32345',
    condition_name: 'Abnormal Delivery',
    observed_phenotypes: observed_phenotypes.slice(0, 1),
    size: 5678000000,
  },
  {
    locus_id: '-7485572602358923261',
    hgvsg: 'NM_000000.1:c.1234A>G',
    chromosome: '6',
    start: 31356430,
    rsnumber: 'rs753354858',
    priority_code: 'urgent',
    case_type: 'germline_family',
    sample_id: undefined,
    relationship_to_proband: 'brother',
    review_status_stars: 4,
    review_status: 'review status 4 stars',
    affected_status: 'unknown',
    condition_id: 'HP:32345',
    condition_name: 'Abnormal Delivery',
    observed_phenotypes: observed_phenotypes.slice(0, 1),
    size: 9000000000000,
  },
  {
    locus_id: '-7485572602358923261',
    hgvsg: 'NM_000000.1:c.1234A>G',
    chromosome: '6',
    start: 31356430,
    rsnumber: 'rs753354858',
    priority_code: 'stat',
    case_type: 'germline_family',
    sample_id: undefined,
    relationship_to_proband: 'sibling',
    review_status_stars: 4,
    review_status: 'review status 4 stars',
    affected_status: 'unknown',
    condition_id: 'HP:32345',
    condition_name: 'Abnormal Delivery',
    observed_phenotypes: observed_phenotypes.slice(0, 1),
    size: 90000000000000,
  },
  {
    locus_id: '-7485572602358923261',
    hgvsg: 'NM_000000.1:c.1234A>G',
    chromosome: '6',
    start: 31356430,
    rsnumber: 'rs753354858',
    priority_code: undefined,
    case_type: undefined,
    sample_id: undefined,
    relationship_to_proband: undefined,
    review_status_stars: undefined,
    review_status: undefined,
    condition_id: undefined,
    condition_name: undefined,
    observed_phenotypes: undefined,
    size: undefined,
  },
];

/**
 * First set of application cell components
 *   - InterpretationCell (Variant-Entity/SNV)
 *   - CaseActionsMenuCell (Case-Exploration)
 *   - CNVNameCell (Variant-Entity/CNV)
 *   - ClingenCell (Variant-Entity/CNV)
 *   - CNVIGVCell (Variant-Entity/CNV)
 */
const STORYBOOK_TENANT = 'radiant';
const STORYBOOK_DIAGNOSIS_LAB = 'CHUSJ';

/**
 * Feeds the real permission path — tenant membership, `orgs_by_action` and the case's diagnosis
 * lab — so both states of the cell can be shown side by side.
 */
function WithInterpretPermission({ granted, children }: { granted: boolean; children: ReactNode }) {
  return (
    <TenantContext.Provider
      value={{
        tenant: STORYBOOK_TENANT,
        tenants: [
          {
            code: STORYBOOK_TENANT,
            orgs_by_action: granted ? { can_interpret_variant: [STORYBOOK_DIAGNOSIS_LAB] } : {},
          },
        ],
        setTenant: async () => {},
        refreshPermissions: async () => {},
      }}
    >
      <CaseEntityContext.Provider value={{ diagnosis_lab_code: STORYBOOK_DIAGNOSIS_LAB } as CaseEntity}>
        {children}
      </CaseEntityContext.Provider>
    </TenantContext.Provider>
  );
}

const assignmentCandidates: AvatarUser[] = [
  { id: 'user-1', name: 'Vincent Ferretti', email: 'vincent.ferretti.hsj@ssss.gouv.qc.ca' },
  { id: 'user-2', name: 'Sophie Dubois', email: 'sdubois.hsj@ssss.gouv.qc.ca' },
  { id: 'user-3', name: 'Amélie Lefebvre', email: 'alefebvre.hsj@ssss.gouv.qc.ca' },
];

/**
 * Renders what CaseAssignmentCell renders: the real cell reads the session user from the
 * portal's data router and calls the API, neither of which exists in Storybook.
 */
function AssignmentCellDemo({ canEdit, rowIndex }: { canEdit: boolean; rowIndex: number }) {
  // Cycles through unassigned, one assignee and an overflowing group.
  const [assignees, setAssignees] = useState<AvatarUser[]>(
    [[], [assignmentCandidates[1]], assignmentCandidates][rowIndex % 3],
  );

  return (
    <AssignmentPicker
      candidates={assignmentCandidates}
      assignees={assignees}
      canEdit={canEdit}
      currentUserId="user-1"
      size="xs"
      align="start"
      onApply={setAssignees}
    />
  );
}

export const applicationFirstSetCellColumns = [
  baseCellColumnHelper.accessor(row => row, {
    id: 'case_assignment',
    cell: info => <AssignmentCellDemo canEdit rowIndex={info.row.index} />,
    header: () => (
      <TooltipHeader iconOnly tooltip="CaseAssignmentCell (Case-Exploration)">
        <User className="size-4 text-foreground" />
      </TooltipHeader>
    ),
    size: 80,
    enablePinning: false,
    enableResizing: false,
    enableSorting: false,
  }),
  baseCellColumnHelper.accessor(row => row, {
    id: 'case_assignment_read_only',
    cell: info => <AssignmentCellDemo canEdit={false} rowIndex={info.row.index} />,
    header: 'CaseAssignmentCell (no permission)',
    size: 170,
    enablePinning: false,
    enableResizing: false,
    enableSorting: false,
  }),
  baseCellColumnHelper.accessor(row => row, {
    id: 'hgvsg',
    cell: info => {
      const row = info.row.original as any;
      return <HgvsgCell locusId={row.locus_id} hgvsg={row.hgvsg} />;
    },
    header: 'HgvsgCell',
    size: 150,
  }),
  baseCellColumnHelper.accessor(row => row, {
    id: 'clinical_interpretation',
    cell: info => (
      <WithInterpretPermission granted>
        <InterpretationCell
          locusId={info.getValue().locus_id ?? ''}
          transcriptId={info.getValue().transcript_id}
          hasInterpretation={info.getValue().has_interpretation ?? false}
          patientId={info.getValue().patient_id}
          taskId={info.getValue().task_id ?? 1}
          InterpretationDialog={GermlineInterpretationDialog}
        />
      </WithInterpretPermission>
    ),
    header: 'InterpretationCell (Variant-Entity)',
    size: 180,
    enablePinning: false,
    enableResizing: false,
    enableSorting: false,
  }),
  baseCellColumnHelper.accessor(row => row, {
    id: 'clinical_interpretation_read_only',
    cell: info => (
      <WithInterpretPermission granted={false}>
        <InterpretationCell
          locusId={info.getValue().locus_id ?? ''}
          transcriptId={info.getValue().transcript_id}
          hasInterpretation={info.getValue().has_interpretation ?? false}
          patientId={info.getValue().patient_id}
          taskId={info.getValue().task_id ?? 1}
          InterpretationDialog={GermlineInterpretationDialog}
        />
      </WithInterpretPermission>
    ),
    header: 'InterpretationCell (no permission)',
    size: 170,
    enablePinning: false,
    enableResizing: false,
    enableSorting: false,
  }),
  baseCellColumnHelper.accessor(row => row, {
    id: 'comphet_genes',
    cell: info => {
      const row = info.row.original as any;
      return <ComphetGenesCell genes={row.comphet_genes} locusId={row.locus_id} />;
    },
    header: 'ComphetGenesCell (Variant-Tab/SNV)',
    size: 150,
    enablePinning: false,
    enableResizing: false,
    enableSorting: false,
  }),
  baseCellColumnHelper.accessor(row => row, {
    id: 'cnv_name',
    cell: info => <CNVNameCell occurrence={info.getValue() as any} />,
    header: 'CNVNameCell(Variant-Tab/CNV)',
    size: 150,
    enablePinning: false,
    enableResizing: false,
    enableSorting: false,
  }),
  baseCellColumnHelper.accessor(row => row, {
    id: 'clingen',
    cell: info => <ClingenCell occurrence={info.getValue() as any} />,
    header: 'Clingen (Variant-Tab/CNV)',
    size: 150,
    enablePinning: false,
    enableResizing: false,
    enableSorting: false,
  }),
  baseCellColumnHelper.accessor(row => row.type, {
    id: 'overlap_type_gene_cell',
    cell: info => <OverlapTypeGeneCell type={info.getValue()} />,
    header: 'Clingen (Variant-Tab/CNV)',
    size: 150,
    enablePinning: false,
    enableResizing: false,
    enableSorting: false,
  }),
  baseCellColumnHelper.accessor(row => row, {
    id: 'overlap_type_link_cell',
    cell: info => (
      <OverlappingGeneLinkCell occurrence={info.getValue() as any} fetchGenesOverlap={() => Promise.resolve([])}>
        <>{info.getValue().symbol}</>
      </OverlappingGeneLinkCell>
    ),
    header: 'Clingen (Variant-Tab/CNV)',
    size: 150,
    enablePinning: false,
    enableResizing: false,
    enableSorting: false,
  }),
  baseCellColumnHelper.accessor(row => row, {
    id: 'cnv_igv',
    cell: info => <CNVIGVCell occurrence={info.getValue() as any} hasIGVFiles />,
    header: 'CNVIGVCell (Variant-Tab/CNV)',
    size: 150,
    enablePinning: false,
    enableResizing: false,
    enableSorting: false,
  }),
  baseCellColumnHelper.accessor(row => row, {
    id: 'cnv_igv_no_files',
    cell: info => <CNVIGVCell occurrence={info.getValue() as any} hasIGVFiles={false} />,
    header: 'CNVIGVCell (no IGV files)',
    size: 150,
    enablePinning: false,
    enableResizing: false,
    enableSorting: false,
  }),
  {
    id: 'case-actions-menu',
    cell: CaseActionsMenuCell,
    header: 'CaseActionsMenuCell (Case-Exploration)',
    size: 80,
    maxSize: 80,
    enableResizing: false,
    enablePinning: false,
  },
  {
    id: 'occurrence-actions-menu',
    cell: OccurrenceActionsMenu,
    header: 'OccurrenceActionsMenu (Case-Entity#variant)',
    size: 80,
    maxSize: 80,
    enableResizing: false,
    enablePinning: false,
  },
  baseCellColumnHelper.accessor(row => row.case_id, {
    id: 'UninterpretedCasePreviewCell',
    cell: info => (
      <UninterpretedCasePreviewCell
        caseId={info.getValue() ?? 1}
        patientId={info.row.original.patient_id ?? 1}
        seqId={info.row.original.seq_id ? +info.row.original.seq_id : 1}
      />
    ),
    header: () => (
      <TooltipHeader
        tooltip={"Preview won't work in storybook since mock page doesn't meet the dependencies to make preview works"}
      >
        UninterpretedCasePreviewCell
      </TooltipHeader>
    ),
  }),
] as TableColumnDef<BaseCellMockData, any>[];

export const applicationCellData = [
  {
    locus_id: '-7744322778257424381',
    hgvsg: 'NM_000000.1:c.1234A>G',
    chromosome: '5',
    start: 141178734,
    rsnumber: 'rs782180361',
    exomiser_acmg_classification: '',
    exomiser_acpmg_evidence: '',
    relationship_to_proband: 'proband',
    priority_code: 'asap',
    case_type: 'somatic',
    sample_id: 1,
    review_status_stars: 1,
    review_status: 'review status 1 stars',
    affected_status: 'affected',
    condition_id: 'HP:12345',
    condition_name: 'Abnormal Delivery',
    observed_phenotypes,
    size: 8,
    name: 'DRAGEN:GAIN:chr10:38526737-38528684',
    length: 1,
    symbol: [
      'MIR650',
      'IGLV3-16',
      'IGLV3-9',
      'IGLV4-3',
      'IGLV2-5',
      'IGLVVI-22-1',
      'IGLV2-18',
      'IGLV2-11',
      'IGLJ1',
      'IGLV3-13',
      'IGLV3-7',
      'IGLVI-20',
      'MIR5571',
      'IGLV3-19',
      'IGLV3-12',
      'IGLV3-21',
      'IGLV2-14',
      'IGLV3-1',
      'IGLV3-22',
      'IGLV3-17',
      'IGLV3-6',
      'IGLL5',
      'IGLV3-15',
      'IGLV3-2',
      'IGLV2-8',
      'IGLV3-10',
      'IGLC1',
      'IGLV3-4',
    ],
    case_id: 1,
    patient_id: 1,
    cnv_id: 'cnv-1',
    seq_id: 'seq-1',
    task_id: 1,
    transcript_id: 'NM_000000.1',
    has_interpretation: true,
    comphet_genes: [
      { symbol: 'TTN', nb: 1 },
      { symbol: 'BRCA2', nb: 3 },
      { symbol: 'ABCA4', nb: 1 },
    ],
  },
  {
    locus_id: '-7485572602358923261',
    hgvsg: 'NM_000000.1:c.1234A>G',
    chromosome: '6',
    start: 31356430,
    rsnumber: 'rs753354858',
    priority_code: 'routine',
    case_type: 'germline',
    sample_id: 2,
    relationship_to_proband: 'mother',
    review_status_stars: 2,
    review_status: 'review status 2 stars',
    affected_status: 'affected',
    condition_id: 'HP:32345',
    condition_name: 'Abnormal Delivery',
    observed_phenotypes: observed_phenotypes.slice(0, 5),
    size: 12345,
    name: 'DRAGEN:GAIN:chr10:46514860-46560711',
    type: 'full_gene',
    length: 10,
    symbol: ['MIR650', 'IGLV3-2', 'IGLV2-8', 'IGLV3-10', 'IGLC1', 'IGLV3-4'],
    case_id: 2,
    patient_id: 2,
    cnv_id: 'cnv-2',
    seq_id: 'seq-2',
    task_id: 2,
    transcript_id: 'NM_000000.1',
    has_interpretation: false,
    comphet_genes: [{ symbol: 'CFTR', nb: 2 }],
  },
  {
    locus_id: '-7485572602358923261',
    hgvsg: 'NM_000000.1:c.1234A>G',
    chromosome: '6',
    start: 31356430,
    rsnumber: 'rs753354858',
    priority_code: 'stat',
    case_type: 'germline_family',
    sample_id: 3,
    relationship_to_proband: 'father',
    review_status_stars: 3,
    review_status: 'review status 3 stars',
    affected_status: 'non_affected',
    condition_id: 'HP:32345',
    condition_name: 'Abnormal Delivery',
    observed_phenotypes: observed_phenotypes.slice(0, 2),
    size: 25000000,
    name: 'DRAGEN:GAIN:chr10:89035066-89041642',
    length: 100,
    type: 'full_gene',
    symbol: ['IGLV2-8', 'IGLV3-10', 'IGLC1', 'IGLV3-4'],
    case_id: 3,
    patient_id: 3,
    cnv_id: 'cnv-3',
    seq_id: 'seq-3',
    task_id: 3,
  },
  {
    locus_id: '-7485572602358923261',
    hgvsg: 'NM_000000.1:c.1234A>G',
    chromosome: '6',
    start: 31356430,
    rsnumber: 'rs753354858',
    priority_code: 'urgent',
    case_type: 'germline_family',
    sample_id: 4,
    relationship_to_proband: 'sister',
    review_status_stars: 4,
    review_status: 'review status 4 stars',
    affected_status: 'unknown',
    condition_id: 'HP:32345',
    condition_name: 'Abnormal Delivery',
    observed_phenotypes: observed_phenotypes.slice(0, 1),
    size: 5678000000,
    name: 'DRAGEN:GAIN:chr10:38526737-38528684',
    length: 1000,
    type: 'partial',
    symbol: ['IGLV3-10', 'IGLC1', 'IGLV3-4'],
    case_id: 4,
    patient_id: 4,
    cnv_id: 'cnv-4',
    seq_id: 'seq-4',
    task_id: 4,
  },
  {
    locus_id: '-7485572602358923261',
    hgvsg: 'NM_000000.1:c.1234A>G',
    chromosome: '6',
    start: 31356430,
    rsnumber: 'rs753354858',
    priority_code: 'urgent',
    case_type: 'germline_family',
    sample_id: undefined,
    relationship_to_proband: 'brother',
    review_status_stars: 4,
    review_status: 'review status 4 stars',
    affected_status: 'unknown',
    condition_id: 'HP:32345',
    condition_name: 'Abnormal Delivery',
    observed_phenotypes: observed_phenotypes.slice(0, 1),
    size: 9000000000000,
    name: 'DRAGEN:GAIN:chr11:50136017-50165606',
    length: 10000,
    type: 'partial',
    symbol: ['IGLC1', 'IGLV3-4'],
    case_id: 5,
    patient_id: 5,
    cnv_id: 'cnv-5',
    seq_id: 'seq-5',
    task_id: 5,
  },
  {
    locus_id: '-7485572602358923261',
    hgvsg: 'NM_000000.1:c.1234A>G',
    chromosome: '6',
    start: 31356430,
    rsnumber: 'rs753354858',
    priority_code: 'stat',
    case_type: 'germline_family',
    sample_id: undefined,
    relationship_to_proband: 'sibling',
    review_status_stars: 4,
    review_status: 'review status 4 stars',
    affected_status: 'unknown',
    condition_id: 'HP:32345',
    condition_name: 'Abnormal Delivery',
    observed_phenotypes: observed_phenotypes.slice(0, 1),
    size: 90000000000000,
    name: 'DRAGEN:GAIN:chr11:54543136-54548754',
    length: 100000,
    type: 'full_cnv',
    symbol: ['IGLV3-4'],
    case_id: 6,
    patient_id: 6,
    cnv_id: 'cnv-6',
    seq_id: 'seq-6',
    task_id: 6,
  },
  {
    locus_id: '-7485572602358923261',
    hgvsg: 'NM_000000.1:c.1234A>G',
    chromosome: '6',
    start: 31356430,
    rsnumber: 'rs753354858',
    priority_code: undefined,
    case_type: undefined,
    sample_id: undefined,
    relationship_to_proband: undefined,
    review_status_stars: undefined,
    review_status: undefined,
    condition_id: undefined,
    condition_name: undefined,
    observed_phenotypes: undefined,
    size: undefined,
    name: undefined,
    length: 100000,
    symbol: undefined,
    type: 'full_cnv',
    case_id: undefined,
    patient_id: undefined,
    cnv_id: undefined,
    seq_id: undefined,
  },
];
