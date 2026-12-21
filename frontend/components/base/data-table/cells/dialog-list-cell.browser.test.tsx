import { describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { renderWithProviders } from '@/components/tests/render-with-providers';

import DialogListCell from './dialog-list-cell';

const ITEMS = ['Item A', 'Item B', 'Item C', 'Item D', 'Item E'];
const HEADER = 'All items';

const renderItem = (item: string) => <span key={item}>{item}</span>;

function renderList(items: string[], visibleCount: number) {
  return renderWithProviders(
    <DialogListCell header={HEADER} items={items} renderItem={renderItem} visibleCount={visibleCount} />,
  );
}

describe('Dialog list cell', () => {
  it('shows the empty-value marker without items', async () => {
    const screen = await renderList([], 2);

    await expect.element(screen.getByText('-', { exact: true })).toBeInTheDocument();
  });

  it('shows every item and no See more button up to the visible count', async () => {
    const screen = await renderList(ITEMS.slice(0, 2), 2);

    await expect.element(screen.getByText('Item A')).toBeInTheDocument();
    await expect.element(screen.getByText('Item B')).toBeInTheDocument();
    await expect.element(screen.getByRole('button', { name: 'See more' })).not.toBeInTheDocument();
  });

  it('shows only the visible items and a See more button past the visible count', async () => {
    const screen = await renderList(ITEMS, 2);

    await expect.element(screen.getByText('Item A')).toBeInTheDocument();
    await expect.element(screen.getByText('Item B')).toBeInTheDocument();
    await expect.element(screen.getByText('Item C')).not.toBeInTheDocument();
    await expect.element(screen.getByRole('button', { name: 'See more' })).toBeInTheDocument();
  });

  it('opens a dialog with every item and closes it', async () => {
    const screen = await renderList(ITEMS, 2);

    await userEvent.click(screen.getByRole('button', { name: 'See more' }));

    const dialog = page.getByRole('alertdialog');
    await expect.element(dialog.getByText(HEADER)).toBeInTheDocument();
    for (const item of ITEMS) {
      await expect.element(dialog.getByText(item)).toBeInTheDocument();
    }

    await userEvent.click(dialog.getByRole('button', { name: 'Close' }));

    await expect.element(page.getByRole('alertdialog')).not.toBeInTheDocument();
  });
});
