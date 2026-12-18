import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import DateCell from '@/components/base/data-table/cells/date-cell';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf } from './cell-case';

const meta = {
  title: 'Features/Data Table/Cells/Date',
  component: DateCell,
  tags: ['vitest'],
} satisfies Meta<typeof DateCell>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {},
  render: () => (
    <StorySection title="Date">
      <CellCasesTable
        cases={[
          {
            id: 'timestamp',
            description: 'Timestamp, shown as its local day',
            cell: <DateCell date="2024-03-15T12:00:00Z" />,
          },
          {
            id: 'as-date',
            description: 'Timestamp shown as a date only',
            cell: <DateCell date="2024-03-15T00:00:00Z" asDate />,
          },
          {
            id: 'date-only',
            description: 'Calendar date without a time, same day in every timezone',
            cell: <DateCell date="2024-03-15" asDate />,
          },
          { id: 'empty', description: 'No value', cell: <DateCell /> },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    for (const name of ['timestamp', 'as-date', 'date-only']) {
      await expect(cellOf(canvasElement, name).getByText('2024-03-15')).toBeVisible();
    }
    await expect(cellOf(canvasElement, 'empty').getByText('-')).toBeVisible();
  },
};
