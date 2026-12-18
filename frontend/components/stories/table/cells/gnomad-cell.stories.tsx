import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import GnomadCell from '@/components/base/data-table/cells/gnomad-cell';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf, elementOf } from './cell-case';

const meta = {
  title: 'Features/Data Table/Cells/gnomAD',
  component: GnomadCell,
  tags: ['vitest'],
} satisfies Meta<typeof GnomadCell>;

export default meta;

type Story = StoryObj<typeof meta>;

const expectCases = async (canvasElement: HTMLElement, rare: string, common: string) => {
  await expect(cellOf(canvasElement, 'below').getByRole('img', { name: rare })).toBeVisible();
  await expect(elementOf(canvasElement, 'below')).toHaveTextContent('2.34e-4');

  await expect(cellOf(canvasElement, 'above').getByRole('img', { name: common })).toBeVisible();
  await expect(elementOf(canvasElement, 'above')).toHaveTextContent('5.00e-2');

  await expect(cellOf(canvasElement, 'threshold').getByRole('img', { name: common })).toBeVisible();
  await expect(elementOf(canvasElement, 'threshold')).toHaveTextContent('1.00e-2');

  await expect(cellOf(canvasElement, 'zero').getByRole('img', { name: rare })).toBeVisible();
  await expect(elementOf(canvasElement, 'zero')).toHaveTextContent(/^0$/);

  await expect(cellOf(canvasElement, 'empty').getByText('-')).toBeVisible();
  await expect(cellOf(canvasElement, 'empty').queryByRole('img')).toBeNull();
};

export const Default: Story = {
  args: {},
  render: () => (
    <StorySection title="gnomAD">
      <CellCasesTable
        cases={[
          { id: 'below', description: 'Frequency below the threshold', cell: <GnomadCell value={0.000234} /> },
          { id: 'above', description: 'Frequency above the threshold', cell: <GnomadCell value={0.05} /> },
          { id: 'threshold', description: 'Frequency equal to the threshold', cell: <GnomadCell value={0.01} /> },
          { id: 'zero', description: 'Frequency of 0', cell: <GnomadCell value={0} /> },
          { id: 'empty', description: 'No value', cell: <GnomadCell /> },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    await expectCases(canvasElement, 'Frequency under 1%', 'Frequency of 1% or more');
  },
};

export const French: Story = {
  ...Default,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    await expectCases(canvasElement, 'Fréquence inférieure à 1 %', 'Fréquence de 1 % ou plus');
  },
};
