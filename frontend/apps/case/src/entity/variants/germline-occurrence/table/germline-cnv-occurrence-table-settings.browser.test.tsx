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

import { defaultGermlineCNVSettings, getGermlineCNVOccurrenceColumns } from './germline-cnv-occurrence-table-settings';

const SETTINGS: ExpectedColumnSetting[] = [
  { id: 'row-info', visible: true, pinnable: false, sortable: false, pinned: 'start' },
  { id: 'igv', visible: true, pinnable: false, sortable: false, pinned: 'start' },
  { id: 'symbol', visible: true, pinnable: true, sortable: false },
  { id: 'cytoband', visible: true, pinnable: true, sortable: false },
  { id: 'nb_snv', visible: true, pinnable: true, sortable: true },
  { id: 'name', visible: true, pinnable: true, sortable: false },
  { id: 'clingen', visible: true, pinnable: true, sortable: false },
  { id: 'exomiser_gene_combined_score', visible: true, pinnable: true, sortable: true },
  { id: 'exomiser_acmg_classification', visible: true, pinnable: true, sortable: true },
  { id: 'exomiser_variant_score', visible: false, pinnable: true, sortable: true },
  { id: 'exomiser_moi', visible: false, pinnable: true, sortable: true },
  { id: 'exomiser_rank', visible: false, pinnable: true, sortable: true },
  { id: 'exomiser_acmg_evidence', visible: false, pinnable: true, sortable: true },
  { id: 'transmission_mode', visible: false, pinnable: true, sortable: false },
  { id: 'parental_origin', visible: false, pinnable: true, sortable: false },
  { id: 'chromosome', visible: true, pinnable: true, sortable: false },
  { id: 'start', visible: true, pinnable: true, sortable: true },
  { id: 'end', visible: true, pinnable: true, sortable: true },
  { id: 'type', visible: true, pinnable: true, sortable: true },
  { id: 'length', visible: true, pinnable: true, sortable: true },
  { id: 'cn', visible: true, pinnable: true, sortable: true },
  { id: 'gnomad_sf', visible: true, pinnable: true, sortable: true },
  { id: 'gnomad_af', visible: false, pinnable: true, sortable: true },
  { id: 'gnomad_ac', visible: false, pinnable: true, sortable: true },
  { id: 'gnomad_sc', visible: false, pinnable: true, sortable: true },
  { id: 'nb_genes', visible: true, pinnable: true, sortable: true },
  { id: 'calls', visible: false, pinnable: true, sortable: false },
  { id: 'filter', visible: false, pinnable: true, sortable: false },
  { id: 'quality', visible: false, pinnable: true, sortable: false },
  { id: 'bc', visible: false, pinnable: true, sortable: true },
  { id: 'pe', visible: false, pinnable: true, sortable: false },
  { id: 'mother_calls', visible: false, pinnable: true, sortable: false },
  { id: 'mother_cn', visible: false, pinnable: true, sortable: true },
  { id: 'mother_bc', visible: false, pinnable: true, sortable: true },
  { id: 'mother_pe', visible: false, pinnable: true, sortable: false },
  { id: 'mother_sm', visible: false, pinnable: true, sortable: true },
  { id: 'mother_name', visible: false, pinnable: true, sortable: false },
  { id: 'father_calls', visible: false, pinnable: true, sortable: false },
  { id: 'father_cn', visible: false, pinnable: true, sortable: true },
  { id: 'father_bc', visible: false, pinnable: true, sortable: true },
  { id: 'father_pe', visible: false, pinnable: true, sortable: false },
  { id: 'father_sm', visible: false, pinnable: true, sortable: true },
  { id: 'father_name', visible: false, pinnable: true, sortable: false },
];

const EN: ExpectedColumnHeader[] = [
  { id: 'symbol', label: 'Genes', tooltip: 'List of genes overlapped by CNV' },
  { id: 'cytoband', label: 'Cytoband' },
  { id: 'nb_snv', label: '# SNVs', tooltip: 'Number of SNVs included in the CNV' },
  { id: 'name', label: 'Variant' },
  { id: 'clingen', label: 'ClinGen' },
  {
    id: 'exomiser_gene_combined_score',
    label: 'Exo.',
    tooltip: 'Exomiser score based on variant properties and patient phenotypes',
  },
  { id: 'exomiser_acmg_classification', label: 'ACMG Exo.', tooltip: 'Exomiser ACMG' },
  {
    id: 'exomiser_variant_score',
    label: 'Exo. V',
    tooltip:
      'Exomiser score based on variant rarity (allele frequency) and predicted pathogenicity, independent of patient phenotypes (0 to 1)',
  },
  { id: 'exomiser_moi', label: 'Exo. M', tooltip: 'Exomiser mode of inheritance' },
  { id: 'exomiser_rank', label: 'Exo. R', tooltip: 'Exomiser rank of the variant' },
  { id: 'exomiser_acmg_evidence', label: 'ACMG Exo. Crit.', tooltip: 'Exomiser ACMG criteria' },
  {
    id: 'transmission_mode',
    label: 'Trans.',
    tooltip:
      'Indicator of the possible relationship between the genetics dominance of the variant and its parental origin',
  },
  { id: 'parental_origin', label: 'Parental Origin', tooltip: 'Parent from whom the variant is inherited' },
  { id: 'chromosome', label: 'Chr', tooltip: 'Chromosome' },
  { id: 'start', label: 'Start' },
  { id: 'end', label: 'End' },
  { id: 'type', label: 'Type' },
  { id: 'length', label: 'Length', tooltip: 'CNV bases length' },
  { id: 'cn', label: 'CN', tooltip: 'Copy Number' },
  { id: 'gnomad_sf', label: 'gnomAD SF', tooltip: 'gnomAD 4.1.0 (Site Frequency)' },
  { id: 'gnomad_af', label: 'gnomAD AF', tooltip: 'gnomAD 4.1.0 (Allele Frequency)' },
  { id: 'gnomad_ac', label: 'gnomAD AC', tooltip: 'gnomAD 4.1.0 (Allele Count)' },
  { id: 'gnomad_sc', label: 'gnomAD SC', tooltip: 'gnomAD 4.1.0 (Site Count)' },
  { id: 'nb_genes', label: '# Genes', tooltip: 'Number of genes overlapped by CNV' },
  { id: 'calls', label: 'GT', tooltip: 'Genotype' },
  { id: 'filter', label: 'Filter' },
  { id: 'quality', label: 'Qual.', tooltip: 'CNV Quality' },
  { id: 'bc', label: 'BC', tooltip: 'Number of bins in the region' },
  { id: 'pe', label: 'PE', tooltip: 'Number of improperly paired end reads at start and stop breakpoints' },
  { id: 'mother_calls', label: 'GT (M)', tooltip: 'Mother genotype' },
  { id: 'mother_cn', label: 'CN (M)', tooltip: 'Mother copy number' },
  { id: 'mother_bc', label: 'BC (M)', tooltip: 'Number of bins in the region (mother)' },
  {
    id: 'mother_pe',
    label: 'PE (M)',
    tooltip: 'Number of improperly paired end reads at start and stop breakpoints (mother)',
  },
  { id: 'mother_sm', label: 'SM (M)', tooltip: 'Linear copy ratio of the segment mean (mother)' },
  { id: 'mother_name', label: 'Variant (M)', tooltip: 'Matching CNV call in the mother (DRAGEN ID)' },
  { id: 'father_calls', label: 'GT (F)', tooltip: 'Father genotype' },
  { id: 'father_cn', label: 'CN (F)', tooltip: 'Father copy number' },
  { id: 'father_bc', label: 'BC (F)', tooltip: 'Number of bins in the region (father)' },
  {
    id: 'father_pe',
    label: 'PE (F)',
    tooltip: 'Number of improperly paired end reads at start and stop breakpoints (father)',
  },
  { id: 'father_sm', label: 'SM (F)', tooltip: 'Linear copy ratio of the segment mean (father)' },
  { id: 'father_name', label: 'Variant (F)', tooltip: 'Matching CNV call in the father (DRAGEN ID)' },
];

const FR: ExpectedColumnHeader[] = [
  { id: 'symbol', label: 'Gènes', tooltip: 'Liste des gènes chevauchant le CNV' },
  { id: 'cytoband', label: 'Cytobande' },
  { id: 'nb_snv', label: '# SNVs', tooltip: 'Nombre de SNVs inclus par le CNV' },
  { id: 'name', label: 'Variant' },
  { id: 'clingen', label: 'ClinGen' },
  {
    id: 'exomiser_gene_combined_score',
    label: 'Exo.',
    tooltip: 'Score Exomiser calculé en fonction des caractéristiques du variant et des phénotypes du patient',
  },
  { id: 'exomiser_acmg_classification', label: 'ACMG Exo.', tooltip: 'ACMG de Exomiser' },
  {
    id: 'exomiser_variant_score',
    label: 'Exo. V',
    tooltip:
      'Score Exomiser calculé en fonction de la rareté du variant (fréquence allélique) et de sa pathogénicité prédite, indépendamment des phénotypes du patient (0 à 1)',
  },
  { id: 'exomiser_moi', label: 'Exo. M', tooltip: 'Mode de transmission Exomiser' },
  { id: 'exomiser_rank', label: 'Exo. R', tooltip: 'Rang Exomiser du variant' },
  { id: 'exomiser_acmg_evidence', label: 'Crit. ACMG Exo.', tooltip: 'Critères ACMG de Exomiser' },
  {
    id: 'transmission_mode',
    label: 'Trans.',
    tooltip:
      'Interprétation potentielle de la dominance génique d’un variant en fonction de son origine parentale et du statut pathologique du patient',
  },
  { id: 'parental_origin', label: 'Origine parentale', tooltip: 'Parent duquel le variant est hérité' },
  { id: 'chromosome', label: 'Chr', tooltip: 'Chromosome' },
  { id: 'start', label: 'Début' },
  { id: 'end', label: 'Fin' },
  { id: 'type', label: 'Type' },
  { id: 'length', label: 'Longueur', tooltip: 'Longueur du CNV en bases' },
  { id: 'cn', label: 'CN', tooltip: 'Nombre de copies' },
  { id: 'gnomad_sf', label: 'gnomAD SF', tooltip: 'gnomAD 4.1.0 (fréquence de site)' },
  { id: 'gnomad_af', label: 'gnomAD AF', tooltip: 'gnomAD 4.1.0 (fréquence allélique)' },
  { id: 'gnomad_ac', label: 'gnomAD AC', tooltip: "gnomAD 4.1.0 (nombre d'allèles)" },
  { id: 'gnomad_sc', label: 'gnomAD SC', tooltip: 'gnomAD 4.1.0 (nombre de sites)' },
  { id: 'nb_genes', label: '# Gènes', tooltip: 'Nombre de gènes chevauchant le CNV' },
  { id: 'calls', label: 'GT', tooltip: 'Génotype' },
  { id: 'filter', label: 'Filtre' },
  { id: 'quality', label: 'Qual.', tooltip: 'Qualité du CNV' },
  { id: 'bc', label: 'BC', tooltip: 'Nombre de bins dans la région' },
  {
    id: 'pe',
    label: 'PE',
    tooltip: 'Nombre de fragments incorrectement appariés au début et à la fin des points de cassure',
  },
  { id: 'mother_calls', label: 'GT (M)', tooltip: 'Génotype de la mère' },
  { id: 'mother_cn', label: 'CN (M)', tooltip: 'Nombre de copies de la mère' },
  { id: 'mother_bc', label: 'BC (M)', tooltip: 'Nombre de bins dans la région (mère)' },
  {
    id: 'mother_pe',
    label: 'PE (M)',
    tooltip: 'Nombre de fragments incorrectement appariés au début et à la fin des points de cassure (mère)',
  },
  {
    id: 'mother_sm',
    label: 'SM (M)',
    tooltip: 'Ratio linéaire du nombre de copies de la moyenne du segment (mère)',
  },
  { id: 'mother_name', label: 'Variant (M)', tooltip: 'Appel CNV correspondant chez la mère (ID DRAGEN)' },
  { id: 'father_calls', label: 'GT (P)', tooltip: 'Génotype du père' },
  { id: 'father_cn', label: 'CN (P)', tooltip: 'Nombre de copies du père' },
  { id: 'father_bc', label: 'BC (P)', tooltip: 'Nombre de bins dans la région (père)' },
  {
    id: 'father_pe',
    label: 'PE (P)',
    tooltip: 'Nombre de fragments incorrectement appariés au début et à la fin des points de cassure (père)',
  },
  {
    id: 'father_sm',
    label: 'SM (P)',
    tooltip: 'Ratio linéaire du nombre de copies de la moyenne du segment (père)',
  },
  { id: 'father_name', label: 'Variant (P)', tooltip: 'Appel CNV correspondant chez le père (ID DRAGEN)' },
];

describe('Germline CNV occurrence table columns', () => {
  it('shows the default columns, in order, pinned by default where expected', async () => {
    const screen = await renderDefaultTable(
      getGermlineCNVOccurrenceColumns({ t: i18n.getFixedT('en') }),
      defaultGermlineCNVSettings,
    );
    await expectDefaultDisplay(screen, SETTINGS);
  }, 30_000);

  it('offers to pin and sort each column and shows its English label and tooltip', async () => {
    const screen = await renderColumnHeaders(
      getGermlineCNVOccurrenceColumns({ t: i18n.getFixedT('en') }),
      defaultGermlineCNVSettings,
    );
    await expectColumnSettings(screen, SETTINGS);
    await expectColumnHeaders(screen, EN);
  }, 60_000);

  it('shows the French label and tooltip of each column', async () => {
    const screen = await renderColumnHeaders(
      getGermlineCNVOccurrenceColumns({ t: i18n.getFixedT('fr') }),
      defaultGermlineCNVSettings,
    );
    await expectColumnHeaders(screen, FR);
  }, 60_000);
});
