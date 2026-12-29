import type { Meta, StoryObj } from '@storybook/react-vite';

import UploadIdDialog, { type UploadIdMatches } from '@/components/base/dialog/upload-id-dialog';
import { Button } from '@/components/base/shadcn/button';

const KNOWN_GENES: Record<string, string> = {
  BRCA1: 'ENSG00000012048',
  TP53: 'ENSG00000141510',
};

async function matchIdentifiers(identifiers: string[]): Promise<UploadIdMatches> {
  return {
    matched: identifiers
      .filter(identifier => KNOWN_GENES[identifier])
      .map(identifier => ({ entry: identifier, symbol: identifier, ensembl_gene_id: KNOWN_GENES[identifier] })),
    unmatched: identifiers.filter(identifier => !KNOWN_GENES[identifier]),
  };
}

const meta = {
  title: 'Components/Modals/Upload ID Dialog',
  component: UploadIdDialog,
  args: {
    variant: 'symbol',
    trigger: <Button>Upload a gene list</Button>,
    matchIdentifiers,
    onSubmit: () => {},
  },
} satisfies Meta<typeof UploadIdDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const SummaryOpen: Story = {
  args: { defaultSummaryOpen: true, submitLabel: 'Add genes' },
};
