import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import PhenotypeConditionLinkCell from '@/components/base/data-table/cells/phenotype-condition-link-cell';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf } from './cell-case';

const HPO_URL = 'http://purl.obolibrary.org/obo/HP_0001250';

const meta = {
  title: 'Features/Data Table/Cells/Phenotype Condition Link',
  component: PhenotypeConditionLinkCell,
  tags: ['vitest'],
} satisfies Meta<typeof PhenotypeConditionLinkCell>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {},
  render: () => (
    <StorySection title="Phenotype condition link">
      <CellCasesTable
        cases={[
          {
            id: 'with-code',
            description: 'With the code',
            cell: <PhenotypeConditionLinkCell name="Seizure" code="HP:0001250" />,
          },
          {
            id: 'without-code',
            description: 'Code hidden',
            cell: <PhenotypeConditionLinkCell name="Seizure" code="HP:0001250" showCode={false} />,
          },
          { id: 'empty', description: 'No value', cell: <PhenotypeConditionLinkCell /> },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    const withCode = cellOf(canvasElement, 'with-code').getByRole('link', { name: 'Seizure (HP:0001250)' });
    await expect(withCode).toHaveAttribute('href', HPO_URL);

    const withoutCode = cellOf(canvasElement, 'without-code').getByRole('link', { name: 'Seizure' });
    await expect(withoutCode).toHaveAttribute('href', HPO_URL);

    await expect(cellOf(canvasElement, 'empty').getByText('-')).toBeVisible();
  },
};
