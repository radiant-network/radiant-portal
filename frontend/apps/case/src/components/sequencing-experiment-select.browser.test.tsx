import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { CaseSequencingExperiment } from '@/api/api';
import { renderWithProviders } from '@/components/tests/render-with-providers';

import SequencingExperimentSelect, { type SequencingExperimentSelectLabel } from './sequencing-experiment-select';

const SEQUENCING_EXPERIMENTS = [
  { seq_id: 1, relationship_to_proband: 'proband', sample_submitter_id: 'S1', affected_status_code: 'affected' },
  { seq_id: 2, relationship_to_proband: 'father', sample_submitter_id: 'S2', affected_status_code: 'affected' },
] as unknown as CaseSequencingExperiment[];

function renderSelect(labelBy: SequencingExperimentSelectLabel, onChange: (seqId: number) => void = () => {}) {
  return renderWithProviders(
    <SequencingExperimentSelect
      sequencingExperiments={SEQUENCING_EXPERIMENTS}
      value={1}
      onChange={onChange}
      labelBy={labelBy}
    />,
  );
}

describe('Sequencing experiment select', () => {
  it('labels a sample by its seq ID, with the sample ID in the options', async () => {
    const screen = await renderSelect('seq_id');

    await expect.element(screen.getByRole('combobox')).toHaveTextContent('Proband(Seq. ID 1)');
    await userEvent.click(screen.getByRole('combobox'));
    await expect
      .element(page.getByRole('option', { name: 'Father (Seq. ID 2) Submitter sample ID: S2 Affected', exact: true }))
      .toBeInTheDocument();
  });

  it('labels a sample by its sample ID, with the seq ID and the affected status in the options only', async () => {
    const screen = await renderSelect('sample_id');

    const trigger = screen.getByRole('combobox');
    await expect.element(trigger).toHaveTextContent('Proband(S1)');
    await expect.element(trigger).toHaveAccessibleName('Sample: Proband (S1)');
    await expect.element(trigger).not.toHaveTextContent(/Affected/);
    await userEvent.click(trigger);
    await expect
      .element(page.getByRole('option', { name: 'Father (S2) Seq. ID 2 Affected', exact: true }))
      .toBeInTheDocument();
  });

  it('picks a sample with the keyboard only', async () => {
    const onChange = vi.fn();
    const screen = await renderSelect('sample_id', onChange);

    screen.getByRole('combobox').element().focus();
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByRole('option', { name: /Proband/ })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(page.getByRole('option', { name: /Father/ })).toHaveFocus();
    await userEvent.keyboard('{Enter}');

    await expect.poll(() => onChange.mock.calls).toEqual([[2]]);
  });
});
