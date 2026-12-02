import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { CaseSequencingExperiment } from '@/api/api';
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

const config = { portal: { name: '', default_language: 'en', navigation: {} } } as unknown as PortalConfig;

function sequencing(codes: { sampleType: string; histology: string; strategy: string }) {
  return {
    seq_id: 1,
    patient_id: 3,
    relationship_to_proband: 'proband',
    affected_status_code: 'affected',
    sample_id: 1,
    submitter_sample_id: 'S1',
    sample_type_code: codes.sampleType,
    histology_code: codes.histology,
    experimental_strategy_code: codes.strategy,
    status_code: 'completed',
    updated_on: '2021-09-12T13:08:00Z',
  } as unknown as CaseSequencingExperiment;
}

async function renderRow(language: string, row: CaseSequencingExperiment) {
  await i18n.changeLanguage(language);
  return renderWithProviders(<DisplayTable data={[row]} columns={getColumns(i18n.getFixedT(language), [row])} />, {
    config,
  });
}

describe('Sequencing table cells', () => {
  afterEach(async () => {
    await i18n.changeLanguage('en');
  });

  it.each([
    ['en', 'Solid Tissue', 'Tumoral', 'Whole Exome Sequencing'],
    ['fr', 'Tissu solide', 'Tumoral', "Séquençage de l'exome entier"],
  ])('shows the %s sample type, histology and strategy name', async (language, sampleType, histology, strategy) => {
    const screen = await renderRow(
      language,
      sequencing({ sampleType: 'solid_tissue', histology: 'tumoral', strategy: 'wxs' }),
    );

    await expect.element(screen.getByText(sampleType, { exact: true })).toBeVisible();
    await expect.element(screen.getByText(histology, { exact: true })).toBeVisible();
    await userEvent.hover(screen.getByText('wxs', { exact: true }));
    await expect.element(page.getByRole('tooltip')).toHaveTextContent(strategy);
  });

  it('shows the code of a value without a key', async () => {
    const screen = await renderRow(
      'fr',
      sequencing({ sampleType: 'type_x', histology: 'histology_x', strategy: 'strategy_x' }),
    );

    await expect.element(screen.getByText('type_x', { exact: true })).toBeVisible();
    await expect.element(screen.getByText('histology_x', { exact: true })).toBeVisible();
    await userEvent.hover(screen.getByText('strategy_x', { exact: true }));
    await expect.element(page.getByRole('tooltip')).toHaveTextContent('strategy_x');
  });
});
