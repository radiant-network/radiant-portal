import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import AffectedStatusCell from '@/components/base/data-table/cells/affected-status-cell';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf } from './cell-case';

const STATUSES = ['affected', 'non_affected', 'unknown'] as const;

const meta = {
  title: 'Features/Data Table/Cells/Affected Status',
  component: AffectedStatusCell,
  tags: ['vitest'],
} satisfies Meta<typeof AffectedStatusCell>;

export default meta;

type Story = StoryObj<typeof meta>;

const expectCases = async (canvasElement: HTMLElement, labels: string[]) => {
  for (const [index, status] of STATUSES.entries()) {
    await expect(cellOf(canvasElement, status).getByText(labels[index])).toBeVisible();
  }
  await expect(cellOf(canvasElement, 'empty').getByText('-')).toBeVisible();
};

export const Default: Story = {
  args: { status: undefined },
  render: () => (
    <StorySection title="Affected status">
      <CellCasesTable
        cases={[
          ...STATUSES.map(status => ({
            id: status,
            description: `Status ${status.replaceAll('_', ' ')}`,
            cell: <AffectedStatusCell status={status} />,
          })),
          { id: 'empty', description: 'No value', cell: <AffectedStatusCell status={undefined} /> },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    await expectCases(canvasElement, ['Affected', 'Unaffected', 'Unknown']);
  },
};

export const French: Story = {
  ...Default,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    await expectCases(canvasElement, ['Atteint', 'Non atteint', 'Inconnu']);
  },
};
