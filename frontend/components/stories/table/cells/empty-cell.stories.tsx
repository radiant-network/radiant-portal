import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import EmptyCell from '@/components/base/data-table/cells/empty-cell';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf } from './cell-case';

const meta = {
  title: 'Features/Data Table/Cells/Empty',
  component: EmptyCell,
  tags: ['vitest'],
} satisfies Meta<typeof EmptyCell>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {},
  render: () => (
    <StorySection title="Empty">
      <CellCasesTable
        cases={[
          { id: 'default', description: 'Default', cell: <EmptyCell /> },
          { id: 'class-name', description: 'With a custom class name', cell: <EmptyCell className="text-primary" /> },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    await expect(cellOf(canvasElement, 'default').getByText('-')).toBeVisible();
    await expect(cellOf(canvasElement, 'class-name').getByText('-')).toHaveClass('text-primary');
  },
};
