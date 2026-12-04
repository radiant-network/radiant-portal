import { describe, expect, it } from 'vitest';

import type { CaseTask } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import DisplayTable from '@/components/base/data-table/display-table';
import type { PortalConfig } from '@/components/cores/applications-config';
import {
  expectColumnHeaders,
  expectColumnSettings,
  expectDefaultDisplay,
  type ExpectedColumnHeader,
  type ExpectedColumnSetting,
  renderDisplayTableHeaders,
} from '@/components/tests/column-headers';
import { renderWithProviders } from '@/components/tests/render-with-providers';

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

const config = { portal: { name: '', default_language: 'en', navigation: {} } } as unknown as PortalConfig;

function task(typeCode: string, patients: string[]) {
  return {
    id: 1,
    type_code: typeCode,
    type_name: 'English name from the API',
    patients,
    created_on: '2021-10-12T13:08:00Z',
  } as unknown as CaseTask;
}

function renderRow(language: string, row: CaseTask) {
  return renderWithProviders(
    <DisplayTable data={[row]} columns={getBioinformaticsColumns(i18n.getFixedT(language))} />,
    {
      config,
    },
  );
}

describe('Bioinformatics table cells', () => {
  it.each([
    ['en', 'Family Joint Genotyping', ['Proband', 'Mother']],
    ['fr', 'Génotypage conjoint familial', ['Cas index', 'Mère']],
  ])('shows the %s task type and patient relationships', async (language, type, patients) => {
    const screen = await renderRow(language, task('family_variant_calling', ['proband', 'mother']));

    await expect.element(screen.getByText(type, { exact: true })).toBeVisible();
    for (const patient of patients) {
      await expect.element(screen.getByText(patient, { exact: true })).toBeVisible();
    }
  });

  it('shows the code of a value without a key', async () => {
    const screen = await renderRow('fr', task('type_x', ['relationship_x']));

    await expect.element(screen.getByText('type_x', { exact: true })).toBeVisible();
    await expect.element(screen.getByText('relationship_x', { exact: true })).toBeVisible();
  });
});
