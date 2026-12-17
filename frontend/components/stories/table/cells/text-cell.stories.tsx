import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import TextCell from '@/components/base/data-table/cells/text-cell';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf, elementOf } from './cell-case';

const meta = {
  title: 'Features/Data Table/Cells/Text',
  component: TextCell,
  tags: ['vitest'],
} satisfies Meta<typeof TextCell>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {},
  render: () => (
    <StorySection title="Text">
      <CellCasesTable
        cases={[
          { id: 'text', description: 'Some text', cell: <TextCell>Some text</TextCell> },
          { id: 'blank', description: 'Empty string', cell: <TextCell>{''}</TextCell> },
          { id: 'number-zero', description: 'Number 0', cell: <TextCell isNumber>{'0'}</TextCell> },
          { id: 'number-empty', description: 'Number without a value', cell: <TextCell isNumber /> },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    await expect(elementOf(canvasElement, 'text')).toHaveTextContent(/^Some text$/);
    await expect(cellOf(canvasElement, 'blank').getByText('-')).toBeVisible();
    await expect(elementOf(canvasElement, 'number-zero')).toHaveTextContent(/^0$/);
    await expect(cellOf(canvasElement, 'number-empty').getByText('-')).toBeVisible();
  },
};
