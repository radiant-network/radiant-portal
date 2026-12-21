import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import CaseLinkCell from '@/components/base/data-table/cells/case-link-cell';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf } from './cell-case';

const meta = {
  title: 'Features/Data Table/Cells/Case Link',
  component: CaseLinkCell,
  tags: ['vitest'],
} satisfies Meta<typeof CaseLinkCell>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { caseId: 42, children: 'Case 42' },
  render: () => (
    <StorySection title="Case link">
      <CellCasesTable
        cases={[
          { id: 'link', description: 'Link to the case page', cell: <CaseLinkCell caseId={42}>Case 42</CaseLinkCell> },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    const link = cellOf(canvasElement, 'link').getByRole('link', { name: 'Case 42' });
    await expect(link).toHaveAttribute('href', '/radiant/case/entity/42');
  },
};
