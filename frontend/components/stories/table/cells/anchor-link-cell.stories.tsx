import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import AnchorLinkCell from '@/components/base/data-table/cells/anchor-link-cell';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf } from './cell-case';

const HREF = 'https://example.org/entries/1';

const meta = {
  title: 'Features/Data Table/Cells/Anchor Link',
  component: AnchorLinkCell,
  tags: ['vitest'],
} satisfies Meta<typeof AnchorLinkCell>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {},
  render: () => (
    <StorySection title="Anchor link">
      <CellCasesTable
        cases={[
          {
            id: 'text',
            description: 'Internal link with a text',
            cell: <AnchorLinkCell href={HREF}>Entry 1</AnchorLinkCell>,
          },
          {
            id: 'external',
            description: 'External link',
            cell: (
              <AnchorLinkCell href={HREF} external>
                External entry
              </AnchorLinkCell>
            ),
          },
          {
            id: 'variant',
            description: 'Secondary variant, large size',
            cell: (
              <AnchorLinkCell href={HREF} variant="secondary" size="lg">
                Secondary large
              </AnchorLinkCell>
            ),
          },
          { id: 'empty', description: 'No link', cell: <AnchorLinkCell /> },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    const text = cellOf(canvasElement, 'text').getByRole('link', { name: 'Entry 1' });
    await expect(text).toHaveAttribute('href', HREF);
    await expect(text).toHaveClass('text-primary', 'text-sm');
    await expect(text.querySelector('svg')).toBeNull();

    const external = cellOf(canvasElement, 'external').getByRole('link', { name: 'External entry' });
    await expect(external).toHaveAttribute('href', HREF);
    await expect(external.querySelector('svg')).toBeInTheDocument();

    const variant = cellOf(canvasElement, 'variant').getByRole('link', { name: 'Secondary large' });
    await expect(variant).toHaveClass('text-foreground', 'text-lg');

    await expect(cellOf(canvasElement, 'empty').getByText('-')).toBeVisible();
  },
};
