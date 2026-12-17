import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import TextListCell from '@/components/base/data-table/cells/text-list-cell';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf } from './cell-case';

const meta = {
  title: 'Features/Data Table/Cells/Text List',
  component: TextListCell,
  tags: ['vitest'],
} satisfies Meta<typeof TextListCell>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {},
  render: () => (
    <StorySection title="Text list">
      <CellCasesTable
        cases={[
          { id: 'one', description: 'One value', cell: <TextListCell values={['Sample A']} /> },
          {
            id: 'many',
            description: 'Several values',
            cell: <TextListCell values={['Sample A', 'Sample B', 'Sample C']} />,
          },
          { id: 'empty-list', description: 'Empty list', cell: <TextListCell values={[]} /> },
          { id: 'undefined', description: 'No list', cell: <TextListCell /> },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    await expect(cellOf(canvasElement, 'one').getByText('Sample A')).toBeVisible();

    const many = cellOf(canvasElement, 'many');
    await expect(many.getAllByText(/^Sample/).map(item => item.textContent)).toEqual([
      'Sample A',
      'Sample B',
      'Sample C',
    ]);

    await expect(cellOf(canvasElement, 'empty-list').getByText('-')).toBeVisible();
    await expect(cellOf(canvasElement, 'undefined').getByText('-')).toBeVisible();
  },
};
