import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import RelationshipToProbandCell from '@/components/base/data-table/cells/relationship-to-proband-cell';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf, elementOf } from './cell-case';

const meta = {
  title: 'Features/Data Table/Cells/Relationship To Proband',
  component: RelationshipToProbandCell,
  tags: ['vitest'],
} satisfies Meta<typeof RelationshipToProbandCell>;

export default meta;

type Story = StoryObj<typeof meta>;

const expectCases = async (canvasElement: HTMLElement, mother: string, twin: string) => {
  await expect(cellOf(canvasElement, 'known').getByText(mother)).toBeVisible();
  await expect(cellOf(canvasElement, 'twin').getByText(twin)).toBeVisible();
  await expect(cellOf(canvasElement, 'unknown-code').getByText('relationship_x')).toBeVisible();

  const withChild = cellOf(canvasElement, 'with-child');
  await expect(withChild.getByText('Affected marker')).toBeVisible();
  await expect(withChild.getByText(mother)).toBeVisible();

  await expect(elementOf(canvasElement, 'none').textContent).toBe('');
};

export const Default: Story = {
  args: {},
  render: () => (
    <StorySection title="Relationship to proband">
      <CellCasesTable
        cases={[
          { id: 'known', description: 'Known relationship', cell: <RelationshipToProbandCell relationship="mother" /> },
          { id: 'twin', description: 'Twin relationship', cell: <RelationshipToProbandCell relationship="ftwinbro" /> },
          {
            id: 'unknown-code',
            description: 'Unknown relationship code',
            cell: <RelationshipToProbandCell relationship="relationship_x" />,
          },
          {
            id: 'with-child',
            description: 'With an element after the relationship',
            cell: (
              <RelationshipToProbandCell relationship="mother">
                <span>Affected marker</span>
              </RelationshipToProbandCell>
            ),
          },
          { id: 'none', description: 'No value', cell: <RelationshipToProbandCell /> },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    await expectCases(canvasElement, 'Mother', 'Fraternal Twin Brother');
  },
};

export const French: Story = {
  ...Default,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    await expectCases(canvasElement, 'Mère', 'Frère jumeau fraternel');
  },
};
