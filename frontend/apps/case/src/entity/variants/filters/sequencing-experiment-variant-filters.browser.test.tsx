import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { CaseSequencingExperiment, TaskOccurrenceType } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import { renderWithProviders } from '@/components/tests/render-with-providers';

import SequencingVariantFilters from './sequencing-experiment-variant-filters';

const SEQUENCING_EXPERIMENTS = [
  { seq_id: 1, relationship_to_proband: 'proband', sample_submitter_id: 'S1' },
] as unknown as CaseSequencingExperiment[];

const TASKS = [
  {
    id: 20,
    created_on: '2026-11-20',
    task_type_code: 'radiant_germline_cnv_annotation',
    task_type_name: 'RADIANT Germline CNV Annotation',
    pipeline_version: '1',
  },
  {
    id: 10,
    created_on: '2026-11-02',
    task_type_code: 'alignment_germline_variant_calling',
    task_type_name: 'Genome Alignment and Germline Variant Calling',
    pipeline_version: '1',
  },
  {
    id: 5,
    created_on: '2026-10-01',
    task_type_code: 'new_task_type',
    task_type_name: 'New Task Type',
    pipeline_version: '1',
  },
] as TaskOccurrenceType[];

function renderFilters() {
  return renderWithProviders(
    <SequencingVariantFilters
      sequencingExperiments={SEQUENCING_EXPERIMENTS}
      selectedSeqId={1}
      handleChange={() => {}}
      options={[{ value: 'CNV' }]}
      isLoading={false}
      activeInterface="CNV"
      onActiveInterfaceChange={() => {}}
      tasks={TASKS}
      selectedTaskId={20}
    />,
  );
}

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('Variant task selector', () => {
  it('shows the task type of the selected task next to its date', async () => {
    const screen = await renderFilters();

    const trigger = screen.getByRole('combobox').filter({ hasText: '2026-11-20' });
    await expect.element(trigger.getByText('Family analysis', { exact: true })).toBeInTheDocument();
  });

  it('shows the task type of each option, the latest badge, and the API name when a code has no label', async () => {
    const screen = await renderFilters();

    await userEvent.click(screen.getByRole('combobox').filter({ hasText: '2026-11-20' }));

    const latest = page.getByRole('option', { name: /2026-11-20/ });
    await expect.element(latest.getByText('Family analysis', { exact: true })).toBeInTheDocument();
    await expect.element(latest.getByText('Latest', { exact: true })).toBeInTheDocument();
    await expect
      .element(page.getByRole('option', { name: /2026-11-02/ }).getByText('Individual calls', { exact: true }))
      .toBeInTheDocument();
    await expect
      .element(page.getByRole('option', { name: /2026-10-01/ }).getByText('New Task Type', { exact: true }))
      .toBeInTheDocument();
  });

  it('shows the task type in French', async () => {
    await i18n.changeLanguage('fr');
    const screen = await renderFilters();

    const trigger = screen.getByRole('combobox').filter({ hasText: '2026-11-20' });
    await expect.element(trigger.getByText('Analyse familiale', { exact: true })).toBeInTheDocument();
  });
});
