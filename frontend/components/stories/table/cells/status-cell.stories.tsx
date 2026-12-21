import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import { CaseStatus } from '@/api/api';
import StatusCell from '@/components/base/data-table/cells/status-cell';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf } from './cell-case';

const STATUSES = Object.values(CaseStatus);

const statusCase = (status: CaseStatus) => ({
  id: status,
  description: `Status ${status.replaceAll('_', ' ')}`,
  cell: <StatusCell status={status} />,
});

const meta = {
  title: 'Features/Data Table/Cells/Status',
  component: StatusCell,
  tags: ['vitest'],
} satisfies Meta<typeof StatusCell>;

export default meta;

type Story = StoryObj<typeof meta>;

const expectCases = async (canvasElement: HTMLElement, labels: Record<CaseStatus, string>) => {
  for (const status of STATUSES) {
    await expect(cellOf(canvasElement, status).getByText(labels[status])).toBeVisible();
  }
  await expect(cellOf(canvasElement, 'empty').getByText('-')).toBeVisible();
};

export const Default: Story = {
  args: { status: undefined },
  render: () => (
    <StorySection title="Status">
      <CellCasesTable
        cases={[
          ...STATUSES.map(statusCase),
          { id: 'empty', description: 'No value', cell: <StatusCell status={undefined} /> },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    await expectCases(canvasElement, {
      draft: 'Draft',
      submitted: 'Pending',
      processing: 'Processing',
      in_progress: 'In Progress',
      in_review: 'In Review',
      completed: 'Closed',
      resolved: 'Resolved',
      unresolved: 'Unresolved',
      inconclusive: 'Inconclusive',
      reopened: 'Reopened',
      revoked: 'Cancelled',
    });
  },
};

export const French: Story = {
  ...Default,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    await expectCases(canvasElement, {
      draft: 'En brouillon',
      submitted: 'En attente',
      processing: 'En traitement',
      in_progress: 'En cours',
      in_review: 'En révision',
      completed: 'Complété',
      resolved: 'Résolu',
      unresolved: 'Non résolu',
      inconclusive: 'Non concluant',
      reopened: 'Rouvert',
      revoked: 'Annulé',
    });
  },
};
