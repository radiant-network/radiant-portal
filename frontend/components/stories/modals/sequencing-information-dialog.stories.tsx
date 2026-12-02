import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';
import { expect, within } from 'storybook/test';

import SequencingInformationsDialog from '@/components/base/sequencing/sequencing-information-dialog';

const expectLabels = async (labels: string[]) => {
  const dialog = await within(document.body).findByRole('dialog');
  await expect(await within(dialog).findByText(labels[0], { exact: true })).toBeInTheDocument();
  for (const label of labels.slice(1)) {
    await expect(within(dialog).getByText(label, { exact: true })).toBeInTheDocument();
  }
  await expect(within(dialog).queryByText('English name from the API')).toBeNull();
};

const meta = {
  title: 'Components/Modals/Sequencing Information Dialog',
  component: SequencingInformationsDialog,
  tags: ['vitest'],
  args: { open: true, seqId: '1', onClose: () => {} },
  parameters: {
    // The dialog renders in a portal, outside the screenshot root.
    screenshot: false,
    msw: {
      handlers: [
        http.get('*/api/:tenant/sequencing/:seqId/details', () =>
          HttpResponse.json({
            seq_id: 1,
            patient_id: 3,
            submitter_sample_id: 'S1',
            status_code: 'completed',
            experimental_strategy_code: 'wxs',
            experimental_strategy_name: 'English name from the API',
            sequencing_read_technology_code: 'short_read',
            sequencing_read_technology_name: 'English name from the API',
            platform_code: 'illumina',
            sample_type_code: 'solid_tissue',
            histology_code: 'tumoral',
            tissue_site: 'Brain',
          }),
        ),
      ],
    },
  },
} satisfies Meta<typeof SequencingInformationsDialog>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async () => {
    await expectLabels(['Short Read', 'Illumina', 'Solid Tissue', 'Tumoral', 'Whole Exome Sequencing']);
  },
};

export const French: Story = {
  globals: { locale: 'fr' },
  play: async () => {
    await expectLabels(['Lecture courte', 'Illumina', 'Tissu solide', 'Tumoral', "Séquençage de l'exome entier"]);
  },
};
