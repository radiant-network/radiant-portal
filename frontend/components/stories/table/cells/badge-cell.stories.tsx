import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';

import BadgeCell from '@/components/base/data-table/cells/badge-cell';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf } from './cell-case';

const meta = {
  title: 'Features/Data Table/Cells/Badge',
  component: BadgeCell,
  tags: ['vitest'],
} satisfies Meta<typeof BadgeCell>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {},
  render: () => (
    <StorySection title="Badge">
      <CellCasesTable
        cases={[
          { id: 'default', description: 'Default variant', cell: <BadgeCell>Default</BadgeCell> },
          { id: 'variant', description: 'Green variant', cell: <BadgeCell variant="green">Green</BadgeCell> },
          {
            id: 'tooltip',
            description: 'Secondary variant with a tooltip',
            cell: (
              <BadgeCell variant="secondary" tooltip="Explains the badge">
                With tooltip
              </BadgeCell>
            ),
          },
          { id: 'empty', description: 'No value', cell: <BadgeCell /> },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    await expect(cellOf(canvasElement, 'default').getByText('Default')).toHaveClass('bg-primary');
    await expect(cellOf(canvasElement, 'variant').getByText('Green')).toHaveClass('bg-badge-green');
    await expect(cellOf(canvasElement, 'default').queryByRole('button')).toBeNull();
    await expect(cellOf(canvasElement, 'empty').getByText('-')).toBeVisible();
  },
};

export const Tooltip: Story = {
  ...Default,
  parameters: { screenshot: false },
  play: async ({ canvasElement }) => {
    await userEvent.hover(cellOf(canvasElement, 'tooltip').getByRole('button', { name: 'With tooltip' }));
    await expect(await within(document.body).findByRole('tooltip')).toHaveTextContent('Explains the badge');
  },
};
