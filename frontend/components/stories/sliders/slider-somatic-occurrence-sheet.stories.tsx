import { BrowserRouter } from 'react-router';
import type { Meta, StoryObj } from '@storybook/react';
import { http } from 'msw';
import { mocked } from 'storybook/test';

import type { SomaticSNVOccurrence } from '@/api/api';
import { SomaticOccurrenceSheetContent } from '@/apps/case/src/entity/variants/somatic-occurrence/sliders/slider-somatic-occurrence-sheet';
import SliderSheet from '@/components/base/slider/slider-sheet';
import { useCaseIdFromParam, useSeqIdFromSearchParam } from '@/utils/helper';

import { caseEntityApi, httpCaseSomaticEntityApi } from '../api/api-case';
import { httpSomaticOccurrenceExpandResponse, occurrenceSomaticExpandApi } from '../api/api-occurrence';

const occurrenceMock = {
  locus_id: '-8932383132192079872',
  seq_id: 1011,
  task_id: 1018,
  has_interpretation: false,
  has_note: false,
  hgvsg: 'chr1:g.10276319A>G',
  symbol: 'KIF1B',
  aa_change: '',
  variant_class: 'SNV',
  vep_impact: 'HIGH',
  picked_consequences: ['splice_acceptor_variant'],
  is_mane_select: false,
  is_mane_plus: false,
  is_canonical: true,
  rsnumber: '',
  omim_inheritance_code: ['AD', 'Smu'],
  hotspot: true,
  clinvar: [],
  gnomad_af: 0,
  gnomad_v3_af: 0,
  germline_pf_wgs: 6,
  germline_pc_wgs: 10,
  somatic_pf_tn_wgs: 7,
  somatic_pc_tn_wgs: 11,
  somatic_pf_to_wgs: 4,
  somatic_pc_to_wgs: 9,
  sq: 41.2,
  aq: 8.7,
  chromosome: '1',
  start: 10276319,
  end: 10276319,
  reference: 'A',
  alternate: 'G',
  cmc_sample_mutated: 3,
  cmc_sample_ratio: 0.0000693,
  cmc_tier: '1',
  cmc_mutation_url: 'https://cancer.sanger.ac.uk/cosmic/search?q=COSV1000',
} as SomaticSNVOccurrence;

const meta = {
  title: 'Features/Sliders/Somatic Occurrence',
  component: SomaticOccurrenceSheetContent,
  beforeEach: async () => {
    mocked(useCaseIdFromParam).mockReturnValue(1);
    mocked(useSeqIdFromSearchParam).mockReturnValue(1);
  },
  args: {
    occurrence: occurrenceMock,
    onPrevious: () => {
      console.warn('onPrevious');
    },
    onNext: () => {
      console.warn('onNext');
    },
    hasPrevious: false,
    hasNext: false,
    patientSelected: {
      seq_id: 1,
      patient_id: 1,
      relationship_to_proband: 'proband',
      sample_id: 1,
      sample_submitter_id: 'S11111',
      sample_type_code: 'dna',
      affected_status_code: 'affected',
      histology_code: 'normal',
      experimental_strategy_code: 'wgs',
      status_code: 'completed',
      updated_on: '2021-10-12T13:08:00Z',
      has_variants: true,
      has_snv: true,
      has_cnv: false,
    },
  },
  decorators: [
    Story => (
      <BrowserRouter>
        <Story />
      </BrowserRouter>
    ),
  ],
} satisfies Meta<typeof SomaticOccurrenceSheetContent>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get(occurrenceSomaticExpandApi, httpSomaticOccurrenceExpandResponse),
        http.get(caseEntityApi, httpCaseSomaticEntityApi),
      ],
    },
  },
  args: {},
  render: args => (
    <SliderSheet open>
      <SomaticOccurrenceSheetContent {...args} />
    </SliderSheet>
  ),
};
