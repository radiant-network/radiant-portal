import { describe, it } from 'vitest';

import i18n from '@/components/.storybook/i18n';
import { expectColumnHeaders, type ExpectedColumnHeader, renderColumnHeaders } from '@/components/tests/column-headers';

import { defaultSomaticSNVSettings, getSomaticSNVColumns } from './somatic-snv-table-settings';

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
  { id: 'hotspot', label: 'Hotspot', tooltip: 'Hotspot Cancer' },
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
  { id: 'gnomad_v3_af', label: 'gnomAD', tooltip: 'gnomAD 4.1.0 Joint (Frequency)' },
  {
    id: 'somatic_pf_to_wgs',
    label: 'Freq. TO (WGS)',
    tooltip:
      'Number of tumor-only genomes containing this variant and their frequency across this network. Only occurrences meeting the criterion ALT > 2 are considered for frequency calculation.',
  },
  {
    id: 'somatic_pf_to_wxs',
    label: 'Freq. TO (WXS)',
    tooltip:
      'Number of tumor-only exomes containing this variant and their frequency across this network. Only occurrences meeting the criterion ALT > 2 are considered for frequency calculation.',
  },
  {
    id: 'somatic_pf_tn_wgs',
    label: 'Freq. TN (WGS)',
    tooltip:
      'Number of tumor-normal genomes containing this variant and their frequency across this network. Only occurrences meeting the criterion ALT > 2 are considered for frequency calculation.',
  },
  {
    id: 'somatic_pf_tn_wxs',
    label: 'Freq. TN (WXS)',
    tooltip:
      'Number of tumor-normal exomes containing this variant and their frequency across this network. Only occurrences meeting the criterion ALT > 2 are considered for frequency calculation.',
  },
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
  { id: 'sq', label: 'SQ', tooltip: 'Somatic Quality' },
  { id: 'aq', label: 'AQ', tooltip: 'Systematic noise score (AQ)' },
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
  { id: 'hotspot', label: 'Hotspot', tooltip: 'Hotspot Cancer' },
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
  { id: 'gnomad_v3_af', label: 'gnomAD', tooltip: 'gnomAD 4.1.0 Joint (fréquence)' },
  {
    id: 'somatic_pf_to_wgs',
    label: 'Fréq. TO (WGS)',
    tooltip:
      'Nombre de génomes tumeur seule comportant ce variant et la fréquence sur l’ensemble du réseau. Seules les occurrences rencontrant le critère ALT > 2 sont considérées pour le calcul des fréquences.',
  },
  {
    id: 'somatic_pf_to_wxs',
    label: 'Fréq. TO (WXS)',
    tooltip:
      'Nombre d’exomes tumeur seule comportant ce variant et la fréquence sur l’ensemble du réseau. Seules les occurrences rencontrant le critère ALT > 2 sont considérées pour le calcul des fréquences.',
  },
  {
    id: 'somatic_pf_tn_wgs',
    label: 'Fréq. TN (WGS)',
    tooltip:
      "Nombre de génomes tumeur-normal comportant ce variant et la fréquence sur l'ensemble du réseau. Seules les occurrences rencontrant le critère ALT > 2 sont considérées pour le calcul des fréquences.",
  },
  {
    id: 'somatic_pf_tn_wxs',
    label: 'Fréq. TN (WXS)',
    tooltip:
      "Nombre d’exomes tumeur-normal comportant ce variant et la fréquence sur l'ensemble du réseau. Seules les occurrences rencontrant le critère ALT > 2 sont considérées pour le calcul des fréquences.",
  },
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
  { id: 'sq', label: 'QS', tooltip: 'Qualité somatique' },
  { id: 'aq', label: 'AQ', tooltip: 'Score de bruit systématique (AQ)' },
  { id: 'ad_ratio', label: 'Ratio PA', tooltip: 'Ratio profondeur allélique ALT/(ALT+REF)' },
];

describe('Somatic SNV occurrence table (TO and TN) headers', () => {
  it('shows the English label and tooltip of each column', async () => {
    const screen = await renderColumnHeaders(
      getSomaticSNVColumns({ t: i18n.getFixedT('en') }),
      defaultSomaticSNVSettings,
    );
    await expectColumnHeaders(screen, EN);
  }, 30_000);

  it('shows the French label and tooltip of each column', async () => {
    const screen = await renderColumnHeaders(
      getSomaticSNVColumns({ t: i18n.getFixedT('fr') }),
      defaultSomaticSNVSettings,
    );
    await expectColumnHeaders(screen, FR);
  }, 30_000);
});
