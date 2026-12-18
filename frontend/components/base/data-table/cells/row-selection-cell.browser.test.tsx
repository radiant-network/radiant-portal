import { useState } from 'react';
import type { RowSelectionState } from '@tanstack/react-table';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';

import DisplayTable from '@/components/base/data-table/display-table';
import { renderWithProviders } from '@/components/tests/render-with-providers';

import RowSelectionCell from './row-selection-cell';

const ROWS = [{ name: 'Row A' }, { name: 'Row B' }, { name: 'Row C' }];

const COLUMNS = [
  { id: 'select', header: 'Select', cell: (info: any) => <RowSelectionCell row={info.row} /> },
  { id: 'name', header: 'Name', accessorKey: 'name' },
];

function SelectableTable({ initial = {} }: { initial?: RowSelectionState }) {
  const [selection, setSelection] = useState<RowSelectionState>(initial);

  return (
    <>
      <DisplayTable columns={COLUMNS as any} data={ROWS} rowSelection={selection} onRowSelectionChange={setSelection} />
      <output data-testid="selection">{JSON.stringify(selection)}</output>
    </>
  );
}

describe('Row selection cell', () => {
  it('selects and unselects only its own row', async () => {
    const screen = await renderWithProviders(<SelectableTable />);
    const checkboxes = screen.getByRole('checkbox', { name: 'Select row' });
    await expect.element(checkboxes.nth(1)).not.toBeChecked();

    await userEvent.click(checkboxes.nth(1));

    await expect.element(checkboxes.nth(1)).toBeChecked();
    await expect.element(checkboxes.nth(0)).not.toBeChecked();
    await expect.element(checkboxes.nth(2)).not.toBeChecked();
    await expect.element(screen.getByTestId('selection')).toHaveTextContent('{"1":true}');

    await userEvent.click(checkboxes.nth(1));

    await expect.element(checkboxes.nth(1)).not.toBeChecked();
    await expect.element(screen.getByTestId('selection')).toHaveTextContent('{}');
  });

  it('shows a row that is already selected as checked', async () => {
    const screen = await renderWithProviders(<SelectableTable initial={{ 2: true }} />);
    const checkboxes = screen.getByRole('checkbox', { name: 'Select row' });

    await expect.element(checkboxes.nth(2)).toBeChecked();
    await expect.element(checkboxes.nth(0)).not.toBeChecked();
  });
});
