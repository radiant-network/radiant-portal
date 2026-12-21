import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import SomaticFrequencyCell from '@/components/base/data-table/cells/somatic-frequency-cell';
import SomaticGermlineFrequencyCell from '@/components/base/data-table/cells/somatic-germline-frequency-cell';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf } from './cell-case';

const LOCUS = '1-12345-A-T';
const VARIANT_PATH = '/radiant/variants/entity/1-12345-A-T?tab=patients';

const meta = {
  title: 'Features/Data Table/Cells/Somatic Frequency',
  component: SomaticFrequencyCell,
  tags: ['vitest'],
} satisfies Meta<typeof SomaticFrequencyCell>;

export default meta;

type Story = StoryObj<typeof meta>;

const expectCases = async (canvasElement: HTMLElement, href: string) => {
  const link = cellOf(canvasElement, 'link').getByRole('link', { name: '3 (1.23e-2)' });
  await expect(link).toHaveAttribute('href', href);

  await expect(cellOf(canvasElement, 'frequency-zero').getByRole('link', { name: '3 (0)' })).toHaveAttribute(
    'href',
    href,
  );

  for (const name of ['no-count', 'no-frequency', 'no-locus']) {
    await expect(cellOf(canvasElement, name).getByText('-')).toBeVisible();
    await expect(cellOf(canvasElement, name).queryByRole('link')).toBeNull();
  }
};

export const SomaticFrequency: Story = {
  args: {},
  render: () => (
    <StorySection title="Somatic frequency">
      <CellCasesTable
        cases={[
          {
            id: 'link',
            description: 'With a link to the variant',
            cell: <SomaticFrequencyCell pc={3} pf={0.0123} locusId={LOCUS} />,
          },
          {
            id: 'frequency-zero',
            description: 'Frequency of 0',
            cell: <SomaticFrequencyCell pc={3} pf={0} locusId={LOCUS} />,
          },
          { id: 'no-count', description: 'No count', cell: <SomaticFrequencyCell pf={0.5} locusId={LOCUS} /> },
          { id: 'no-frequency', description: 'No frequency', cell: <SomaticFrequencyCell pc={3} locusId={LOCUS} /> },
          { id: 'no-locus', description: 'No locus', cell: <SomaticFrequencyCell pc={3} pf={0.5} /> },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    await expectCases(canvasElement, `${VARIANT_PATH}&cases=OtherCases`);
  },
};

export const SomaticGermlineFrequency: Story = {
  render: () => (
    <StorySection title="Somatic germline frequency">
      <CellCasesTable
        cases={[
          {
            id: 'link',
            description: 'With a link to the variant',
            cell: <SomaticGermlineFrequencyCell pc={3} pf={0.0123} locusId={LOCUS} />,
          },
          {
            id: 'frequency-zero',
            description: 'Frequency of 0',
            cell: <SomaticGermlineFrequencyCell pc={3} pf={0} locusId={LOCUS} />,
          },
          { id: 'no-count', description: 'No count', cell: <SomaticGermlineFrequencyCell pf={0.5} locusId={LOCUS} /> },
          {
            id: 'no-frequency',
            description: 'No frequency',
            cell: <SomaticGermlineFrequencyCell pc={3} locusId={LOCUS} />,
          },
          { id: 'no-locus', description: 'No locus', cell: <SomaticGermlineFrequencyCell pc={3} pf={0.5} /> },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    await expectCases(canvasElement, `${VARIANT_PATH}&cases=InterpretedCases`);
  },
};
