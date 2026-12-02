import { describe, it } from 'vitest';

import i18n from '@/components/.storybook/i18n';
import {
  expectColumnHeaders,
  expectColumnSettings,
  expectDefaultDisplay,
  type ExpectedColumnHeader,
  type ExpectedColumnSetting,
  renderDisplayTableHeaders,
} from '@/components/tests/column-headers';

import { getBioinformaticsColumns } from './bioinformatics-table-settings';

const SETTINGS: ExpectedColumnSetting[] = [
  { id: 'id', visible: true, pinnable: false, sortable: false },
  { id: 'type_name', visible: true, pinnable: false, sortable: false },
  { id: 'patients', visible: true, pinnable: false, sortable: false },
  { id: 'created_on', visible: true, pinnable: false, sortable: false },
];

const EN: ExpectedColumnHeader[] = [
  { id: 'id', label: 'Task' },
  { id: 'type_name', label: 'Type' },
  { id: 'patients', label: 'Patient' },
  { id: 'created_on', label: 'Created On', tooltip: 'yyyy-mm-dd' },
];

const FR: ExpectedColumnHeader[] = [
  { id: 'id', label: 'Tâche' },
  { id: 'type_name', label: 'Type' },
  { id: 'patients', label: 'Patient' },
  { id: 'created_on', label: 'Créée le', tooltip: 'aaaa-mm-jj' },
];

describe('Bioinformatics table columns', () => {
  it('shows every column, none pinned, with no pin or sort action, and the English label and tooltip of each', async () => {
    const screen = await renderDisplayTableHeaders(getBioinformaticsColumns(i18n.getFixedT('en')));
    await expectDefaultDisplay(screen, SETTINGS);
    await expectColumnSettings(screen, SETTINGS);
    await expectColumnHeaders(screen, EN);
  }, 30_000);

  it('shows the French label and tooltip of each column', async () => {
    const screen = await renderDisplayTableHeaders(getBioinformaticsColumns(i18n.getFixedT('fr')));
    await expectColumnHeaders(screen, FR);
  }, 30_000);
});
