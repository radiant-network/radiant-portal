import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import DocumentSizeCell from '@/components/base/data-table/cells/document-size-cell';

import { StorySection } from '../../story-section';

import { CellCasesTable, cellOf } from './cell-case';

const SIZES: [string, number, string][] = [
  ['bytes', 512, '512 B'],
  ['kilobytes', 1536, '1.5 KB'],
  ['gigabytes', 5 * 1024 ** 3, '5 GB'],
  ['terabytes', 3 * 1024 ** 4, '3 TB'],
];

const meta = {
  title: 'Features/Data Table/Cells/Document Size',
  component: DocumentSizeCell,
  tags: ['vitest'],
} satisfies Meta<typeof DocumentSizeCell>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {},
  render: () => (
    <StorySection title="Document size">
      <CellCasesTable
        cases={[
          ...SIZES.map(([name, value]) => ({
            id: name,
            description: `Size in ${name}`,
            cell: <DocumentSizeCell value={value} />,
          })),
          { id: 'zero', description: 'Size of 0', cell: <DocumentSizeCell value={0} /> },
          { id: 'undefined', description: 'No value', cell: <DocumentSizeCell /> },
        ]}
      />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    for (const [name, , label] of SIZES) {
      await expect(cellOf(canvasElement, name).getByText(label)).toBeVisible();
    }
    await expect(cellOf(canvasElement, 'zero').getByText('-')).toBeVisible();
    await expect(cellOf(canvasElement, 'undefined').getByText('-')).toBeVisible();
  },
};
