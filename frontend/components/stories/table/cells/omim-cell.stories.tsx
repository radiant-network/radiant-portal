import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import OmimCell from '@/components/base/data-table/cells/omim-cell';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf, expectTooltip } from './cell-case';

const meta = {
  title: 'Features/Data Table/Cells/OMIM',
  component: OmimCell,
  tags: ['vitest'],
} satisfies Meta<typeof OmimCell>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {},
  render: () => (
    <StorySection title="OMIM">
      <CellCasesTable
        cases={[
          { id: 'one', description: 'One inheritance code', cell: <OmimCell codes={['AD']} /> },
          { id: 'many', description: 'Several inheritance codes', cell: <OmimCell codes={['AD', 'XLR', 'Mi']} /> },
          { id: 'empty-list', description: 'Empty list', cell: <OmimCell codes={[]} /> },
          { id: 'undefined', description: 'No list', cell: <OmimCell /> },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    await expect(cellOf(canvasElement, 'one').getAllByRole('button')).toHaveLength(1);
    await expect(cellOf(canvasElement, 'one').getByText('AD')).toBeVisible();

    const many = cellOf(canvasElement, 'many');
    await expect(many.getAllByRole('button')).toHaveLength(3);
    for (const code of ['AD', 'XLR', 'Mi']) {
      await expect(many.getByText(code)).toBeVisible();
    }

    await expect(cellOf(canvasElement, 'empty-list').getByText('-')).toBeVisible();
    await expect(cellOf(canvasElement, 'undefined').getByText('-')).toBeVisible();
  },
};

export const Tooltip: Story = {
  ...Default,
  parameters: { screenshot: false },
  play: async ({ canvasElement }) => {
    const many = cellOf(canvasElement, 'many');
    await expectTooltip(many.getByText('AD'), 'Autosomal Dominant');
    await expectTooltip(many.getByText('XLR'), 'X-Linked Recessive');
    await expectTooltip(many.getByText('Mi'), 'Mitochondrial');
  },
};

export const TooltipFrench: Story = {
  ...Tooltip,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    const many = cellOf(canvasElement, 'many');
    await expectTooltip(many.getByText('AD'), 'Dominant Autosomique');
    await expectTooltip(many.getByText('XLR'), "Récessif Lié à l'X");
    await expectTooltip(many.getByText('Mi'), 'Mitochondrial');
  },
};
