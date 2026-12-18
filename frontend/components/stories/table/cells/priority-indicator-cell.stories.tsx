import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import PriorityIndicatorCell from '@/components/base/data-table/cells/priority-indicator-cell';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf, expectTooltip } from './cell-case';

const PRIORITIES = [
  { code: 'asap', label: 'ASAP' },
  { code: 'routine', label: 'Routine' },
  { code: 'stat', label: 'STAT' },
  { code: 'urgent', label: 'Urgent' },
] as const;

const meta = {
  title: 'Features/Data Table/Cells/Priority Indicator',
  component: PriorityIndicatorCell,
  tags: ['vitest'],
} satisfies Meta<typeof PriorityIndicatorCell>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { code: undefined },
  render: () => (
    <StorySection title="Priority indicator">
      <CellCasesTable
        cases={[
          ...PRIORITIES.map(({ code, label }) => ({
            id: code,
            description: `Priority ${label}`,
            cell: <PriorityIndicatorCell code={code} />,
          })),
          { id: 'empty', description: 'No value', cell: <PriorityIndicatorCell code={undefined} /> },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    for (const { code, label } of PRIORITIES) {
      await expect(cellOf(canvasElement, code).getByRole('button', { name: label })).toBeVisible();
    }
    await expect(cellOf(canvasElement, 'empty').getByText('-')).toBeVisible();
    await expect(cellOf(canvasElement, 'empty').queryByRole('button')).toBeNull();
  },
};

export const Tooltip: Story = {
  ...Default,
  parameters: { screenshot: false },
  play: async ({ canvasElement }) => {
    await expectTooltip(cellOf(canvasElement, 'asap').getByRole('button'), 'As Soon As Possible');
    await expectTooltip(cellOf(canvasElement, 'routine').getByRole('button'), 'Routine Service');
    await expectTooltip(
      cellOf(canvasElement, 'stat').getByRole('button'),
      'The request should be actioned immediately - highest possible priority',
    );
    await expectTooltip(cellOf(canvasElement, 'urgent').getByRole('button'), 'The request should be actioned promptly');
  },
};

export const TooltipFrench: Story = {
  ...Tooltip,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    await expectTooltip(cellOf(canvasElement, 'asap').getByRole('button'), 'Dès que possible');
    await expectTooltip(cellOf(canvasElement, 'routine').getByRole('button'), 'Service de routine');
    await expectTooltip(
      cellOf(canvasElement, 'stat').getByRole('button'),
      'La demande doit être traitée immédiatement, en priorité la plus élevée possible',
    );
    await expectTooltip(cellOf(canvasElement, 'urgent').getByRole('button'), 'La demande doit être traitée rapidement');
  },
};
