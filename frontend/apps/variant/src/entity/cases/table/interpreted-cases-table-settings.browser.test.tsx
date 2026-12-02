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

import { getInterpretedCasesColumns, interpretedCasesDefaultSettings } from './interpreted-cases-table-settings';

const SETTINGS: ExpectedColumnSetting[] = [
  { id: 'case_id', visible: true, pinnable: true, sortable: false },
  { id: 'interpretation_updated_on', visible: true, pinnable: true, sortable: true },
  { id: 'condition_name', visible: true, pinnable: true, sortable: false },
  { id: 'classification', visible: true, pinnable: true, sortable: true },
  { id: 'zygosity', visible: true, pinnable: true, sortable: false },
  { id: 'inheritance', visible: true, pinnable: true, sortable: false },
  { id: 'diagnosis_lab_code', visible: true, pinnable: true, sortable: false },
  { id: 'analysis_catalog_code', visible: true, pinnable: true, sortable: false },
  { id: 'status_code', visible: true, pinnable: true, sortable: true },
  { id: 'action', visible: false, pinnable: true, sortable: false },
];

const EN: ExpectedColumnHeader[] = [
  { id: 'case_id', label: 'Case' },
  { id: 'interpretation_updated_on', label: 'Date', tooltip: 'Last intepretation date' },
  { id: 'condition_name', label: 'Condition (Mondo)' },
  { id: 'classification', label: 'Classification' },
  { id: 'zygosity', label: 'Zygosity' },
  { id: 'inheritance', label: 'Inheritance' },
  { id: 'diagnosis_lab_code', label: 'Diagnostic Lab', tooltip: 'Molecular diagnostic laboratory' },
  { id: 'analysis_catalog_code', label: 'Analysis' },
  { id: 'status_code', label: 'Status' },
  { id: 'action', label: '' },
];

const FR: ExpectedColumnHeader[] = [
  { id: 'case_id', label: 'Cas' },
  { id: 'interpretation_updated_on', label: 'Date', tooltip: 'Date de dernière interprétation' },
  { id: 'condition_name', label: 'Condition (Mondo)' },
  { id: 'classification', label: 'Classification' },
  { id: 'zygosity', label: 'Zygosité' },
  { id: 'inheritance', label: 'Hérédité' },
  { id: 'diagnosis_lab_code', label: 'Lab de diagnostic', tooltip: 'Laboratoire de diagnostic moléculaire' },
  { id: 'analysis_catalog_code', label: 'Analyse' },
  { id: 'status_code', label: 'Statut' },
  { id: 'action', label: '' },
];

describe('Interpreted cases table columns', () => {
  it('shows the default columns, in order, pinned by default where expected', async () => {
    const screen = await renderDefaultTable(
      getInterpretedCasesColumns(i18n.getFixedT('en')),
      interpretedCasesDefaultSettings,
    );
    await expectDefaultDisplay(screen, SETTINGS);
  }, 30_000);

  it('offers to pin and sort each column and shows its English label and tooltip', async () => {
    const screen = await renderColumnHeaders(
      getInterpretedCasesColumns(i18n.getFixedT('en')),
      interpretedCasesDefaultSettings,
    );
    await expectColumnSettings(screen, SETTINGS);
    await expectColumnHeaders(screen, EN);
  }, 30_000);

  it('shows the French label and tooltip of each column', async () => {
    const screen = await renderColumnHeaders(
      getInterpretedCasesColumns(i18n.getFixedT('fr')),
      interpretedCasesDefaultSettings,
    );
    await expectColumnHeaders(screen, FR);
  }, 30_000);
});
