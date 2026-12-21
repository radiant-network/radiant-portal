import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import BadgeListCell from '@/components/base/data-table/cells/badge-list-cell';
import { useI18n } from '@/components/hooks/i18n';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf } from './cell-case';

const meta = {
  title: 'Features/Data Table/Cells/Badge List',
  component: BadgeListCell,
  tags: ['vitest'],
} satisfies Meta<typeof BadgeListCell>;

export default meta;

type Story = StoryObj<typeof meta>;

function BadgeListCases() {
  const { t } = useI18n();
  const translate = (codes: string[]) => codes.map(code => t(`common.relationships.${code}`, code));

  return (
    <StorySection title="Badge list">
      <CellCasesTable
        cases={[
          {
            id: 'one',
            description: 'One badge',
            cell: <BadgeListCell variant="outline" badges={translate(['proband'])} />,
          },
          {
            id: 'many',
            description: 'Several badges',
            cell: <BadgeListCell variant="outline" badges={translate(['proband', 'mother', 'father'])} />,
          },
          { id: 'empty-list', description: 'Empty list', cell: <BadgeListCell badges={[]} /> },
          { id: 'undefined', description: 'No list', cell: <BadgeListCell /> },
        ]}
      />
    </StorySection>
  );
}

const expectCases = async (canvasElement: HTMLElement, proband: string, mother: string, father: string) => {
  await expect(cellOf(canvasElement, 'one').getAllByText(/./)).toHaveLength(1);
  await expect(cellOf(canvasElement, 'one').getByText(proband)).toBeVisible();

  const many = cellOf(canvasElement, 'many');
  for (const label of [proband, mother, father]) {
    await expect(many.getByText(label)).toBeVisible();
  }
  await expect(many.getAllByText(/./)).toHaveLength(3);

  await expect(cellOf(canvasElement, 'empty-list').getByText('-')).toBeVisible();
  await expect(cellOf(canvasElement, 'undefined').getByText('-')).toBeVisible();
};

export const Default: Story = {
  args: {},
  render: () => <BadgeListCases />,
  play: async ({ canvasElement }) => {
    await expectCases(canvasElement, 'Proband', 'Mother', 'Father');
  },
};

export const French: Story = {
  ...Default,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    await expectCases(canvasElement, 'Cas index', 'Mère', 'Père');
  },
};
