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

import { defaultSettings, getFilesArchiveColumns } from './files-archive-table-settings';

const SETTINGS: ExpectedColumnSetting[] = [
  { id: 'name', visible: true, pinnable: true, sortable: true },
  { id: 'format_code', visible: true, pinnable: true, sortable: true },
  { id: 'data_type_code', visible: true, pinnable: true, sortable: true },
  { id: 'size', visible: true, pinnable: true, sortable: true },
  { id: 'case_id', visible: true, pinnable: true, sortable: true },
  { id: 'diagnosis_lab_code', visible: true, pinnable: true, sortable: false },
  { id: 'relationship_to_proband_code', visible: true, pinnable: true, sortable: true },
  { id: 'patient_id', visible: true, pinnable: true, sortable: true },
  { id: 'submitter_sample_id', visible: true, pinnable: true, sortable: true },
  { id: 'task_id', visible: true, pinnable: true, sortable: true },
  { id: 'task_type_name', visible: true, pinnable: true, sortable: false },
  { id: 'created_on', visible: true, pinnable: true, sortable: true },
  { id: 'seq_id', visible: false, pinnable: true, sortable: true },
  { id: 'hash', visible: false, pinnable: true, sortable: true },
  { id: 'run_alias', visible: false, pinnable: true, sortable: true },
  { id: 'actions', visible: true, pinnable: true, sortable: false, pinned: 'end' },
];

const EN: ExpectedColumnHeader[] = [
  { id: 'name', label: 'File Name' },
  { id: 'format_code', label: 'Format' },
  { id: 'data_type_code', label: 'File Type' },
  { id: 'size', label: 'Size' },
  { id: 'case_id', label: 'Case' },
  { id: 'diagnosis_lab_code', label: 'Diag. Lab' },
  { id: 'relationship_to_proband_code', label: 'Relationship' },
  { id: 'patient_id', label: 'Patient' },
  { id: 'submitter_sample_id', label: 'Sample' },
  { id: 'task_id', label: 'Task' },
  { id: 'task_type_name', label: 'Task Type' },
  { id: 'created_on', label: 'Created On', tooltip: 'Date of case creation (yyyy-mm-dd)' },
  { id: 'seq_id', label: 'Sequencing' },
  { id: 'hash', label: 'Hash' },
  { id: 'run_alias', label: 'Run' },
  { id: 'actions', label: '' },
];

const FR: ExpectedColumnHeader[] = [
  { id: 'name', label: 'Nom du fichier' },
  { id: 'format_code', label: 'Format' },
  { id: 'data_type_code', label: 'Type de fichier' },
  { id: 'size', label: 'Taille' },
  { id: 'case_id', label: 'Cas' },
  { id: 'diagnosis_lab_code', label: 'Lab. de diagnostic' },
  { id: 'relationship_to_proband_code', label: 'Parenté' },
  { id: 'patient_id', label: 'Patient' },
  { id: 'submitter_sample_id', label: 'Échantillon' },
  { id: 'task_id', label: 'Tâche' },
  { id: 'task_type_name', label: 'Type de tâche' },
  { id: 'created_on', label: 'Créé le', tooltip: 'Date de création du cas (aaaa-mm-jj)' },
  { id: 'seq_id', label: 'Séquençage' },
  { id: 'hash', label: 'Hash' },
  { id: 'run_alias', label: 'Lot' },
  { id: 'actions', label: '' },
];

describe('Files table columns', () => {
  it('shows the default columns, in order, pinned by default where expected', async () => {
    const screen = await renderDefaultTable(getFilesArchiveColumns(i18n.getFixedT('en')), defaultSettings);
    await expectDefaultDisplay(screen, SETTINGS);
  }, 30_000);

  it('offers to pin and sort each column and shows its English label and tooltip', async () => {
    const screen = await renderColumnHeaders(getFilesArchiveColumns(i18n.getFixedT('en')), defaultSettings);
    await expectColumnSettings(screen, SETTINGS);
    await expectColumnHeaders(screen, EN);
  }, 30_000);

  it('shows the French label and tooltip of each column', async () => {
    const screen = await renderColumnHeaders(getFilesArchiveColumns(i18n.getFixedT('fr')), defaultSettings);
    await expectColumnHeaders(screen, FR);
  }, 30_000);
});
