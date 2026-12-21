import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import BooleanCell from '@/components/base/data-table/cells/boolean-cell';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf } from './cell-case';

const meta = {
  title: 'Features/Data Table/Cells/Boolean',
  component: BooleanCell,
  tags: ['vitest'],
} satisfies Meta<typeof BooleanCell>;

export default meta;

type Story = StoryObj<typeof meta>;

const expectCases = async (canvasElement: HTMLElement, trueLabel: string) => {
  await expect(cellOf(canvasElement, 'true').getByRole('img', { name: trueLabel })).toBeVisible();
  await expect(cellOf(canvasElement, 'false').getByText('-')).toBeVisible();
  await expect(cellOf(canvasElement, 'false').queryByRole('img')).toBeNull();
};

export const Default: Story = {
  args: { value: true },
  render: () => (
    <StorySection title="Boolean">
      <CellCasesTable
        cases={[
          { id: 'true', description: 'True value', cell: <BooleanCell value /> },
          { id: 'false', description: 'False value', cell: <BooleanCell value={false} /> },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    await expectCases(canvasElement, 'Yes');
  },
};

export const French: Story = {
  ...Default,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    await expectCases(canvasElement, 'Oui');
  },
};
