import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import CohortCell from '@/components/base/data-table/cells/cohort-cell';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf } from './cell-case';

const LOCUS = '5-90855813-C-G';

const meta = {
  title: 'Features/Data Table/Cells/Cohort',
  component: CohortCell,
  tags: ['vitest'],
} satisfies Meta<typeof CohortCell>;

export default meta;

type Story = StoryObj<typeof meta>;

const expectCases = async (
  canvasElement: HTMLElement,
  labels: { topmed: string; gnomad: string; thousandGenomes: string },
) => {
  const topmed = cellOf(canvasElement, 'topmed').getByRole('link', { name: labels.topmed });
  await expect(topmed).toHaveAttribute('href', 'https://bravo.sph.umich.edu/freeze8/hg38/variant/snv/5-90855813-C-G');
  await expect(topmed).toHaveAttribute('target', '_blank');
  await expect(topmed).toHaveAttribute('rel', 'noreferrer');

  const gnomad = cellOf(canvasElement, 'gnomad').getByRole('link', { name: labels.gnomad });
  await expect(gnomad).toHaveAttribute(
    'href',
    'https://gnomad.broadinstitute.org/variant/5-90855813-C-G?dataset=gnomad_r4',
  );
  await expect(gnomad).toHaveAttribute('target', '_blank');
  await expect(gnomad).toHaveAttribute('rel', 'noreferrer');

  await expect(cellOf(canvasElement, 'thousand-genomes').getByText(labels.thousandGenomes)).toBeVisible();
  await expect(cellOf(canvasElement, 'thousand-genomes').queryByRole('link')).toBeNull();

  await expect(cellOf(canvasElement, 'no-locus').getByText(labels.topmed)).toBeVisible();
  await expect(cellOf(canvasElement, 'no-locus').queryByRole('link')).toBeNull();

  await expect(cellOf(canvasElement, 'empty').getByText('-')).toBeVisible();
};

export const Default: Story = {
  args: {},
  render: () => (
    <StorySection title="Cohort">
      <CellCasesTable
        cases={[
          {
            id: 'topmed',
            description: 'TOPMed Bravo cohort',
            cell: <CohortCell cohort="topmed_bravo" locusId={LOCUS} />,
          },
          {
            id: 'gnomad',
            description: 'gnomAD joint cohort',
            cell: <CohortCell cohort="gnomad_joint" locusId={LOCUS} />,
          },
          {
            id: 'thousand-genomes',
            description: '1000 Genomes cohort',
            cell: <CohortCell cohort="1000_genomes" locusId={LOCUS} />,
          },
          { id: 'no-locus', description: 'No locus', cell: <CohortCell cohort="topmed_bravo" /> },
          { id: 'empty', description: 'No value', cell: <CohortCell /> },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    await expectCases(canvasElement, {
      topmed: 'TopMed',
      gnomad: 'gnomAD 4.1.0 Joint',
      thousandGenomes: '1000 Genomes',
    });
  },
};

export const French: Story = {
  ...Default,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    await expectCases(canvasElement, {
      topmed: 'TopMed',
      gnomad: 'gnomAD 4.1.0 Joint',
      thousandGenomes: '1000 Génomes',
    });
  },
};
