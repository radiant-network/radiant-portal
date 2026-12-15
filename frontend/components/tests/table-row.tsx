import type { ComponentType, ReactNode } from 'react';

import type { RowData, TableColumnDef } from '@/components/base/data-table/data-table';
import DisplayTable from '@/components/base/data-table/display-table';
import { TooltipProvider } from '@/components/base/shadcn/tooltip';

import { columnId } from './column-headers';
import { type RenderOptions, renderWithProviders } from './render-with-providers';

type TableRowScreen = Awaited<ReturnType<typeof renderWithProviders>>;

/**
 * Keeps the leaf columns listed in `ids`, in the order of the table, and wraps each cell in a test id
 * (`cell-<column id>-<row index>`). The other columns (row actions, interpretation…) are left out: they call the API.
 */
function withTestCells<T extends RowData>(columns: TableColumnDef<T, any>[], ids: string[]): TableColumnDef<T, any>[] {
  return columns.flatMap(column => {
    const subColumns = (column as { columns?: TableColumnDef<T, any>[] }).columns;
    if (subColumns) {
      const kept = withTestCells(subColumns, ids);
      return kept.length > 0 ? [{ ...column, columns: kept }] : [];
    }

    const id = columnId(column);
    if (!ids.includes(id)) return [];

    const { cell } = column;
    return [
      {
        ...column,
        id,
        cell: (context: any) => (
          <div data-testid={`cell-${id}-${context.row.index}`}>
            {typeof cell === 'function' ? (cell as (ctx: any) => ReactNode)(context) : context.getValue()}
          </div>
        ),
      },
    ];
  }) as TableColumnDef<T, any>[];
}

/**
 * Renders the real cells of the columns listed in `ids` for each row, in a table without settings, inside `wrapper`
 * when the cells read a context. Read a cell with `cellOf`.
 */
export function renderTableRows<T extends RowData>(
  columns: TableColumnDef<T, any>[],
  rows: T[],
  ids: string[],
  { wrapper: Wrapper, ...options }: RenderOptions & { wrapper?: ComponentType<{ children: ReactNode }> } = {},
) {
  const table = <DisplayTable columns={withTestCells(columns, ids)} data={rows} />;
  return renderWithProviders(
    <TooltipProvider delayDuration={0}>{Wrapper ? <Wrapper>{table}</Wrapper> : table}</TooltipProvider>,
    options,
  );
}

/** The cell of a column, in the first row unless `rowIndex` says otherwise. */
export function cellOf(screen: TableRowScreen, id: string, rowIndex = 0) {
  return screen.getByTestId(`cell-${id}-${rowIndex}`);
}
