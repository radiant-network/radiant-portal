import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';

import AminoAcidChangeCell from '@/components/base/data-table/cells/amino-acid-change-cell';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf } from './cell-case';

const VALUE = 'p.Arg123Cys';
const DESCRIPTION = 'Arginine to cysteine at position 123';
const LONG_VALUE = 'p.Arg123CysfsTer45ExtraLongAminoAcidChange';

const meta = {
  title: 'Features/Data Table/Cells/Amino Acid Change',
  component: AminoAcidChangeCell,
  tags: ['vitest'],
} satisfies Meta<typeof AminoAcidChangeCell>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { value: VALUE },
  render: () => (
    <StorySection title="Amino acid change">
      <CellCasesTable
        cases={[
          { id: 'value', description: 'With a value', cell: <AminoAcidChangeCell value={VALUE} /> },
          {
            id: 'description',
            description: 'With a value and a description, shown in the tooltip',
            cell: <AminoAcidChangeCell value={VALUE} description={DESCRIPTION} />,
          },
          {
            id: 'long',
            description: 'Long value in a narrow container',
            cell: (
              <div className="w-24">
                <AminoAcidChangeCell value={LONG_VALUE} />
              </div>
            ),
          },
          { id: 'empty', description: 'No value', cell: <AminoAcidChangeCell /> },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    await expect(cellOf(canvasElement, 'value').getByText(VALUE)).toBeVisible();

    const description = cellOf(canvasElement, 'description').getByText(DESCRIPTION);
    await expect(description).toHaveClass('sr-only');

    const long = cellOf(canvasElement, 'long').getByText(LONG_VALUE);
    await expect(long.scrollWidth).toBeGreaterThan(long.clientWidth);

    await expect(cellOf(canvasElement, 'empty').getByText('-')).toBeVisible();
  },
};

export const Tooltip: Story = {
  ...Default,
  parameters: { screenshot: false },
  play: async ({ canvasElement }) => {
    await userEvent.hover(cellOf(canvasElement, 'description').getByText(VALUE));
    const tooltip = await within(document.body).findByRole('tooltip');
    await expect(tooltip).toHaveTextContent(DESCRIPTION);
    await expect(tooltip).toHaveTextContent(VALUE);
  },
};
