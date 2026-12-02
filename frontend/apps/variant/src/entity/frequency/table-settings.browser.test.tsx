import { describe, it } from 'vitest';

import {
  GetGermlineVariantInternalFrequenciesSequencingTypeEnum,
  GetGermlineVariantInternalFrequenciesSplitEnum,
} from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import {
  expectColumnHeaders,
  expectColumnSettings,
  expectDefaultDisplay,
  type ExpectedColumnHeader,
  type ExpectedColumnSetting,
  renderColumnHeaders,
  renderDefaultTable,
  renderDisplayTableHeaders,
} from '@/components/tests/column-headers';

import { getMyNetworkColumns, getPublicCohortsColumns, myNetworkDefaultSettings } from './table-settings';

const MY_NETWORK_SETTINGS: ExpectedColumnSetting[] = [
  { id: 'split_value_code', visible: true, pinnable: true, sortable: true },
  { id: 'frequencies.pc_all', visible: true, pinnable: true, sortable: true },
  { id: 'frequencies.hom_all', visible: true, pinnable: true, sortable: true },
  { id: 'frequencies.pc_affected', visible: true, pinnable: true, sortable: true },
  { id: 'frequencies.hom_affected', visible: true, pinnable: true, sortable: true },
  { id: 'frequencies.pc_non_affected', visible: true, pinnable: true, sortable: true },
  { id: 'frequencies.hom_non_affected', visible: true, pinnable: true, sortable: true },
];

const MY_NETWORK_EN: ExpectedColumnHeader[] = [
  { id: 'split_value_code', label: 'Primary Condition' },
  {
    id: 'frequencies.pc_all',
    label: 'Frequency',
    tooltip:
      'Number of patients with whole genome sequencing (WGS) carrying this variant / total number of WGS patients in this category.',
  },
  {
    id: 'frequencies.hom_all',
    label: 'Homozygotes',
    tooltip: 'Number of WGS patients in this category who are homozygous for the alternate allele.',
  },
  {
    id: 'frequencies.pc_affected',
    label: 'Frequency',
    tooltip:
      'Number of patients with whole genome sequencing (WGS) carrying this variant / total number of WGS patients in this category.',
  },
  {
    id: 'frequencies.hom_affected',
    label: 'Homozygotes',
    tooltip: 'Number of WGS patients in this category who are homozygous for the alternate allele.',
  },
  {
    id: 'frequencies.pc_non_affected',
    label: 'Frequency',
    tooltip:
      'Number of patients with whole genome sequencing (WGS) carrying this variant / total number of WGS patients in this category.',
  },
  {
    id: 'frequencies.hom_non_affected',
    label: 'Homozygotes',
    tooltip: 'Number of WGS patients in this category who are homozygous for the alternate allele.',
  },
];

const MY_NETWORK_FR: ExpectedColumnHeader[] = [
  { id: 'split_value_code', label: 'Condition principale' },
  {
    id: 'frequencies.pc_all',
    label: 'Fréquence',
    tooltip:
      'Nombre de patients séquencés par génome entier (WGS) porteurs du variant / nombre total de patients WGS dans cette catégorie.',
  },
  {
    id: 'frequencies.hom_all',
    label: 'Homozygotes',
    tooltip: 'Nombre de patients WGS de cette catégorie homozygotes pour l’allèle alternatif.',
  },
  {
    id: 'frequencies.pc_affected',
    label: 'Fréquence',
    tooltip:
      'Nombre de patients séquencés par génome entier (WGS) porteurs du variant / nombre total de patients WGS dans cette catégorie.',
  },
  {
    id: 'frequencies.hom_affected',
    label: 'Homozygotes',
    tooltip: 'Nombre de patients WGS de cette catégorie homozygotes pour l’allèle alternatif.',
  },
  {
    id: 'frequencies.pc_non_affected',
    label: 'Fréquence',
    tooltip:
      'Nombre de patients séquencés par génome entier (WGS) porteurs du variant / nombre total de patients WGS dans cette catégorie.',
  },
  {
    id: 'frequencies.hom_non_affected',
    label: 'Homozygotes',
    tooltip: 'Nombre de patients WGS de cette catégorie homozygotes pour l’allèle alternatif.',
  },
];

describe('My Network table columns (primary condition, WGS)', () => {
  it('shows the default columns, in order, pinned by default where expected', async () => {
    const screen = await renderDefaultTable(
      getMyNetworkColumns(
        i18n.getFixedT('en'),
        GetGermlineVariantInternalFrequenciesSplitEnum.PrimaryCondition,
        GetGermlineVariantInternalFrequenciesSequencingTypeEnum.Wgs,
      ),
      myNetworkDefaultSettings,
    );
    await expectDefaultDisplay(screen, MY_NETWORK_SETTINGS);
  }, 30_000);

  it('offers to pin and sort each column and shows its English label and tooltip', async () => {
    const screen = await renderColumnHeaders(
      getMyNetworkColumns(
        i18n.getFixedT('en'),
        GetGermlineVariantInternalFrequenciesSplitEnum.PrimaryCondition,
        GetGermlineVariantInternalFrequenciesSequencingTypeEnum.Wgs,
      ),
      myNetworkDefaultSettings,
    );
    await expectColumnSettings(screen, MY_NETWORK_SETTINGS);
    await expectColumnHeaders(screen, MY_NETWORK_EN);
  }, 30_000);

  it('shows the French label and tooltip of each column', async () => {
    const screen = await renderColumnHeaders(
      getMyNetworkColumns(
        i18n.getFixedT('fr'),
        GetGermlineVariantInternalFrequenciesSplitEnum.PrimaryCondition,
        GetGermlineVariantInternalFrequenciesSequencingTypeEnum.Wgs,
      ),
      myNetworkDefaultSettings,
    );
    await expectColumnHeaders(screen, MY_NETWORK_FR);
  }, 30_000);
});

const PUBLIC_COHORTS_SETTINGS: ExpectedColumnSetting[] = [
  { id: 'cohort', visible: true, pinnable: false, sortable: false },
  { id: 'ac', visible: true, pinnable: false, sortable: false },
  { id: 'an', visible: true, pinnable: false, sortable: false },
  { id: 'hom', visible: true, pinnable: false, sortable: false },
  { id: 'af', visible: true, pinnable: false, sortable: false },
];

const PUBLIC_COHORTS_EN: ExpectedColumnHeader[] = [
  { id: 'cohort', label: 'Cohort' },
  { id: 'ac', label: '# ALT Alleles', tooltip: 'Number of alternative alleles' },
  { id: 'an', label: '# Alleles (ALT + REF)', tooltip: 'Number of alternative alleles + reference alleles' },
  { id: 'hom', label: '# Homo', tooltip: 'Number of homozygote variants' },
  { id: 'af', label: 'Frequency', tooltip: 'Allele Frequency' },
];

const PUBLIC_COHORTS_FR: ExpectedColumnHeader[] = [
  { id: 'cohort', label: 'Cohorte' },
  { id: 'ac', label: '# Allèles alternatives', tooltip: "Nombre d'allèles alternatives" },
  { id: 'an', label: '# Allèles (ALT + REF)', tooltip: 'Nombre d’allèles alternatives + allèles références' },
  { id: 'hom', label: '# Homo', tooltip: 'Nombre de variants homozygotes' },
  { id: 'af', label: 'Fréquence', tooltip: 'Fréquence allélique' },
];

describe('Public cohorts table columns', () => {
  it('shows every column, none pinned, with no pin or sort action, and the English label and tooltip of each', async () => {
    const screen = await renderDisplayTableHeaders(getPublicCohortsColumns(i18n.getFixedT('en')));
    await expectDefaultDisplay(screen, PUBLIC_COHORTS_SETTINGS);
    await expectColumnSettings(screen, PUBLIC_COHORTS_SETTINGS);
    await expectColumnHeaders(screen, PUBLIC_COHORTS_EN);
  }, 30_000);

  it('shows the French label and tooltip of each column', async () => {
    const screen = await renderDisplayTableHeaders(getPublicCohortsColumns(i18n.getFixedT('fr')));
    await expectColumnHeaders(screen, PUBLIC_COHORTS_FR);
  }, 30_000);
});
