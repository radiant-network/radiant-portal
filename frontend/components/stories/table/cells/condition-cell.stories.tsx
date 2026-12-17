import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import ConditionCell from '@/components/base/data-table/cells/condition-cell';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf, elementOf } from './cell-case';

const HPO_URL = 'http://purl.obolibrary.org/obo/HP_0001250';

const meta = {
  title: 'Features/Data Table/Cells/Condition',
  component: ConditionCell,
  tags: ['vitest'],
} satisfies Meta<typeof ConditionCell>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {},
  render: () => (
    <StorySection title="Condition">
      <CellCasesTable
        cases={[
          {
            id: 'condition',
            description: 'With a condition code and name',
            cell: <ConditionCell conditionId="HP:0001250" conditionName="Seizure" />,
          },
          { id: 'empty', description: 'No value', cell: <ConditionCell /> },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    const condition = cellOf(canvasElement, 'condition');
    await expect(condition.getByRole('link', { name: 'Seizure' })).toHaveAttribute('href', HPO_URL);
    await expect(condition.getByRole('link', { name: 'HP:0001250' })).toHaveAttribute('href', HPO_URL);
    await expect(elementOf(canvasElement, 'condition')).toHaveTextContent('Seizure (HP:0001250)');

    await expect(cellOf(canvasElement, 'empty').getByText('-')).toBeVisible();
  },
};
