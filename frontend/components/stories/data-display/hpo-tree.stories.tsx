import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, type within } from 'storybook/test';

import HpoTree from '@/components/base/tree/hpo-tree';

import { hpoTreeHandler } from '../api/api-hpo';

const CONDUCTIVE_CODE = 'HP:0000405';

const meta = {
  title: 'Components/HPO Tree',
  component: HpoTree,
  tags: ['vitest'],
  args: { onChange: fn(), className: 'h-96' },
  parameters: { msw: { handlers: [hpoTreeHandler] } },
  decorators: [
    Story => (
      <div className="w-xl max-w-full">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof HpoTree>;

export default meta;

type Story = StoryObj<typeof meta>;

const conductivePositions = (canvas: ReturnType<typeof within>): HTMLElement[] =>
  canvas.getAllByRole('treeitem', { name: new RegExp(`\\(${CONDUCTIVE_CODE}\\)`) });

export const Default: Story = {
  play: async ({ canvas, args }) => {
    await expect(await canvas.findByRole('treeitem', { name: /Abnormality of the ear/ })).toBeVisible();

    // The term has two parents: the search opens both positions
    await userEvent.type(canvas.getByRole('searchbox', { name: 'Search HPO terms' }), CONDUCTIVE_CODE);
    await waitFor(() => expect(conductivePositions(canvas)).toHaveLength(2));
    // One term, announced once though it shows at two positions
    await expect(canvas.getByRole('status')).toHaveTextContent('1 matching term');

    await userEvent.click(conductivePositions(canvas)[0]);
    await waitFor(() =>
      conductivePositions(canvas).forEach(position => expect(position).toHaveAttribute('aria-checked', 'true')),
    );
    await expect(args.onChange).toHaveBeenCalledTimes(1);
    await expect(args.onChange).toHaveBeenLastCalledWith([CONDUCTIVE_CODE]);

    await userEvent.click(conductivePositions(canvas)[1]);
    await waitFor(() =>
      conductivePositions(canvas).forEach(position => expect(position).toHaveAttribute('aria-checked', 'false')),
    );
    await expect(args.onChange).toHaveBeenCalledTimes(2);
    await expect(args.onChange).toHaveBeenLastCalledWith([]);

    // Left checked and open for the screenshot: its children stay unchecked
    await userEvent.click(conductivePositions(canvas)[1]);
    await waitFor(() =>
      conductivePositions(canvas).forEach(position => expect(position).toHaveAttribute('aria-checked', 'true')),
    );
    await userEvent.keyboard('{ArrowRight}');
    await expect(
      await canvas.findByRole('treeitem', { name: /Bilateral conductive hearing impairment/ }),
    ).toHaveAttribute('aria-checked', 'false');
  },
};

export const French: Story = {
  ...Default,
  globals: { locale: 'fr' },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole('treeitem', { name: /Anomalie de l'oreille/ })).toBeVisible();

    const searchbox = canvas.getByRole('searchbox', { name: 'Rechercher dans les termes HPO' });

    // The root, Anomalie phénotypique, is never a match: it would keep the whole tree
    await userEvent.type(searchbox, 'phenotypique');
    await expect(await canvas.findByText('Aucun terme correspondant')).toBeVisible();

    // Without the accent
    await userEvent.clear(searchbox);
    await userEvent.type(searchbox, 'otosclerose');
    await expect(await canvas.findByRole('treeitem', { name: /Otosclérose/ })).toBeVisible();
  },
};
