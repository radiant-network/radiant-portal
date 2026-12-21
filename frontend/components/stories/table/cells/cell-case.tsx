import type { ReactNode } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { createAppColumnHelper, type TableColumnDef } from '@/components/base/data-table/data-table';
import DisplayTable from '@/components/base/data-table/display-table';

type CellCaseRow = { id: string; description: string; cell: ReactNode };

const columnHelper = createAppColumnHelper<CellCaseRow>();

const columns = [
  columnHelper.accessor('description', { id: 'description', header: 'Case', cell: info => info.getValue() }),
  columnHelper.accessor('cell', {
    id: 'cell',
    header: 'Value',
    cell: info => <div data-testid={info.row.original.id}>{info.getValue()}</div>,
  }),
] as TableColumnDef<CellCaseRow, any>[];

/** One row per case: its description, then the rendered cell under the test id `id`. */
export function CellCasesTable({ cases }: { cases: CellCaseRow[] }) {
  return (
    <div className="w-full max-w-2xl">
      <DisplayTable columns={columns} data={cases} fullHeight />
    </div>
  );
}

export const elementOf = (canvasElement: HTMLElement, name: string) => within(canvasElement).getByTestId(name);

export const cellOf = (canvasElement: HTMLElement, name: string) => within(elementOf(canvasElement, name));

/** Hovers the trigger, checks the tooltip text, then closes it so the next hover starts clean. */
export const expectTooltip = async (trigger: HTMLElement, text: string) => {
  await userEvent.hover(trigger);
  await expect(await within(document.body).findByRole('tooltip')).toHaveTextContent(text);
  await userEvent.unhover(trigger);
  await waitFor(() => expect(within(document.body).queryByRole('tooltip')).toBeNull());
};
