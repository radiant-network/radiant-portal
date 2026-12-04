import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';

import { SqonOpEnum } from '@/api/api';
import QueryPillValues from '@/components/base/query-builder/pills/values/query-pill-values';
import type { IValueFacet } from '@/components/base/query-builder/type';

import { StoryLabel, StorySection } from '../story-section';

const GENE_PILL = { content: { field: 'symbol', value: ['ITGB4'] }, op: SqonOpEnum.In } as IValueFacet;
const FILTER_PILL = { content: { field: 'filter', value: ['PASS'] }, op: SqonOpEnum.In } as IValueFacet;

const meta = {
  title: 'Components/Query Builder/Query Pill Values',
  component: QueryPillValues,
  tags: ['vitest'],
  args: { sqon: GENE_PILL },
} satisfies Meta<typeof QueryPillValues>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <StorySection
      title="Query pill values"
      description="Identifiers keep their case, other untranslated values do not."
    >
      <div className="flex flex-col items-start gap-2">
        <StoryLabel>Gene symbol</StoryLabel>
        <QueryPillValues sqon={GENE_PILL} data-testid="gene-pill" />
        <StoryLabel>Untranslated value</StoryLabel>
        <QueryPillValues sqon={FILTER_PILL} data-testid="filter-pill" />
      </div>
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('gene-pill')).toHaveTextContent(/^ITGB4$/);
    await expect(canvas.getByTestId('filter-pill')).toHaveTextContent(/^pass$/);
  },
};
