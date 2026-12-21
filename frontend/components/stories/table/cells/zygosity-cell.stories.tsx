import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import ZygosityCell from '@/components/base/data-table/cells/zygosity-cell';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf } from './cell-case';

const GENOTYPES = [
  ['HEM', '1'],
  ['HET', '0/1'],
  ['HOM', '1/1'],
  ['WT', '0/0'],
];

const meta = {
  title: 'Features/Data Table/Cells/Zygosity',
  component: ZygosityCell,
  tags: ['vitest'],
} satisfies Meta<typeof ZygosityCell>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {},
  render: () => (
    <StorySection title="Zygosity">
      <CellCasesTable
        cases={[
          ...GENOTYPES.map(([value]) => ({
            id: value,
            description: `Zygosity ${value}`,
            cell: <ZygosityCell value={value} />,
          })),
          { id: 'empty', description: 'No value', cell: <ZygosityCell /> },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    for (const [value, genotype] of GENOTYPES) {
      await expect(cellOf(canvasElement, value).getByText(genotype)).toBeVisible();
    }
    await expect(cellOf(canvasElement, 'empty').getByText('-')).toBeVisible();
  },
};
