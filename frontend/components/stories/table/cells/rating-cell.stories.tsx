import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import RatingCell from '@/components/base/data-table/cells/rating-cell';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf, elementOf, expectTooltip } from './cell-case';

const RATINGS = [0, 1, 2, 3, 4];

const meta = {
  title: 'Features/Data Table/Cells/Rating',
  component: RatingCell,
  tags: ['vitest'],
} satisfies Meta<typeof RatingCell>;

export default meta;

type Story = StoryObj<typeof meta>;

const expectCases = async (canvasElement: HTMLElement, name: (rating: number) => string) => {
  for (const rating of RATINGS) {
    const cell = cellOf(canvasElement, `rating-${rating}`);
    await expect(cell.getByRole('img', { name: name(rating) })).toBeVisible();
    await expect(elementOf(canvasElement, `rating-${rating}`).querySelectorAll('svg')).toHaveLength(4);
    await expect(elementOf(canvasElement, `rating-${rating}`).querySelectorAll('svg.fill-bookmark-amber')).toHaveLength(
      rating,
    );
  }
  await expect(cellOf(canvasElement, 'tooltip').getByRole('button', { name: name(3) })).toBeVisible();
};

export const Default: Story = {
  args: {},
  render: () => (
    <StorySection title="Rating">
      <CellCasesTable
        cases={[
          ...RATINGS.map(rating => ({
            id: `rating-${rating}`,
            description: `Rating of ${rating}`,
            cell: <RatingCell rating={rating} />,
          })),
          {
            id: 'tooltip',
            description: 'With a tooltip',
            cell: <RatingCell rating={3} tooltip="Criteria provided, multiple submitters" />,
          },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    await expectCases(canvasElement, rating => `${rating} out of 4`);
  },
};

export const French: Story = {
  ...Default,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    await expectCases(canvasElement, rating => `${rating} sur 4`);
  },
};

export const Tooltip: Story = {
  ...Default,
  parameters: { screenshot: false },
  play: async ({ canvasElement }) => {
    await expectTooltip(cellOf(canvasElement, 'tooltip').getByRole('button'), 'Criteria provided, multiple submitters');
  },
};
