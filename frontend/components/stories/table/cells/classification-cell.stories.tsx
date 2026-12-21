import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import ClassificationCell from '@/components/base/data-table/cells/classification-cell';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf, elementOf, expectTooltip } from './cell-case';

const meta = {
  title: 'Features/Data Table/Cells/Classification',
  component: ClassificationCell,
  tags: ['vitest'],
} satisfies Meta<typeof ClassificationCell>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { codes: [] },
  render: () => (
    <StorySection title="Classification">
      <CellCasesTable
        cases={[
          {
            id: 'several',
            description: 'Several classifications',
            cell: (
              <ClassificationCell codes={['pathogenic', 'likely_pathogenic', 'uncertain_significance', 'benign']} />
            ),
          },
          {
            id: 'loinc',
            description: 'Classification given as a LOINC code',
            cell: <ClassificationCell codes={['LA6668-3']} />,
          },
          {
            id: 'unknown',
            description: 'Unknown classification code',
            cell: <ClassificationCell codes={['not_a_classification']} />,
          },
          {
            id: 'with-blank',
            description: 'A blank code among valid ones',
            cell: <ClassificationCell codes={['pathogenic', '']} />,
          },
          {
            id: 'duplicate',
            description: 'The same code twice',
            cell: <ClassificationCell codes={['pathogenic', 'pathogenic']} />,
          },
          { id: 'empty-list', description: 'Empty list', cell: <ClassificationCell codes={[]} /> },
          { id: 'blanks-only', description: 'Blank codes only', cell: <ClassificationCell codes={['', null]} /> },
          { id: 'null', description: 'No list', cell: <ClassificationCell codes={null} /> },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    const several = cellOf(canvasElement, 'several');
    await expect(several.getByText('P')).toHaveClass('bg-badge-red');
    await expect(several.getByText('LP')).toHaveClass('bg-badge-orange');
    await expect(several.getByText('VUS')).toHaveClass('bg-badge-yellow');
    await expect(several.getByText('B', { exact: true })).toHaveClass('bg-badge-green');

    await expect(cellOf(canvasElement, 'loinc').getByText('P')).toHaveClass('bg-badge-red');
    await expect(cellOf(canvasElement, 'unknown').getByText('ND')).toBeVisible();

    const withBlank = cellOf(canvasElement, 'with-blank');
    await expect(withBlank.getByText('P')).toBeVisible();
    await expect(withBlank.getAllByRole('button')).toHaveLength(1);
    await expect(cellOf(canvasElement, 'duplicate').getAllByRole('button')).toHaveLength(1);

    for (const name of ['empty-list', 'blanks-only', 'null']) {
      await expect(cellOf(canvasElement, name).getByText('-')).toBeVisible();
      await expect(cellOf(canvasElement, name).queryByRole('button')).toBeNull();
    }
    await expect(elementOf(canvasElement, 'blanks-only')).not.toHaveTextContent('ND');
  },
};

export const French: Story = {
  ...Default,
  globals: { locale: 'fr' },
};

export const Tooltip: Story = {
  ...Default,
  parameters: { screenshot: false },
  play: async ({ canvasElement }) => {
    const several = cellOf(canvasElement, 'several');
    await expectTooltip(several.getByText('P'), 'Pathogenic');
    await expectTooltip(several.getByText('LP'), 'Likely Pathogenic');
    await expectTooltip(several.getByText('VUS'), 'Uncertain Significance');
  },
};

export const TooltipFrench: Story = {
  ...Tooltip,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    const several = cellOf(canvasElement, 'several');
    await expectTooltip(several.getByText('P'), 'Pathogénique');
    await expectTooltip(several.getByText('LP'), 'Probablement pathogénique');
    await expectTooltip(several.getByText('VUS'), 'De signification incertaine');
  },
};
