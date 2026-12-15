import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { CaseSequencingExperiment, SequencingExperimentDetail } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import { recordRequests } from '@/components/tests/request-recorder';
import { cellOf, renderTableRows } from '@/components/tests/table-row';

import { getColumns } from './sequencing-table-settings';

const COLUMNS = [
  'seq_id',
  'sample_id',
  'relation_to_proband',
  'sample_type_code',
  'histology_code',
  'experimental_strategy_code',
  'status_code',
  'updated_on',
  'actions',
];

const EXPERIMENT = {
  seq_id: 1044,
  sample_id: 1,
  sample_submitter_id: 'S13224',
  patient_id: 1558,
  relationship_to_proband: 'proband',
  sample_type_code: 'dna',
  histology_code: 'normal',
  experimental_strategy_code: 'wgs',
  status_code: 'completed',
  updated_on: '2026-09-21T12:00:00Z',
} as CaseSequencingExperiment;

const EMPTY_EXPERIMENT = {
  seq_id: 1045,
  sample_id: 2,
  patient_id: 1559,
  relationship_to_proband: 'mother',
} as CaseSequencingExperiment;

const ROWS = [EXPERIMENT, EMPTY_EXPERIMENT];

function renderRows(language = 'en') {
  return renderTableRows(getColumns(i18n.getFixedT(language), ROWS), ROWS, COLUMNS);
}

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('Sequencing table row', () => {
  it.each([
    ['seq_id', '1044'],
    ['sample_id', 'S13224'],
    ['updated_on', '2026-09-21'],
  ])('shows the value of %s', async (id, text) => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, id).getByText(text, { exact: true })).toBeInTheDocument();
  });

  it.each([
    ['en', 'Proband', 'Normal'],
    ['fr', 'Cas index', 'Normal'],
  ])('shows the patient and the histology in outline badges (%s)', async (language, patient, histology) => {
    await i18n.changeLanguage(language);
    const screen = await renderRows(language);

    await expect
      .element(cellOf(screen, 'relation_to_proband').getByText(patient, { exact: true }))
      .toHaveClass('border');
    await expect.element(cellOf(screen, 'histology_code').getByText(histology, { exact: true })).toHaveClass('border');
  });

  it.each([
    ['en', 'DNA'],
    ['fr', 'ADN'],
  ])('shows the sample type in a secondary badge (%s)', async (language, label) => {
    await i18n.changeLanguage(language);
    const screen = await renderRows(language);

    await expect
      .element(cellOf(screen, 'sample_type_code').getByText(label, { exact: true }))
      .toHaveClass('bg-secondary');
  });

  it('shows the experimental strategy in a secondary badge with its name in a tooltip', async () => {
    const screen = await renderRows();
    const badge = cellOf(screen, 'experimental_strategy_code').getByText('wgs', { exact: true });

    await expect.element(badge).toHaveClass('bg-secondary');
    await userEvent.hover(badge);
    await expect.element(page.getByRole('tooltip')).toHaveTextContent('Whole Genome Sequencing');
  });

  it.each([
    ['en', 'Closed'],
    ['fr', 'Complété'],
  ])('shows the sequencing status in a green badge (%s)', async (language, label) => {
    await i18n.changeLanguage(language);
    const screen = await renderRows(language);

    await expect.element(cellOf(screen, 'status_code').getByText(label, { exact: true })).toHaveClass('bg-badge-green');
  });

  it('opens the details of the sequencing of the row', async () => {
    const DETAILS = {
      seq_id: 1044,
      patient_id: 1,
      sequencer_id: 'NB551056',
      protocol: 'TruSeq PCR-free',
    } satisfies SequencingExperimentDetail;
    const details = recordRequests('get', '*/api/:tenant/sequencing/:seqId/details', DETAILS);
    const screen = await renderRows();

    await userEvent.click(cellOf(screen, 'actions').getByRole('button', { name: 'Details' }));

    const dialog = page.getByRole('dialog', { name: 'Sequencing Details' });
    await expect.element(dialog.getByText(`Sequencing ID ${DETAILS.seq_id}`)).toBeVisible();
    await expect.element(dialog.getByText(DETAILS.sequencer_id)).toBeVisible();
    await expect.element(dialog.getByText(DETAILS.protocol)).toBeVisible();
    expect(details.lastUrl()?.pathname).toMatch(new RegExp(`/sequencing/${DETAILS.seq_id}/details$`));
  });

  it.each(['sample_type_code', 'histology_code', 'experimental_strategy_code', 'status_code', 'updated_on'])(
    'shows the empty-value marker in %s when the experiment has no value',
    async id => {
      const screen = await renderRows();

      await expect.element(cellOf(screen, id, 1).getByText('-', { exact: true })).toBeInTheDocument();
    },
  );
});
