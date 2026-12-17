import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import ExperimentalStrategyCell from '@/components/base/data-table/cells/experimental-strategy-code-cell';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf, expectTooltip } from './cell-case';

const meta = {
  title: 'Features/Data Table/Cells/Experimental Strategy Code',
  component: ExperimentalStrategyCell,
  tags: ['vitest'],
} satisfies Meta<typeof ExperimentalStrategyCell>;

export default meta;

type Story = StoryObj<typeof meta>;

const expectCases = async (canvasElement: HTMLElement, wgs: string, wxs: string) => {
  await expectTooltip(cellOf(canvasElement, 'wgs').getByRole('button', { name: 'wgs' }), wgs);
  await expectTooltip(cellOf(canvasElement, 'wxs').getByRole('button', { name: 'wxs' }), wxs);
  await expectTooltip(cellOf(canvasElement, 'unknown').getByRole('button', { name: 'xyz' }), 'xyz');
  await expect(cellOf(canvasElement, 'empty').getByText('-')).toBeVisible();
  await expect(cellOf(canvasElement, 'empty').queryByRole('button')).toBeNull();
};

export const Default: Story = {
  args: { code: 'wgs' },
  render: () => (
    <StorySection title="Experimental strategy code">
      <CellCasesTable
        cases={[
          { id: 'wgs', description: 'Whole genome sequencing code', cell: <ExperimentalStrategyCell code="wgs" /> },
          { id: 'wxs', description: 'Whole exome sequencing code', cell: <ExperimentalStrategyCell code="wxs" /> },
          { id: 'unknown', description: 'Unknown code', cell: <ExperimentalStrategyCell code="xyz" /> },
          { id: 'empty', description: 'Empty code', cell: <ExperimentalStrategyCell code="" /> },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    await expectCases(canvasElement, 'Whole Genome Sequencing', 'Whole Exome Sequencing');
  },
};

export const French: Story = {
  ...Default,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    await expectCases(canvasElement, 'Séquençage du génome entier', "Séquençage de l'exome entier");
  },
};
