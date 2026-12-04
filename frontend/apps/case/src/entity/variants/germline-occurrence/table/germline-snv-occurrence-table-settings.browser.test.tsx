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

import { defaultGermlineSNVSettings, getGermlineSNVOccurrenceColumns } from './germline-snv-occurrence-table-settings';

const SETTINGS: ExpectedColumnSetting[] = [
  { id: 'row-info', visible: true, pinnable: false, sortable: false, pinned: 'start' },
  { id: 'hgvsg', visible: true, pinnable: true, sortable: true, pinned: 'start' },
  { id: 'symbol', visible: true, pinnable: true, sortable: false },
  { id: 'aa_change', visible: true, pinnable: true, sortable: false },
  { id: 'variant_class', visible: true, pinnable: true, sortable: true },
  { id: 'max_impact_score', visible: true, pinnable: true, sortable: true },
  { id: 'is_mane_select', visible: true, pinnable: true, sortable: false },
  { id: 'dbSNP', visible: true, pinnable: true, sortable: false },
  { id: 'omim_inheritance_code', visible: true, pinnable: true, sortable: false },
  { id: 'cmc_tier', visible: false, pinnable: true, sortable: true },
  { id: 'cmc_sample_mutated', visible: false, pinnable: true, sortable: true },
  { id: 'clinvar', visible: true, pinnable: true, sortable: false },
  { id: 'interpretation_classification_counts', visible: true, pinnable: true, sortable: false },
  { id: 'exomiser_gene_combined_score', visible: true, pinnable: true, sortable: true },
  { id: 'exomiser_acmg_classification', visible: true, pinnable: true, sortable: true },
  { id: 'gnomad_v3_af', visible: true, pinnable: true, sortable: true },
  { id: 'germline_pf_wgs', visible: false, pinnable: true, sortable: true },
  { id: 'germline_pf_wxs', visible: false, pinnable: true, sortable: true },
  { id: 'genotype_quality', visible: true, pinnable: true, sortable: true },
  { id: 'zygosity', visible: true, pinnable: true, sortable: false },
  { id: 'comphet_genes', visible: false, pinnable: true, sortable: false },
  { id: 'ad_ratio', visible: true, pinnable: true, sortable: true },
  { id: 'actions', visible: true, pinnable: true, sortable: false, pinned: 'end' },
];

const EN: ExpectedColumnHeader[] = [
  { id: 'hgvsg', label: 'Variant' },
  { id: 'symbol', label: 'Gene' },
  { id: 'aa_change', label: 'AA', tooltip: 'Amino acid change' },
  { id: 'variant_class', label: 'Type' },
  { id: 'max_impact_score', label: 'Consequence', tooltip: 'Most deleterious consequence annotated using VEP' },
  { id: 'is_mane_select', label: 'MANE' },
  { id: 'dbSNP', label: 'dbSNP' },
  {
    id: 'omim_inheritance_code',
    label: 'OMIM',
    tooltip: 'MIM inheritance modes for the gene associated with the most deleterious consequence',
  },
  {
    id: 'cmc_tier',
    label: 'Tier',
    tooltip:
      'CMC Tier. Mutation significance. 1 - high significance, 2 - medium significance, 3 - low significance, Other - No predicted significance (other mutations)',
  },
  {
    id: 'cmc_sample_mutated',
    label: 'CMC',
    tooltip: 'Number of samples in COSMIC with this mutation followed by its ratio',
  },
  { id: 'clinvar', label: 'ClinVar' },
  { id: 'interpretation_classification_counts', label: 'My Network', tooltip: 'My Network interpretations' },
  {
    id: 'exomiser_gene_combined_score',
    label: 'Exo.',
    tooltip: 'Exomiser score based on variant properties and patient phenotypes',
  },
  { id: 'exomiser_acmg_classification', label: 'ACMG Exo.', tooltip: 'Exomiser ACMG' },
  { id: 'gnomad_v3_af', label: 'gnomAD', tooltip: 'gnomAD 4.1.0 Joint (Frequency)' },
  {
    id: 'germline_pf_wgs',
    label: 'Freq. G (WGS)',
    tooltip:
      'Number of germline genomes containing this variant and their frequency across this network. Only occurrences with Filter = PASS and GQ ≥ 20 are taken into account for frequency calculation.',
  },
  {
    id: 'germline_pf_wxs',
    label: 'Freq. G (WXS)',
    tooltip:
      'Number of germline exomes containing this variant and their frequency across this network. Only occurrences with Filter = PASS and GQ ≥ 20 are taken into account for frequency calculation.',
  },
  {
    id: 'genotype_quality',
    label: 'GQ',
    tooltip: 'Genotype quality: only occurrences with GQ ≥ 20 are taken into account for frequency calculation.',
  },
  { id: 'zygosity', label: 'Zyg.', tooltip: 'Zygosity' },
  {
    id: 'comphet_genes',
    label: 'CH',
    tooltip:
      'Compound heterozygous (slivar): only PASS, impactful variants (LoF, Missense, Inframe, Splice Region) heterozygous in the proband with GQ ≥ 20, depth ≥ 6 and allele balance between 0.2 and 0.8 are considered. In trios, exactly one parent must carry the variant and neither may be homozygous.',
  },
  { id: 'ad_ratio', label: 'AD Ratio', tooltip: 'Allele depth ratio ALT/(ALT+REF)' },
];

const FR: ExpectedColumnHeader[] = [
  { id: 'hgvsg', label: 'Variant' },
  { id: 'symbol', label: 'Gène' },
  { id: 'aa_change', label: 'AA', tooltip: 'Substitution acide aminé' },
  { id: 'variant_class', label: 'Type' },
  { id: 'max_impact_score', label: 'Conséquence', tooltip: 'Conséquence la plus délétère annotée avec VEP' },
  { id: 'is_mane_select', label: 'MANE' },
  { id: 'dbSNP', label: 'dbSNP' },
  {
    id: 'omim_inheritance_code',
    label: 'OMIM',
    tooltip: "Modes d'hérédité MIM pour le gène de la conséquence la plus délétère",
  },
  {
    id: 'cmc_tier',
    label: 'Tier',
    tooltip:
      'CMC tier. Signification de la mutation. 1 - haute signification, 2 - signification moyenne, 3 - faible signification, Other - Pas de signification prédite (autres mutations)',
  },
  {
    id: 'cmc_sample_mutated',
    label: 'CMC',
    tooltip: 'Nombre d’échantillons dans COSMIC avec cette mutation suivi de son ratio',
  },
  { id: 'clinvar', label: 'ClinVar' },
  { id: 'interpretation_classification_counts', label: 'Mon réseau', tooltip: 'Interprétations de mon réseau' },
  {
    id: 'exomiser_gene_combined_score',
    label: 'Exo.',
    tooltip: 'Score Exomiser calculé en fonction des caractéristiques du variant et des phénotypes du patient',
  },
  { id: 'exomiser_acmg_classification', label: 'ACMG Exo.', tooltip: 'ACMG de Exomiser' },
  { id: 'gnomad_v3_af', label: 'gnomAD', tooltip: 'gnomAD 4.1.0 Joint (fréquence)' },
  {
    id: 'germline_pf_wgs',
    label: 'Fréq. G (WGS)',
    tooltip:
      'Nombre de génomes germinaux comportant ce variant et la fréquence sur l’ensemble du réseau. Seules les occurrences rencontrant les critères Filtre = PASS et QG ≥ 20 sont considérées pour le calcul des fréquences.',
  },
  {
    id: 'germline_pf_wxs',
    label: 'Fréq. G (WXS)',
    tooltip:
      'Nombre d’exomes germinaux comportant ce variant et la fréquence sur l’ensemble du réseau. Seules les occurrences rencontrant les critères Filtre = PASS et QG ≥ 20 sont considérées pour le calcul des fréquences.',
  },
  {
    id: 'genotype_quality',
    label: 'QG',
    tooltip:
      'Qualité du génotypage : seules les occurrences rencontrant le critère QG ≥ 20 sont considérées pour le calcul des fréquences.',
  },
  { id: 'zygosity', label: 'Zyg.', tooltip: 'Zygosité' },
  {
    id: 'comphet_genes',
    label: 'HC',
    tooltip:
      'Hétérozygotie composite (slivar) : seuls les variants PASS à impact (LoF, Missense, Inframe, Splice Region) hétérozygotes chez le cas index, avec GQ ≥ 20, profondeur ≥ 6 et équilibre allélique entre 0,2 et 0,8, sont pris en compte. Dans les trios, exactement un parent doit porter le variant et aucun ne doit être homozygote.',
  },
  { id: 'ad_ratio', label: 'Ratio PA', tooltip: 'Ratio profondeur allélique ALT/(ALT+REF)' },
];

describe('Germline SNV occurrence table columns', () => {
  it('shows the default columns, in order, pinned by default where expected', async () => {
    const screen = await renderDefaultTable(
      getGermlineSNVOccurrenceColumns({ t: i18n.getFixedT('en') }),
      defaultGermlineSNVSettings,
    );
    await expectDefaultDisplay(screen, SETTINGS);
  }, 30_000);

  it('offers to pin and sort each column and shows its English label and tooltip', async () => {
    const screen = await renderColumnHeaders(
      getGermlineSNVOccurrenceColumns({ t: i18n.getFixedT('en') }),
      defaultGermlineSNVSettings,
    );
    await expectColumnSettings(screen, SETTINGS);
    await expectColumnHeaders(screen, EN);
  }, 30_000);

  it('shows the French label and tooltip of each column', async () => {
    const screen = await renderColumnHeaders(
      getGermlineSNVOccurrenceColumns({ t: i18n.getFixedT('fr') }),
      defaultGermlineSNVSettings,
    );
    await expectColumnHeaders(screen, FR);
  }, 30_000);
});
