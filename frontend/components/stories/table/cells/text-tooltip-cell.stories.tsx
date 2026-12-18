import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import TextTooltipCell from '@/components/base/data-table/cells/text-tooltip-cell';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf, expectTooltip } from './cell-case';

const meta = {
  title: 'Features/Data Table/Cells/Text Tooltip',
  component: TextTooltipCell,
  tags: ['vitest'],
} satisfies Meta<typeof TextTooltipCell>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { children: 'Text' },
  render: () => (
    <StorySection title="Text tooltip">
      <CellCasesTable
        cases={[
          { id: 'plain', description: 'Plain text', cell: <TextTooltipCell>Plain text</TextTooltipCell> },
          {
            id: 'tooltip',
            description: 'With a tooltip',
            cell: <TextTooltipCell tooltipText="Explains the text">Text with tooltip</TextTooltipCell>,
          },
          {
            id: 'as-child',
            description: 'Tooltip on a child element',
            cell: (
              <TextTooltipCell tooltipText="Explains the child" asChild>
                <em>Child with tooltip</em>
              </TextTooltipCell>
            ),
          },
          { id: 'empty', description: 'Empty text', cell: <TextTooltipCell>{''}</TextTooltipCell> },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    await expect(cellOf(canvasElement, 'plain').getByText('Plain text')).toBeVisible();
    await expect(cellOf(canvasElement, 'plain').queryByRole('button')).toBeNull();

    await expect(cellOf(canvasElement, 'tooltip').getByRole('button', { name: 'Text with tooltip' })).toBeVisible();

    const asChild = cellOf(canvasElement, 'as-child').getByText('Child with tooltip');
    await expect(asChild.tagName).toBe('EM');
    await expect(cellOf(canvasElement, 'as-child').queryByRole('button')).toBeNull();

    await expect(cellOf(canvasElement, 'empty').getByText('-')).toBeVisible();
  },
};

export const Tooltip: Story = {
  ...Default,
  parameters: { screenshot: false },
  play: async ({ canvasElement }) => {
    await expectTooltip(cellOf(canvasElement, 'tooltip').getByRole('button'), 'Explains the text');
    await expectTooltip(cellOf(canvasElement, 'as-child').getByText('Child with tooltip'), 'Explains the child');
  },
};
