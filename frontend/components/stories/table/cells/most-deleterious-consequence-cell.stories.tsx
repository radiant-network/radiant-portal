import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import { VepImpact } from '@/api/api';
import MostDeleteriousConsequenceCell from '@/components/base/data-table/cells/most-deleterious-consequence-cell';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf, elementOf } from './cell-case';

const IMPACTS = [
  {
    name: 'high',
    vepImpact: VepImpact.HIGH,
    consequence: 'stop_gained',
    label: 'Stop Gained',
    color: 'text-indicator-red',
  },
  {
    name: 'moderate',
    vepImpact: VepImpact.MODERATE,
    consequence: 'missense_variant',
    label: 'Missense',
    color: 'text-indicator-amber',
  },
  {
    name: 'low',
    vepImpact: VepImpact.LOW,
    consequence: 'synonymous_variant',
    label: 'Synonymous',
    color: 'text-indicator-emerald',
  },
  {
    name: 'modifier',
    vepImpact: VepImpact.MODIFIER,
    consequence: 'intron_variant',
    label: 'Intron',
    color: 'text-indicator-grey',
  },
];

const meta = {
  title: 'Features/Data Table/Cells/Most Deleterious Consequence',
  component: MostDeleteriousConsequenceCell,
  tags: ['vitest'],
} satisfies Meta<typeof MostDeleteriousConsequenceCell>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {},
  render: () => (
    <StorySection title="Most deleterious consequence">
      <CellCasesTable
        cases={[
          ...IMPACTS.map(({ name, vepImpact, consequence, label }) => ({
            id: name,
            description: `Consequence of ${name} impact (${label})`,
            cell: (
              <MostDeleteriousConsequenceCell vepImpact={vepImpact} consequences={[consequence, 'intron_variant']} />
            ),
          })),
          { id: 'empty', description: 'No value', cell: <MostDeleteriousConsequenceCell /> },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    for (const { name, label, color } of IMPACTS) {
      await expect(cellOf(canvasElement, name).getByText(label)).toBeVisible();
      await expect(elementOf(canvasElement, name).querySelector('svg')).toHaveClass(color);
    }
    await expect(elementOf(canvasElement, 'high')).not.toHaveTextContent('Intron');
    await expect(cellOf(canvasElement, 'empty').getByText('-')).toBeVisible();
  },
};

export const French: Story = {
  ...Default,
  globals: { locale: 'fr' },
};
