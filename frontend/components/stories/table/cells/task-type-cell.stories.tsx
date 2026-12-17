import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import TaskTypeCell from '@/components/base/data-table/cells/task-type-cell';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf } from './cell-case';

const SHORT_NAME = 'alignment';
const LONG_NAME = 'somatic_variant_calling_with_a_very_long_name';

const meta = {
  title: 'Features/Data Table/Cells/Task Type',
  component: TaskTypeCell,
  tags: ['vitest'],
} satisfies Meta<typeof TaskTypeCell>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {},
  render: () => (
    <StorySection title="Task type">
      <CellCasesTable
        cases={[
          { id: 'short', description: 'Short name', cell: <TaskTypeCell name={SHORT_NAME} /> },
          {
            id: 'long',
            description: 'Long name in a narrow container',
            cell: (
              <div className="w-32">
                <TaskTypeCell name={LONG_NAME} />
              </div>
            ),
          },
          { id: 'empty', description: 'No value', cell: <TaskTypeCell /> },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    await expect(cellOf(canvasElement, 'short').getByText(SHORT_NAME)).toBeVisible();

    const long = cellOf(canvasElement, 'long').getByText(LONG_NAME);
    await expect(long.scrollWidth).toBeGreaterThan(long.clientWidth);

    await expect(cellOf(canvasElement, 'empty').getByText('-')).toBeVisible();
  },
};

export const Tooltip: Story = {
  ...Default,
  parameters: { screenshot: false },
  play: async ({ canvasElement }) => {
    const short = cellOf(canvasElement, 'short').getByText(SHORT_NAME);
    await userEvent.hover(short);
    await waitFor(() => expect(short).toHaveAttribute('data-state', 'delayed-open'));
    await expect(within(document.body).queryByRole('tooltip')).toBeNull();
    await userEvent.unhover(short);

    await userEvent.hover(cellOf(canvasElement, 'long').getByText(LONG_NAME));
    await expect(await within(document.body).findByRole('tooltip')).toHaveTextContent(LONG_NAME);
  },
};
