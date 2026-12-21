import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor } from 'storybook/test';

import NumberCell from '@/components/base/data-table/cells/number-cell';
import { useI18n } from '@/components/hooks/i18n';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf } from './cell-case';

const meta = {
  title: 'Features/Data Table/Cells/Number',
  component: NumberCell,
  tags: ['vitest'],
} satisfies Meta<typeof NumberCell>;

export default meta;

type Story = StoryObj<typeof meta>;

const expectCases = async (canvasElement: HTMLElement, expected: Record<string, string>) => {
  for (const [name, text] of Object.entries(expected)) {
    await waitFor(() => expect(cellOf(canvasElement, name).getByText(text)).toBeVisible());
  }
  await expect(cellOf(canvasElement, 'empty').getByText('-')).toBeVisible();
};

// NumberCell formats with the global language without subscribing to it: the story re-renders it on a language switch.
function NumberCases() {
  useI18n();

  return (
    <StorySection title="Number">
      <CellCasesTable
        cases={[
          { id: 'integer', description: 'Integer', cell: <NumberCell value={42} /> },
          { id: 'decimals', description: 'Decimals', cell: <NumberCell value={3.14159} /> },
          {
            id: 'no-fraction-digits',
            description: 'Without fraction digits',
            cell: <NumberCell value={1234.56} fractionDigits={0} />,
          },
          { id: 'large', description: 'Large number', cell: <NumberCell value={1234567.891} /> },
          { id: 'zero', description: 'Zero', cell: <NumberCell value={0} /> },
          { id: 'negative', description: 'Negative number', cell: <NumberCell value={-5.5} /> },
          { id: 'empty', description: 'No value', cell: <NumberCell /> },
        ]}
      />
    </StorySection>
  );
}

export const Default: Story = {
  args: {},
  render: () => <NumberCases />,
  play: async ({ canvasElement }) => {
    await expectCases(canvasElement, {
      integer: '42.00',
      decimals: '3.14',
      'no-fraction-digits': '1,235',
      large: '1,234,567.89',
      zero: '0.00',
      negative: '-5.50',
    });
  },
};

export const French: Story = {
  ...Default,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    await expectCases(canvasElement, {
      integer: '42,00',
      decimals: '3,14',
      'no-fraction-digits': '1 235',
      large: '1 234 567,89',
      zero: '0,00',
      negative: '-5,50',
    });
  },
};
