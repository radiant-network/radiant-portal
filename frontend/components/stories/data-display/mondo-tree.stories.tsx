import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, type within } from 'storybook/test';

import MondoTree from '@/components/base/tree/mondo-tree';

import { mondoTreeHandler } from '../api/api-mondo';

// Sudden sensorineural hearing loss has two parents, PARENT_CODE being one
const TWO_PARENTS_CODE = 'MONDO:0043373';
const PARENT_CODE = 'MONDO:0020677';

const meta = {
  title: 'Components/MONDO Tree',
  component: MondoTree,
  tags: ['vitest'],
  args: { onChange: fn(), className: 'h-96' },
  parameters: { msw: { handlers: [mondoTreeHandler] } },
  decorators: [
    Story => (
      <div className="w-xl max-w-full">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof MondoTree>;

export default meta;

type Story = StoryObj<typeof meta>;

const positionsOf = (canvas: ReturnType<typeof within>, code: string): HTMLElement[] =>
  canvas.queryAllByRole('treeitem', { name: new RegExp(`\\(${code}\\)`) });

const expectSelected = (canvas: ReturnType<typeof within>, code: string, count: number, selected: boolean) =>
  waitFor(() => {
    const positions = positionsOf(canvas, code);
    expect(positions).toHaveLength(count);
    positions.forEach(position => expect(position).toHaveAttribute('aria-selected', String(selected)));
  });

export const Default: Story = {
  play: async ({ canvas, args }) => {
    await expect(await canvas.findByRole('treeitem', { name: /disease by body system/ })).toBeVisible();

    const root = canvas.getByRole('treeitem', { name: /^human disease/ });
    await userEvent.click(root);
    await expect(root).toHaveAttribute('aria-selected', 'false');
    await expect(args.onChange).not.toHaveBeenCalled();

    // Words in any order; the term has two parents: the search opens both positions
    await userEvent.type(canvas.getByRole('searchbox', { name: 'Search MONDO conditions' }), 'sensorineural sudden');
    await expectSelected(canvas, TWO_PARENTS_CODE, 2, false);
    await expect(canvas.getByRole('status')).toHaveTextContent('1 matching condition');

    await userEvent.click(positionsOf(canvas, TWO_PARENTS_CODE)[0]);
    await expectSelected(canvas, TWO_PARENTS_CODE, 2, true);
    await expect(args.onChange).toHaveBeenLastCalledWith(TWO_PARENTS_CODE);

    // Picking the selected condition again, at its other position, keeps it
    await userEvent.click(positionsOf(canvas, TWO_PARENTS_CODE)[1]);
    await expectSelected(canvas, TWO_PARENTS_CODE, 2, true);
    await expect(args.onChange).toHaveBeenCalledTimes(1);

    // Another condition replaces it
    await userEvent.click(positionsOf(canvas, PARENT_CODE)[0]);
    await expectSelected(canvas, PARENT_CODE, 1, true);
    await expectSelected(canvas, TWO_PARENTS_CODE, 2, false);
    await expect(args.onChange).toHaveBeenLastCalledWith(PARENT_CODE);

    // Space selects with the keyboard; left selected for the screenshot
    await userEvent.keyboard('{ArrowDown} ');
    await expectSelected(canvas, TWO_PARENTS_CODE, 2, true);
    await expectSelected(canvas, PARENT_CODE, 1, false);
    await expect(args.onChange).toHaveBeenCalledTimes(3);
    await expect(args.onChange).toHaveBeenLastCalledWith(TWO_PARENTS_CODE);
  },
};

export const French: Story = {
  ...Default,
  args: { ...meta.args, defaultValue: TWO_PARENTS_CODE },
  globals: { locale: 'fr' },
  play: async ({ canvas }) => {
    const searchbox = await canvas.findByRole('searchbox', { name: 'Rechercher une condition MONDO' });

    // MONDO names stay in English; the preset condition shows as selected
    await userEvent.type(searchbox, 'sudden sensorineural');
    await expectSelected(canvas, TWO_PARENTS_CODE, 2, true);
    await expect(canvas.getByRole('status')).toHaveTextContent('1 condition correspondante');

    await userEvent.clear(searchbox);
    await userEvent.type(searchbox, 'zzz');
    await expect(await canvas.findByText('Aucune condition correspondante')).toBeVisible();

    // Back on the matches for the screenshot
    await userEvent.clear(searchbox);
    await userEvent.type(searchbox, 'sudden sensorineural');
    await expectSelected(canvas, TWO_PARENTS_CODE, 2, true);
  },
};
