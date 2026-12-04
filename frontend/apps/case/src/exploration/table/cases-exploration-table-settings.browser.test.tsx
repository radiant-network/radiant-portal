import { describe, expect, it } from 'vitest';

import type { CaseResult } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import DisplayTable from '@/components/base/data-table/display-table';
import type { PortalConfig } from '@/components/cores/applications-config';
import {
  expectColumnHeaders,
  expectColumnSettings,
  expectDefaultDisplay,
  type ExpectedColumnHeader,
  type ExpectedColumnSetting,
  renderColumnHeaders,
  renderDefaultTable,
} from '@/components/tests/column-headers';
import { renderWithProviders } from '@/components/tests/render-with-providers';

import { defaultSettings, getCaseExplorationColumns } from './cases-exploration-table-settings';

const SETTINGS: ExpectedColumnSetting[] = [
  { id: 'assignees', visible: true, pinnable: true, sortable: false },
  { id: 'case_id', visible: true, pinnable: true, sortable: true },
  { id: 'proband_id', visible: false, pinnable: true, sortable: true },
  { id: 'submitter_proband_id', visible: true, pinnable: true, sortable: true },
  { id: 'proband_first_name', visible: false, pinnable: true, sortable: true },
  { id: 'proband_last_name', visible: false, pinnable: true, sortable: true },
  { id: 'proband_life_status_code', visible: false, pinnable: true, sortable: true },
  { id: 'case_category_code', visible: false, pinnable: true, sortable: true },
  { id: 'proband_jhn', visible: false, pinnable: true, sortable: true },
  { id: 'priority_code', visible: true, pinnable: true, sortable: true },
  { id: 'status_code', visible: true, pinnable: true, sortable: true },
  { id: 'case_type', visible: true, pinnable: true, sortable: false },
  { id: 'analysis_catalog_code', visible: true, pinnable: true, sortable: true },
  { id: 'primary_condition_id', visible: false, pinnable: true, sortable: false },
  { id: 'panel_code', visible: false, pinnable: true, sortable: true },
  { id: 'ordering_organization_code', visible: true, pinnable: true, sortable: true },
  { id: 'proband_submitter_sample_ids', visible: true, pinnable: true, sortable: false },
  { id: 'run_names', visible: false, pinnable: true, sortable: false },
  { id: 'project_code', visible: false, pinnable: true, sortable: true },
  { id: 'created_on', visible: false, pinnable: true, sortable: true },
  { id: 'updated_on', visible: true, pinnable: true, sortable: true },
  { id: 'prescriber', visible: false, pinnable: true, sortable: true },
  { id: 'diagnosis_lab_code', visible: false, pinnable: true, sortable: true },
  { id: 'organization_code', visible: false, pinnable: true, sortable: false },
  { id: 'actions', visible: true, pinnable: true, sortable: false, pinned: 'end' },
];

const EN: ExpectedColumnHeader[] = [
  { id: 'assignees', label: '', tooltip: 'Case assignment' },
  { id: 'case_id', label: 'Case' },
  { id: 'proband_id', label: 'Patient' },
  { id: 'submitter_proband_id', label: 'MRN', tooltip: "Patient's medical record number" },
  { id: 'proband_first_name', label: 'First Name' },
  { id: 'proband_last_name', label: 'Last Name' },
  { id: 'proband_life_status_code', label: 'Vital Status' },
  { id: 'case_category_code', label: 'Pre/Postnatal' },
  { id: 'proband_jhn', label: 'JHN' },
  { id: 'priority_code', label: 'Priority' },
  { id: 'status_code', label: 'Status' },
  { id: 'case_type', label: 'Type', tooltip: 'SomaticGermline soloGermline family' },
  { id: 'analysis_catalog_code', label: 'Analysis' },
  { id: 'primary_condition_id', label: 'Primary Condition' },
  { id: 'panel_code', label: 'Panel' },
  { id: 'ordering_organization_code', label: 'Req. By', tooltip: 'Requested by' },
  {
    id: 'proband_submitter_sample_ids',
    label: 'Sample',
    tooltip: "Proband's sample ID (tumor sample for somatic cases)",
  },
  { id: 'run_names', label: 'Run', tooltip: "Run ID for the proband's sample" },
  { id: 'project_code', label: 'Project' },
  { id: 'created_on', label: 'Created On', tooltip: 'Date of case creation (yyyy-mm-dd)' },
  { id: 'updated_on', label: 'Updated', tooltip: 'Date of last case modification (yyyy-mm-dd)' },
  { id: 'prescriber', label: 'Prescriber', tooltip: 'Prescribing doctor' },
  { id: 'diagnosis_lab_code', label: 'Diagnostic Lab', tooltip: 'Molecular diagnostic laboratory' },
  { id: 'organization_code', label: 'Managing Org.', tooltip: 'Organization managing the patient’s file' },
  { id: 'actions', label: '' },
];

const FR: ExpectedColumnHeader[] = [
  { id: 'assignees', label: '', tooltip: 'Assignation du cas' },
  { id: 'case_id', label: 'Cas' },
  { id: 'proband_id', label: 'Patient' },
  { id: 'submitter_proband_id', label: 'Dossier', tooltip: 'Numéro de dossier médicale du patient' },
  { id: 'proband_first_name', label: 'Prénom' },
  { id: 'proband_last_name', label: 'Nom de famille' },
  { id: 'proband_life_status_code', label: 'Statut vital' },
  { id: 'case_category_code', label: 'Pré/Postnatal' },
  { id: 'proband_jhn', label: 'RAMQ' },
  { id: 'priority_code', label: 'Priorité' },
  { id: 'status_code', label: 'Statut' },
  { id: 'case_type', label: 'Type de cas', tooltip: 'SomaticGermline soloGermline family' },
  { id: 'analysis_catalog_code', label: 'Analyse' },
  { id: 'primary_condition_id', label: 'Condition principale' },
  { id: 'panel_code', label: 'Panel' },
  { id: 'ordering_organization_code', label: 'Req. par', tooltip: 'Requête faite par' },
  {
    id: 'proband_submitter_sample_ids',
    label: 'Échantillon',
    tooltip: "Identifiant d'échantillon du cas index (échantillon tumoral pour les cas somatiques)",
  },
  { id: 'run_names', label: 'Lot', tooltip: "Numéro de lot pour l'échantillon du cas index" },
  { id: 'project_code', label: 'Projet' },
  { id: 'created_on', label: 'Créé le', tooltip: 'Date de création du cas (aaaa-mm-jj)' },
  { id: 'updated_on', label: 'Dernière modification', tooltip: 'Date de la dernière modification du cas (aaaa-mm-jj)' },
  { id: 'prescriber', label: 'Prescripteur', tooltip: 'Médecin prescripteur' },
  { id: 'diagnosis_lab_code', label: 'Laboratoire de diagnostic', tooltip: 'Laboratoire de diagnostic moléculaire' },
  { id: 'organization_code', label: 'Organisation resp.', tooltip: 'Organisation responsable du dossier du patient' },
  { id: 'actions', label: '' },
];

describe('Cases table columns', () => {
  it('shows the default columns, in order, pinned by default where expected', async () => {
    const screen = await renderDefaultTable(getCaseExplorationColumns(i18n.getFixedT('en')), defaultSettings);
    await expectDefaultDisplay(screen, SETTINGS);
  }, 30_000);

  it('offers to pin and sort each column and shows its English label and tooltip', async () => {
    const screen = await renderColumnHeaders(getCaseExplorationColumns(i18n.getFixedT('en')), defaultSettings);
    await expectColumnSettings(screen, SETTINGS);
    await expectColumnHeaders(screen, EN);
  }, 30_000);

  it('shows the French label and tooltip of each column', async () => {
    const screen = await renderColumnHeaders(getCaseExplorationColumns(i18n.getFixedT('fr')), defaultSettings);
    await expectColumnHeaders(screen, FR);
  }, 30_000);
});

const config = { portal: { name: '', default_language: 'en', navigation: {} } } as unknown as PortalConfig;
const VALUE_SET_COLUMNS = ['proband_life_status_code', 'case_category_code'];

function renderValueSetCells(language: string, lifeStatus: string, category: string) {
  const columns = getCaseExplorationColumns(i18n.getFixedT(language)).filter(column =>
    VALUE_SET_COLUMNS.includes(column.id ?? ''),
  );
  const row = {
    case_id: 1,
    proband_life_status_code: lifeStatus,
    case_category_code: category,
  } as unknown as CaseResult;
  return renderWithProviders(<DisplayTable data={[row]} columns={columns} />, { config });
}

describe('Cases table value sets', () => {
  it.each([
    ['en', 'Deceased', 'Prenatal'],
    ['fr', 'Décédé', 'Prénatal'],
  ])('shows the %s life status and pre/postnatal value', async (language, lifeStatus, category) => {
    const screen = await renderValueSetCells(language, 'deceased', 'prenatal');

    await expect.element(screen.getByText(lifeStatus, { exact: true })).toBeVisible();
    await expect.element(screen.getByText(category, { exact: true })).toBeVisible();
  });

  it('shows the code of a value without a key', async () => {
    const screen = await renderValueSetCells('fr', 'status_x', 'category_x');

    await expect.element(screen.getByText('status_x', { exact: true })).toBeVisible();
    await expect.element(screen.getByText('category_x', { exact: true })).toBeVisible();
  });
});
