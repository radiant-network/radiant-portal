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

import { defaultSomaticCNVSettings, getSomaticCNVOccurrenceColumns } from './somatic-cnv-occurrence-table-settings';

const SETTINGS: ExpectedColumnSetting[] = [
  { id: 'row-info', visible: true, pinnable: false, sortable: false, pinned: 'start' },
  { id: 'symbol', visible: true, pinnable: true, sortable: false },
  { id: 'cytoband', visible: true, pinnable: true, sortable: false },
  { id: 'nb_snv', visible: true, pinnable: true, sortable: true },
  { id: 'name', visible: true, pinnable: true, sortable: false },
  { id: 'clingen', visible: true, pinnable: true, sortable: false },
  { id: 'chromosome', visible: true, pinnable: true, sortable: false },
  { id: 'start', visible: true, pinnable: true, sortable: true },
  { id: 'end', visible: true, pinnable: true, sortable: true },
  { id: 'type', visible: true, pinnable: true, sortable: true },
  { id: 'length', visible: true, pinnable: true, sortable: true },
  { id: 'cn', visible: true, pinnable: true, sortable: true },
  { id: 'cnf', visible: true, pinnable: true, sortable: true },
  { id: 'cnq', visible: false, pinnable: true, sortable: true },
  { id: 'mcn', visible: false, pinnable: true, sortable: true },
  { id: 'mcnf', visible: false, pinnable: true, sortable: true },
  { id: 'mcnq', visible: false, pinnable: true, sortable: true },
  { id: 'maf', visible: true, pinnable: true, sortable: true },
  { id: 'sd', visible: false, pinnable: true, sortable: true },
  { id: 'ascn_as', visible: false, pinnable: true, sortable: true },
  { id: 'somatic_pf_to_wgs', visible: true, pinnable: true, sortable: false },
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
];

const EN: ExpectedColumnHeader[] = [
  { id: 'symbol', label: 'Genes', tooltip: 'List of genes overlapped by CNV' },
  { id: 'cytoband', label: 'Cytoband' },
  { id: 'nb_snv', label: '# SNVs', tooltip: 'Number of SNVs included in the CNV' },
  { id: 'name', label: 'Variant' },
  { id: 'clingen', label: 'ClinGen' },
  { id: 'chromosome', label: 'Chr', tooltip: 'Chromosome' },
  { id: 'start', label: 'Start' },
  { id: 'end', label: 'End' },
  { id: 'type', label: 'Type' },
  { id: 'length', label: 'Length', tooltip: 'CNV bases length' },
  { id: 'cn', label: 'CN', tooltip: 'Copy Number' },
  { id: 'cnf', label: 'CNF', tooltip: 'Copy Number Fractional' },
  { id: 'cnq', label: 'CNQ', tooltip: 'Copy Number Quality' },
  { id: 'mcn', label: 'MCN', tooltip: 'Minor Copy Number' },
  { id: 'mcnf', label: 'MCNF', tooltip: 'Minor Copy Number Fractional' },
  { id: 'mcnq', label: 'MCNQ', tooltip: 'Minor Copy Number Quality' },
  { id: 'maf', label: 'MAF', tooltip: 'Minor Allele Frequency' },
  { id: 'sd', label: 'SD', tooltip: 'Standard Deviation' },
  { id: 'ascn_as', label: 'ASCN', tooltip: 'Allele-Specific Copy Number' },
  {
    id: 'somatic_pf_to_wgs',
    label: 'Freq. TO (WGS)',
    tooltip: 'Number of tumor-only samples carrying this CNV and their frequency across this network.',
  },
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
];

const FR: ExpectedColumnHeader[] = [
  { id: 'symbol', label: 'Gènes', tooltip: 'Liste des gènes chevauchant le CNV' },
  { id: 'cytoband', label: 'Cytobande' },
  { id: 'nb_snv', label: '# SNVs', tooltip: 'Nombre de SNVs inclus par le CNV' },
  { id: 'name', label: 'Variant' },
  { id: 'clingen', label: 'ClinGen' },
  { id: 'chromosome', label: 'Chr', tooltip: 'Chromosome' },
  { id: 'start', label: 'Début' },
  { id: 'end', label: 'Fin' },
  { id: 'type', label: 'Type' },
  { id: 'length', label: 'Longueur', tooltip: 'Longueur du CNV en bases' },
  { id: 'cn', label: 'CN', tooltip: 'Nombre de copies' },
  { id: 'cnf', label: 'CNF', tooltip: 'Nombre de copies fractionnaire' },
  { id: 'cnq', label: 'CNQ', tooltip: 'Qualité du nombre de copies' },
  { id: 'mcn', label: 'MCN', tooltip: 'Nombre de copies mineur' },
  { id: 'mcnf', label: 'MCNF', tooltip: 'Nombre de copies mineur fractionnaire' },
  { id: 'mcnq', label: 'MCNQ', tooltip: 'Qualité du nombre de copies mineur' },
  { id: 'maf', label: 'MAF', tooltip: 'Fréquence de l’allèle mineur' },
  { id: 'sd', label: 'SD', tooltip: 'Écart-type' },
  { id: 'ascn_as', label: 'ASCN', tooltip: 'Nombre de copies spécifique à l’allèle' },
  {
    id: 'somatic_pf_to_wgs',
    label: 'Fréq. TO (WGS)',
    tooltip: 'Nombre d’échantillons tumeur seule porteurs de ce CNV et leur fréquence dans le réseau.',
  },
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
];

describe('Somatic CNV occurrence table columns', () => {
  it('shows the default columns, in order, pinned by default where expected', async () => {
    const screen = await renderDefaultTable(
      getSomaticCNVOccurrenceColumns({ t: i18n.getFixedT('en') }),
      defaultSomaticCNVSettings,
    );
    await expectDefaultDisplay(screen, SETTINGS);
  }, 30_000);

  it('offers to pin and sort each column and shows its English label and tooltip', async () => {
    const screen = await renderColumnHeaders(
      getSomaticCNVOccurrenceColumns({ t: i18n.getFixedT('en') }),
      defaultSomaticCNVSettings,
    );
    await expectColumnSettings(screen, SETTINGS);
    await expectColumnHeaders(screen, EN);
  }, 30_000);

  it('shows the French label and tooltip of each column', async () => {
    const screen = await renderColumnHeaders(
      getSomaticCNVOccurrenceColumns({ t: i18n.getFixedT('fr') }),
      defaultSomaticCNVSettings,
    );
    await expectColumnHeaders(screen, FR);
  }, 30_000);
});
