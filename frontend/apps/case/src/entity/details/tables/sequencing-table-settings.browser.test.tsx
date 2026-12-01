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

import { defaultSettings, getColumns } from './sequencing-table-settings';

const SETTINGS: ExpectedColumnSetting[] = [
  { id: 'seq_id', visible: true, pinnable: true, sortable: true },
  { id: 'sample_id', visible: true, pinnable: true, sortable: true },
  { id: 'relation_to_proband', visible: true, pinnable: true, sortable: true },
  { id: 'sample_type_code', visible: true, pinnable: true, sortable: true },
  { id: 'histology_code', visible: true, pinnable: true, sortable: true },
  { id: 'experimental_strategy_code', visible: true, pinnable: true, sortable: true },
  { id: 'status_code', visible: true, pinnable: true, sortable: true },
  { id: 'updated_on', visible: true, pinnable: true, sortable: true },
  { id: 'actions', visible: true, pinnable: true, sortable: false, pinned: 'end' },
];

const EN: ExpectedColumnHeader[] = [
  { id: 'seq_id', label: 'Seq. ID', tooltip: 'Sequencing Experiment ID' },
  { id: 'sample_id', label: 'Sample ID' },
  { id: 'relation_to_proband', label: 'Patient' },
  { id: 'sample_type_code', label: 'Sample Type' },
  { id: 'histology_code', label: 'Histology' },
  { id: 'experimental_strategy_code', label: 'Exp. Strat.', tooltip: 'Experimental Strategy' },
  { id: 'status_code', label: 'Seq. Status', tooltip: 'Sequencing Experiment Status' },
  { id: 'updated_on', label: 'Last Update', tooltip: 'yyyy-mm-dd' },
  { id: 'actions', label: '' },
];

const FR: ExpectedColumnHeader[] = [
  { id: 'seq_id', label: 'ID Séq.', tooltip: 'ID du séquençage' },
  { id: 'sample_id', label: 'ID Échantillon' },
  { id: 'relation_to_proband', label: 'Patient' },
  { id: 'sample_type_code', label: 'Type d’échantillon' },
  { id: 'histology_code', label: 'Histologie' },
  { id: 'experimental_strategy_code', label: 'Strat. exp.', tooltip: 'Stratégie Expérimentale' },
  { id: 'status_code', label: 'Statut séq.', tooltip: 'Statut séquençage' },
  { id: 'updated_on', label: 'Dernière modification', tooltip: 'aaaa-mm-jj' },
  { id: 'actions', label: '' },
];

describe('Sequencing table columns', () => {
  it('shows the default columns, in order, pinned by default where expected', async () => {
    const screen = await renderDefaultTable(getColumns(i18n.getFixedT('en'), []), defaultSettings);
    await expectDefaultDisplay(screen, SETTINGS);
  }, 30_000);

  it('offers to pin and sort each column and shows its English label and tooltip', async () => {
    const screen = await renderColumnHeaders(getColumns(i18n.getFixedT('en'), []), defaultSettings);
    await expectColumnSettings(screen, SETTINGS);
    await expectColumnHeaders(screen, EN);
  }, 30_000);

  it('shows the French label and tooltip of each column', async () => {
    const screen = await renderColumnHeaders(getColumns(i18n.getFixedT('fr'), []), defaultSettings);
    await expectColumnHeaders(screen, FR);
  }, 30_000);
});
