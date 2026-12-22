import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';

import type { CaseEntity, CaseSequencingExperiment } from '@/api/api';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { columnTexts, sortBy as sortTableBy } from '@/components/tests/table-sort';

import SequencingExperimentInformationsCard from './sequencing-informations-card';

const experiment = (values: Partial<CaseSequencingExperiment>) => values as CaseSequencingExperiment;

const EXPERIMENTS = [
  experiment({
    seq_id: 3,
    sample_submitter_id: 'S2',
    relationship_to_proband: 'mother',
    sample_type_code: 'rna',
    histology_code: 'tumoral',
    experimental_strategy_code: 'wgs',
    status_code: 'submitted',
    updated_on: '2026-03-01T12:00:00Z',
  }),
  experiment({
    seq_id: 1,
    sample_submitter_id: 'S3',
    relationship_to_proband: 'proband',
    sample_type_code: 'blood',
    histology_code: 'normal',
    experimental_strategy_code: 'wxs',
    status_code: 'completed',
    updated_on: '2026-01-01T12:00:00Z',
  }),
  experiment({
    seq_id: 2,
    sample_submitter_id: 'S1',
    relationship_to_proband: 'father',
    sample_type_code: 'dna',
    histology_code: 'normal',
    experimental_strategy_code: 'rnaseq',
    status_code: 'in_progress',
    updated_on: '2026-02-01T12:00:00Z',
  }),
];

const TABLE = '#sequencing-experiments';
const seqIds = () => columnTexts(TABLE);
const sortBy = (label: string) => sortTableBy(TABLE, label);

async function renderCard() {
  const screen = await renderWithProviders(
    <SequencingExperimentInformationsCard data={{ sequencing_experiments: EXPERIMENTS } as unknown as CaseEntity} />,
  );
  await expect.element(page.getByText('S3', { exact: true })).toBeInTheDocument();
  return screen;
}

describe('Sequencing card sort', () => {
  it('sorts the rows by Seq. ID, descending then ascending', async () => {
    await renderCard();

    await sortBy('Seq. ID');
    await expect.poll(seqIds).toEqual(['3', '2', '1']);
    await sortBy('Seq. ID');
    await expect.poll(seqIds).toEqual(['1', '2', '3']);
  });

  it.each([
    ['Sample ID', ['2', '3', '1'], ['1', '3', '2']],
    ['Patient', ['2', '3', '1'], ['1', '3', '2']],
    ['Sample Type', ['1', '2', '3'], ['3', '2', '1']],
    ['Histology', ['1', '2', '3'], ['3', '1', '2']],
    ['Exp. Strat.', ['2', '3', '1'], ['1', '3', '2']],
    ['Seq. Status', ['1', '2', '3'], ['3', '2', '1']],
    ['Last Update', ['1', '2', '3'], ['3', '2', '1']],
  ])('sorts the rows by %s, ascending then descending', async (label, ascending, descending) => {
    await renderCard();

    await sortBy(label);
    await expect.poll(seqIds).toEqual(ascending);
    await sortBy(label);
    await expect.poll(seqIds).toEqual(descending);
  });

  it('sorts on a second column within the ties of the first', async () => {
    await renderCard();

    await sortBy('Histology');
    await sortBy('Seq. ID');

    await expect.poll(seqIds).toEqual(['2', '1', '3']);
  });
});
