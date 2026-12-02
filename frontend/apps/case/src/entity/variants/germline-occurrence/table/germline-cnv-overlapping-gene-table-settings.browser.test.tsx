import { describe, it } from 'vitest';

import i18n from '@/components/.storybook/i18n';
import {
  expectColumnHeaders,
  expectColumnSettings,
  expectDefaultDisplay,
  type ExpectedColumnHeader,
  type ExpectedColumnSetting,
  renderColumnHeaders,
  renderDefaultTable,
} from '@/components/tests/column-headers';

import {
  defaultCNVOverlappingGenesSettings,
  getCNVOverlappingGenesColumns,
} from './germline-cnv-overlapping-gene-table-settings';

const SETTINGS: ExpectedColumnSetting[] = [
  { id: 'symbol', visible: true, pinnable: false, sortable: false },
  { id: 'refseq_transcript_id', visible: true, pinnable: false, sortable: false },
  { id: 'cytoband', visible: true, pinnable: false, sortable: false },
  { id: 'clingen', visible: true, pinnable: false, sortable: false },
  { id: 'gene_length', visible: true, pinnable: false, sortable: true },
  { id: 'nb_overlap_bases', visible: true, pinnable: false, sortable: true },
  { id: 'nb_exons', visible: true, pinnable: false, sortable: true },
  { id: 'overlapping_gene_percent', visible: true, pinnable: false, sortable: true },
  { id: 'overlapping_cnv_percent', visible: true, pinnable: false, sortable: true },
  { id: 'overlap_type', visible: true, pinnable: false, sortable: true },
];

const EN: ExpectedColumnHeader[] = [
  { id: 'symbol', label: 'Gene' },
  { id: 'refseq_transcript_id', label: 'RefSeq', tooltip: 'MANE Select RefSeq transcript of the gene' },
  { id: 'cytoband', label: 'Cytoband' },
  { id: 'clingen', label: 'ClinGen' },
  { id: 'gene_length', label: 'Length', tooltip: 'Gene base length' },
  { id: 'nb_overlap_bases', label: '# Bases', tooltip: 'Overlap in bases' },
  {
    id: 'nb_exons',
    label: '# Exons',
    tooltip: 'Overlapped exons of the reference transcript (MANE Select, or Ensembl canonical when the gene has none)',
  },
  { id: 'overlapping_gene_percent', label: '% Gene', tooltip: '% overlapped gene length' },
  { id: 'overlapping_cnv_percent', label: '% CNV', tooltip: '% overlapped CNV length' },
  { id: 'overlap_type', label: 'Type', tooltip: 'Gene and CNV overlapping type' },
];

const FR: ExpectedColumnHeader[] = [
  { id: 'symbol', label: 'Gène' },
  { id: 'refseq_transcript_id', label: 'RefSeq', tooltip: 'Transcrit RefSeq MANE Select du gène' },
  { id: 'cytoband', label: 'Cytobande' },
  { id: 'clingen', label: 'ClinGen' },
  { id: 'gene_length', label: 'Longueur du gène', tooltip: 'Longueur du gène en bases' },
  { id: 'nb_overlap_bases', label: '# Bases', tooltip: 'Chevauchement en bases' },
  {
    id: 'nb_exons',
    label: '# Exons',
    tooltip: 'Exons chevauchés du transcrit de référence (MANE Select ou canonique Ensembl si le gène n’en a pas)',
  },
  { id: 'overlapping_gene_percent', label: '% Gène', tooltip: '% de la longueur du gène chevauché' },
  { id: 'overlapping_cnv_percent', label: '% CNV', tooltip: '% de la longueur du CNV chevauché' },
  { id: 'overlap_type', label: 'Type', tooltip: 'Type de chevauchement entre le gène et le CNV' },
];

describe('CNV overlapping genes table columns', () => {
  it('shows the default columns, in order, pinned by default where expected', async () => {
    const screen = await renderDefaultTable(
      getCNVOverlappingGenesColumns(i18n.getFixedT('en')),
      defaultCNVOverlappingGenesSettings,
    );
    await expectDefaultDisplay(screen, SETTINGS);
  }, 30_000);

  it('offers to pin and sort each column and shows its English label and tooltip', async () => {
    const screen = await renderColumnHeaders(
      getCNVOverlappingGenesColumns(i18n.getFixedT('en')),
      defaultCNVOverlappingGenesSettings,
    );
    await expectColumnSettings(screen, SETTINGS);
    await expectColumnHeaders(screen, EN);
  }, 30_000);

  it('shows the French label and tooltip of each column', async () => {
    const screen = await renderColumnHeaders(
      getCNVOverlappingGenesColumns(i18n.getFixedT('fr')),
      defaultCNVOverlappingGenesSettings,
    );
    await expectColumnHeaders(screen, FR);
  }, 30_000);
});
