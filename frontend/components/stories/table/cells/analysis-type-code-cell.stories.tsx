import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import AnalysisTypeCodeCell, {
  AnalysisTypeCodeCellTooltip,
} from '@/components/base/data-table/cells/analysis-type-code-cell';
import { useI18n } from '@/components/hooks/i18n';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf } from './cell-case';

const CODES = ['somatic', 'germline_family', 'germline'] as const;

const meta = {
  title: 'Features/Data Table/Cells/Analysis Type Code',
  component: AnalysisTypeCodeCell,
  tags: ['vitest'],
} satisfies Meta<typeof AnalysisTypeCodeCell>;

export default meta;

type Story = StoryObj<typeof meta>;

const expectCases = async (canvasElement: HTMLElement, labels: string[]) => {
  for (const [index, code] of CODES.entries()) {
    await expect(cellOf(canvasElement, code).getByText(labels[index])).toBeVisible();
  }
  await expect(cellOf(canvasElement, 'empty').getByText('-')).toBeVisible();
};

export const Default: Story = {
  args: { code: undefined },
  render: () => (
    <StorySection title="Analysis type code">
      <CellCasesTable
        cases={[
          ...CODES.map(code => ({ id: code, description: `Code ${code}`, cell: <AnalysisTypeCodeCell code={code} /> })),
          { id: 'empty', description: 'No value', cell: <AnalysisTypeCodeCell code={undefined} /> },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    await expectCases(canvasElement, ['Somatic', 'Germline family', 'Germline solo']);
  },
};

export const French: Story = {
  ...Default,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    await expectCases(canvasElement, ['Somatique', 'Germinal familial', 'Germinal solo']);
  },
};

function HeaderTooltip() {
  const { t } = useI18n();
  return (
    <StorySection title="Column header tooltip">
      <AnalysisTypeCodeCellTooltip t={t} />
    </StorySection>
  );
}

export const HeaderTooltipContent: Story = {
  args: { code: undefined },
  render: () => <HeaderTooltip />,
  play: async ({ canvas }) => {
    for (const label of ['Somatic', 'Germline solo', 'Germline family']) {
      await expect(canvas.getByText(label)).toBeVisible();
    }
  },
};

export const HeaderTooltipContentFrench: Story = {
  ...HeaderTooltipContent,
  globals: { locale: 'fr' },
  play: async ({ canvas }) => {
    for (const label of ['Somatique', 'Germinal solo', 'Germinal familial']) {
      await expect(await canvas.findByText(label)).toBeVisible();
    }
  },
};
