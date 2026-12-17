import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import ManeCell from '@/components/base/data-table/cells/mane-cell';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf, expectTooltip } from './cell-case';

const meta = {
  title: 'Features/Data Table/Cells/MANE',
  component: ManeCell,
  tags: ['vitest'],
} satisfies Meta<typeof ManeCell>;

export default meta;

type Story = StoryObj<typeof meta>;

type Labels = { canonical: string; select: string; plus: string };

const EN: Labels = { canonical: 'Canonical transcript', select: 'Mane Select', plus: 'Mane Plus' };
const FR: Labels = { canonical: 'Transcrit canonique', select: 'Mane Select', plus: 'Mane Plus' };

const expectButtons = async (canvasElement: HTMLElement, name: string, expected: string[]) => {
  const buttons = cellOf(canvasElement, name).queryAllByRole('button');
  await expect(buttons.map(button => button.getAttribute('aria-label'))).toEqual(expected);
};

const expectCases = async (canvasElement: HTMLElement, labels: Labels) => {
  await expectButtons(canvasElement, 'canonical', [labels.canonical]);
  await expectButtons(canvasElement, 'mane-select', [labels.select]);
  await expectButtons(canvasElement, 'mane-plus', [labels.plus]);
  await expectButtons(canvasElement, 'all', [labels.canonical, labels.select, labels.plus]);
  await expectButtons(canvasElement, 'none', []);
  await expect(cellOf(canvasElement, 'none').getByText('-')).toBeVisible();
};

export const Default: Story = {
  args: {},
  render: () => (
    <StorySection title="MANE">
      <CellCasesTable
        cases={[
          { id: 'canonical', description: 'Canonical transcript', cell: <ManeCell isCanonical /> },
          { id: 'mane-select', description: 'MANE Select transcript', cell: <ManeCell isManeSelect /> },
          { id: 'mane-plus', description: 'MANE Plus transcript', cell: <ManeCell isManePlus /> },
          {
            id: 'all',
            description: 'Canonical, MANE Select and MANE Plus',
            cell: <ManeCell isCanonical isManeSelect isManePlus />,
          },
          { id: 'none', description: 'None of the three', cell: <ManeCell /> },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    await expectCases(canvasElement, EN);
  },
};

export const French: Story = {
  ...Default,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    await expectCases(canvasElement, FR);
  },
};

const expectTooltips = async (canvasElement: HTMLElement, labels: Labels) => {
  const all = cellOf(canvasElement, 'all');
  await expectTooltip(all.getByRole('button', { name: labels.canonical }), labels.canonical);
  await expectTooltip(all.getByRole('button', { name: labels.select }), labels.select);
  await expectTooltip(all.getByRole('button', { name: labels.plus }), labels.plus);
};

export const Tooltips: Story = {
  ...Default,
  parameters: { screenshot: false },
  play: async ({ canvasElement }) => {
    await expectTooltips(canvasElement, EN);
  },
};

export const TooltipsFrench: Story = {
  ...Tooltips,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    await expectTooltips(canvasElement, FR);
  },
};
