import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor } from 'storybook/test';

import NumberListCell from '@/components/base/data-table/cells/number-list-cell';
import { useI18n } from '@/components/hooks/i18n';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf, elementOf } from './cell-case';

const meta = {
  title: 'Features/Data Table/Cells/Number List',
  component: NumberListCell,
  tags: ['vitest'],
} satisfies Meta<typeof NumberListCell>;

export default meta;

type Story = StoryObj<typeof meta>;

const expectCases = async (canvasElement: HTMLElement, one: string, many: string[], noDecimals: string) => {
  await waitFor(() => expect(cellOf(canvasElement, 'one').getByText(one)).toBeVisible());
  await expect(elementOf(canvasElement, 'one').querySelectorAll('[data-orientation="vertical"]')).toHaveLength(0);

  for (const value of many) {
    await waitFor(() => expect(cellOf(canvasElement, 'many').getByText(value)).toBeVisible());
  }
  await expect(elementOf(canvasElement, 'many').querySelectorAll('[data-orientation="vertical"]')).toHaveLength(2);

  await waitFor(() => expect(cellOf(canvasElement, 'no-fraction-digits').getByText(noDecimals)).toBeVisible());

  await expect(cellOf(canvasElement, 'empty-list').getByText('-')).toBeVisible();
  await expect(cellOf(canvasElement, 'undefined').getByText('-')).toBeVisible();
};

// NumberCell formats with the global language without subscribing to it: the story re-renders it on a language switch.
function NumberListCases() {
  useI18n();

  return (
    <StorySection title="Number list">
      <CellCasesTable
        cases={[
          { id: 'one', description: 'One value', cell: <NumberListCell values={[1.5]} /> },
          { id: 'many', description: 'Several values', cell: <NumberListCell values={[1, 2.5, 1000]} /> },
          {
            id: 'no-fraction-digits',
            description: 'Without fraction digits',
            cell: <NumberListCell values={[7.4]} fractionDigits={0} />,
          },
          { id: 'empty-list', description: 'Empty list', cell: <NumberListCell values={[]} /> },
          { id: 'undefined', description: 'No list', cell: <NumberListCell /> },
        ]}
      />
    </StorySection>
  );
}

export const Default: Story = {
  args: {},
  render: () => <NumberListCases />,
  play: async ({ canvasElement }) => {
    await expectCases(canvasElement, '1.50', ['1.00', '2.50', '1,000.00'], '7');
  },
};

export const French: Story = {
  ...Default,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    await expectCases(canvasElement, '1,50', ['1,00', '2,50', '1 000,00'], '7');
  },
};
