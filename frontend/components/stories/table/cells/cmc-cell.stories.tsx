import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import CmcCell from '@/components/base/data-table/cells/cmc-cell';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf, elementOf } from './cell-case';

const MUTATION_URL = 'https://cancer.sanger.ac.uk/cosmic/mutation/overview?id=12345';

const meta = {
  title: 'Features/Data Table/Cells/CMC',
  component: CmcCell,
  tags: ['vitest'],
} satisfies Meta<typeof CmcCell>;

export default meta;

type Story = StoryObj<typeof meta>;

const expectCases = async (canvasElement: HTMLElement, linkLabel: string, singleLinkLabel: string) => {
  const link = cellOf(canvasElement, 'link').getByRole('link', { name: linkLabel });
  await expect(link).toHaveAttribute('href', MUTATION_URL);
  await expect(link).toHaveTextContent('12');
  await expect(elementOf(canvasElement, 'link')).toHaveTextContent(/^12\s*\(1\.23e-2\)$/);

  await expect(cellOf(canvasElement, 'single').getByRole('link', { name: singleLinkLabel })).toBeVisible();

  await expect(cellOf(canvasElement, 'no-url').queryByRole('link')).toBeNull();
  await expect(elementOf(canvasElement, 'no-url')).toHaveTextContent(/^5\s*\(5\.00e-1\)$/);

  await expect(elementOf(canvasElement, 'ratio-zero')).toHaveTextContent(/^3\s*\(0\)$/);
  await expect(elementOf(canvasElement, 'no-ratio')).toHaveTextContent(/^3$/);
  await expect(elementOf(canvasElement, 'mutated-zero')).toHaveTextContent(/^0\s*\(0\)$/);
  await expect(cellOf(canvasElement, 'empty').getByText('-')).toBeVisible();
};

export const Default: Story = {
  args: {},
  render: () => (
    <StorySection title="CMC">
      <CellCasesTable
        cases={[
          {
            id: 'link',
            description: 'With a COSMIC link',
            cell: <CmcCell sampleMutated={12} sampleRatio={0.0123} mutationUrl={MUTATION_URL} />,
          },
          {
            id: 'single',
            description: 'With a single mutated sample',
            cell: <CmcCell sampleMutated={1} sampleRatio={0.5} mutationUrl={MUTATION_URL} />,
          },
          { id: 'no-url', description: 'No COSMIC link', cell: <CmcCell sampleMutated={5} sampleRatio={0.5} /> },
          { id: 'ratio-zero', description: 'Ratio of 0', cell: <CmcCell sampleMutated={3} sampleRatio={0} /> },
          { id: 'no-ratio', description: 'No ratio', cell: <CmcCell sampleMutated={3} /> },
          { id: 'mutated-zero', description: 'No mutated sample', cell: <CmcCell sampleMutated={0} sampleRatio={0} /> },
          { id: 'empty', description: 'No value', cell: <CmcCell /> },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    await expectCases(
      canvasElement,
      '12 COSMIC samples, open in COSMIC (new tab)',
      '1 COSMIC sample, open in COSMIC (new tab)',
    );
  },
};

export const French: Story = {
  ...Default,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    await expectCases(
      canvasElement,
      '12 échantillons COSMIC, ouvrir dans COSMIC (nouvel onglet)',
      '1 échantillon COSMIC, ouvrir dans COSMIC (nouvel onglet)',
    );
  },
};
