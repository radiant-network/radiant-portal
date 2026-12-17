import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import ParticipantFrequencyCell from '@/components/base/data-table/cells/participant-frequency-cell';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf } from './cell-case';

const LOCUS = '1-12345-A-T';

const meta = {
  title: 'Features/Data Table/Cells/Participant Frequency',
  component: ParticipantFrequencyCell,
  tags: ['vitest'],
} satisfies Meta<typeof ParticipantFrequencyCell>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {},
  render: () => (
    <StorySection title="Participant frequency">
      <CellCasesTable
        cases={[
          {
            id: 'exponential',
            description: 'Frequency in exponential notation',
            cell: <ParticipantFrequencyCell value={0.00123} locusId={LOCUS} />,
          },
          { id: 'zero', description: 'Frequency of 0', cell: <ParticipantFrequencyCell value={0} locusId={LOCUS} /> },
          { id: 'no-value', description: 'No value', cell: <ParticipantFrequencyCell locusId={LOCUS} /> },
          { id: 'no-locus', description: 'No locus', cell: <ParticipantFrequencyCell value={0.5} /> },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    const exponential = cellOf(canvasElement, 'exponential').getByRole('link', { name: '1.23e-3' });
    await expect(exponential).toHaveAttribute('href', '/radiant/variants/entity/1-12345-A-T?tab=patients');

    const zero = cellOf(canvasElement, 'zero').getByRole('link', { name: '0' });
    await expect(zero).toHaveAttribute('href', '/radiant/variants/entity/1-12345-A-T?tab=patients');

    for (const name of ['no-value', 'no-locus']) {
      await expect(cellOf(canvasElement, name).getByText('-')).toBeVisible();
      await expect(cellOf(canvasElement, name).queryByRole('link')).toBeNull();
    }
  },
};
