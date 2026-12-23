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

import { getUninterpretedCasesColumns, uninterpretedCasesDefaultSettings } from './uninterpreted-cases-table-settings';

const SETTINGS: ExpectedColumnSetting[] = [
  { id: 'case_id', visible: true, pinnable: true, sortable: true },
  { id: 'relationship_to_proband_code', visible: true, pinnable: true, sortable: true },
  { id: 'affected_status', visible: true, pinnable: true, sortable: false },
  { id: 'observed_phenotypes', visible: true, pinnable: true, sortable: false },
  { id: 'filter_is_pass', visible: true, pinnable: true, sortable: false },
  { id: 'zygosity', visible: true, pinnable: true, sortable: false },
  { id: 'transmission_mode', visible: true, pinnable: true, sortable: false },
  { id: 'diagnosis_lab_code', visible: true, pinnable: true, sortable: false },
  { id: 'submitter_sample_id', visible: true, pinnable: true, sortable: false },
  { id: 'updated_on', visible: true, pinnable: true, sortable: false },
  { id: 'primary_condition_id', visible: false, pinnable: true, sortable: false },
  { id: 'analysis_catalog_code', visible: false, pinnable: true, sortable: false },
  { id: 'info_qd', visible: false, pinnable: true, sortable: false },
  { id: 'genotype_quality', visible: false, pinnable: true, sortable: false },
  { id: 'ad_alt', visible: false, pinnable: true, sortable: false },
  { id: 'ad_total', visible: false, pinnable: true, sortable: false },
  { id: 'ad_ratio', visible: false, pinnable: true, sortable: false },
  { id: 'patient_id', visible: false, pinnable: true, sortable: false },
  { id: 'sex_code', visible: false, pinnable: true, sortable: false },
  { id: 'actions', visible: true, pinnable: true, sortable: false, pinned: 'end' },
];

const EN: ExpectedColumnHeader[] = [
  { id: 'case_id', label: 'Case', tooltip: 'Case and sequencing IDs' },
  { id: 'relationship_to_proband_code', label: 'Relationship' },
  { id: 'affected_status', label: 'Aff. Status', tooltip: 'Affected status' },
  { id: 'observed_phenotypes', label: 'Phenotype (HPO)' },
  { id: 'filter_is_pass', label: 'Filter' },
  { id: 'zygosity', label: 'Zygosity' },
  { id: 'transmission_mode', label: 'Transmission' },
  { id: 'diagnosis_lab_code', label: 'Diag. Lab', tooltip: 'Molecular diagnostic laboratory' },
  { id: 'submitter_sample_id', label: 'Sample' },
  { id: 'updated_on', label: 'Date', tooltip: 'Date of last case modification (yyyy-mm-dd)' },
  { id: 'primary_condition_id', label: 'Primary Condition' },
  { id: 'analysis_catalog_code', label: 'Analysis' },
  { id: 'info_qd', label: 'QD', tooltip: 'Quality Depth' },
  { id: 'genotype_quality', label: 'GQ', tooltip: 'Genotype Quality' },
  { id: 'ad_alt', label: 'ALT', tooltip: 'Allele Depth ALT' },
  { id: 'ad_total', label: 'ALT + REF', tooltip: 'Total Depth ALT + REF' },
  { id: 'ad_ratio', label: 'ALT / (ALT + REF)', tooltip: 'Allelic Ratio ALT/(ALT+REF)' },
  { id: 'patient_id', label: 'Patient' },
  { id: 'sex_code', label: 'Sex' },
  { id: 'actions', label: '' },
];

const FR: ExpectedColumnHeader[] = [
  { id: 'case_id', label: 'Cas', tooltip: 'ID du cas et du séquençage' },
  { id: 'relationship_to_proband_code', label: 'Relation' },
  { id: 'affected_status', label: 'Statut att.', tooltip: "Statut d'atteinte" },
  { id: 'observed_phenotypes', label: 'Phénotype (HPO)' },
  { id: 'filter_is_pass', label: 'Filtre' },
  { id: 'zygosity', label: 'Zygosité' },
  { id: 'transmission_mode', label: 'Transmission' },
  { id: 'diagnosis_lab_code', label: 'Lab. de diag.', tooltip: 'Laboratoire de diagnostic moléculaire' },
  { id: 'submitter_sample_id', label: 'Échantillon' },
  { id: 'updated_on', label: 'Date', tooltip: 'Date de la dernière modification du cas (aaaa-mm-jj)' },
  { id: 'primary_condition_id', label: 'Condition principale' },
  { id: 'analysis_catalog_code', label: 'Analyse' },
  { id: 'info_qd', label: 'QP', tooltip: 'Qualité de profondeur' },
  { id: 'genotype_quality', label: 'QG', tooltip: 'Qualité du génotypage' },
  { id: 'ad_alt', label: 'ALT', tooltip: 'Profondeur allélique ALT' },
  { id: 'ad_total', label: 'ALT + REF', tooltip: 'Profondeur totale ALT + REF' },
  { id: 'ad_ratio', label: 'ALT / (ALT + REF)', tooltip: 'Ratio allélique ALT/(ALT+REF)' },
  { id: 'patient_id', label: 'Patient' },
  { id: 'sex_code', label: 'Sexe' },
  { id: 'actions', label: '' },
];

describe('Uninterpreted cases table columns', () => {
  it('shows the default columns, in order, pinned by default where expected', async () => {
    const screen = await renderDefaultTable(
      getUninterpretedCasesColumns(i18n.getFixedT('en')),
      uninterpretedCasesDefaultSettings,
    );
    await expectDefaultDisplay(screen, SETTINGS);
  }, 30_000);

  it('offers to pin and sort each column and shows its English label and tooltip', async () => {
    const screen = await renderColumnHeaders(
      getUninterpretedCasesColumns(i18n.getFixedT('en')),
      uninterpretedCasesDefaultSettings,
    );
    await expectColumnSettings(screen, SETTINGS);
    await expectColumnHeaders(screen, EN);
  }, 30_000);

  it('shows the French label and tooltip of each column', async () => {
    const screen = await renderColumnHeaders(
      getUninterpretedCasesColumns(i18n.getFixedT('fr')),
      uninterpretedCasesDefaultSettings,
    );
    await expectColumnHeaders(screen, FR);
  }, 30_000);
});
