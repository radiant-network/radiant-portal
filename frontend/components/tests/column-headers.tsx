import { http, HttpResponse } from 'msw';
import { expect } from 'vitest';
import { userEvent } from 'vitest/browser';

import DataTable, {
  type ColumnSettings,
  type RowData,
  type TableColumnDef,
} from '@/components/base/data-table/data-table';
import DisplayTable from '@/components/base/data-table/display-table';
import { TooltipProvider } from '@/components/base/shadcn/tooltip';
import type { PortalConfig } from '@/components/cores/applications-config';

import { renderWithProviders } from './render-with-providers';
import { worker } from './setup-browser';

/** A column header as the user sees it: its label and, when it has one, the text of its tooltip. */
export type ExpectedColumnHeader = {
  id: string;
  label: string;
  tooltip?: string;
};

/** A column's default settings and the actions its header offers. */
export type ExpectedColumnSetting = {
  id: string;
  visible: boolean;
  pinnable: boolean;
  sortable: boolean;
  pinned?: 'start' | 'end';
};

type ColumnHeadersScreen = Awaited<ReturnType<typeof renderWithProviders>>;

const config = {
  admin: { admin_code: 'admin', app_id: 'admin' },
  portal: { name: '', default_language: 'en', navigation: {} },
} as unknown as PortalConfig;

let renderedTables = 0;
// The SWR cache of the user preference is shared by the tests of a file: each table gets its own id.
const nextTableId = () => `column-headers-test-${++renderedTables}`;

const tooltipText = () => document.querySelector('[role="tooltip"]')?.textContent ?? null;

const columnId = (column: TableColumnDef<any, any>) =>
  column.id ?? ((column as { accessorKey?: string }).accessorKey as string);

/**
 * Wraps each leaf header in a test id and blanks its cell: cells need the contexts of their page (case,
 * interpretation, CNV profile…).
 */
function withTestHeaders<T extends RowData>(columns: TableColumnDef<T, any>[]): TableColumnDef<T, any>[] {
  return columns.map(column => {
    const subColumns = (column as { columns?: TableColumnDef<T, any>[] }).columns;
    if (subColumns) return { ...column, columns: withTestHeaders(subColumns) };

    const id = columnId(column);
    return {
      ...column,
      id,
      header: (context: any) => (
        <span data-testid={`header-${id}`}>
          {typeof column.header === 'function'
            ? (column.header as (ctx: any) => React.ReactNode)(context)
            : column.header}
        </span>
      ),
      cell: () => null,
    };
  }) as TableColumnDef<T, any>[];
}

function renderDataTable<T extends RowData>(columns: TableColumnDef<T, any>[], columnSettings: ColumnSettings[]) {
  return renderWithProviders(
    <TooltipProvider delayDuration={0}>
      <DataTable
        id={nextTableId()}
        columns={withTestHeaders(columns)}
        data={[{} as T]}
        defaultColumnSettings={columnSettings}
        loadingStates={{ list: false, total: false }}
        pagination={{ type: 'server', state: { pageIndex: 0, pageSize: 10 }, onPaginationChange: () => {} }}
        total={1}
      />
    </TooltipProvider>,
    { config },
  );
}

/** Renders the columns in a real DataTable, every column shown and none pinned, and one empty row. */
export async function renderColumnHeaders<T extends RowData>(
  columns: TableColumnDef<T, any>[],
  columnSettings: ColumnSettings[],
) {
  const savedPreference = {
    columnOrder: columnSettings.map(setting => setting.id),
    columnVisibility: Object.fromEntries(columnSettings.map(setting => [setting.id, true])),
    columnPinning: { start: [], end: [] },
    columnSizing: {},
    pagination: { pageIndex: 0, pageSize: 10 },
  };
  worker.use(
    http.get('*/api/users/preferences/:key', ({ params }) =>
      HttpResponse.json({ key: params.key, content: savedPreference }),
    ),
    http.post('*/api/users/preferences/:key', () => HttpResponse.json({})),
  );

  return renderDataTable(
    columns,
    columnSettings.map(setting => ({ ...setting, visible: true })),
  );
}

/** Renders the columns in a real DataTable as a user without saved preferences sees it: the default settings. */
export async function renderDefaultTable<T extends RowData>(
  columns: TableColumnDef<T, any>[],
  defaultColumnSettings: ColumnSettings[],
) {
  worker.use(
    http.get('*/api/users/preferences/:key', () => new HttpResponse(null, { status: 404 })),
    http.post('*/api/users/preferences/:key', () => HttpResponse.json({})),
  );

  return renderDataTable(
    columns,
    defaultColumnSettings.map(setting => ({ ...setting })),
  );
}

/** Renders the columns in a DisplayTable, the table without settings, sorting nor pinning. */
export async function renderDisplayTableHeaders<T extends RowData>(columns: TableColumnDef<T, any>[]) {
  return renderWithProviders(
    <TooltipProvider delayDuration={0}>
      <DisplayTable columns={withTestHeaders(columns)} data={[{} as T]} />
    </TooltipProvider>,
    { config },
  );
}

async function renderedHeaderIds(screen: ColumnHeadersScreen, firstId: string) {
  await expect.element(screen.getByTestId(`header-${firstId}`)).toBeInTheDocument();
  return Array.from(screen.container.querySelectorAll<HTMLElement>('thead [data-testid^="header-"]'));
}

const idOf = (header: HTMLElement) => header.dataset.testid!.replace(/^header-/, '');

/**
 * Checks the columns shown by default, in their order (pinned at the start first, pinned at the end last), and the
 * columns pinned by default.
 */
export async function expectDefaultDisplay(screen: ColumnHeadersScreen, expected: ExpectedColumnSetting[]) {
  const visible = expected.filter(column => column.visible);
  const expectedOrder = [
    ...visible.filter(column => column.pinned === 'start'),
    ...visible.filter(column => column.pinned === undefined),
    ...visible.filter(column => column.pinned === 'end'),
  ];
  const headers = await renderedHeaderIds(screen, expectedOrder[0].id);

  expect(headers.map(idOf), 'columns shown by default').toEqual(expectedOrder.map(column => column.id));
  for (const header of headers) {
    const column = expected.find(({ id }) => id === idOf(header))!;
    const pinning = header.closest('th')?.getAttribute('data-cy') ?? null;
    expect(pinning, `default pinning of ${column.id}`).toBe(column.pinned ? `pinned-${column.pinned}` : null);
  }
}

/** With every column shown: checks the full column order and which headers offer to pin and to sort (English). */
export async function expectColumnSettings(screen: ColumnHeadersScreen, expected: ExpectedColumnSetting[]) {
  const headers = await renderedHeaderIds(screen, expected[0].id);

  expect(headers.map(idOf), 'column order').toEqual(expected.map(column => column.id));
  for (const header of headers) {
    const column = expected.find(({ id }) => id === idOf(header))!;
    const th = header.closest('th')!;
    expect(th.querySelector('button[aria-label="Pin column"]') !== null, `${column.id} is pinnable`).toBe(
      column.pinnable,
    );
    expect(th.querySelector('button[aria-label="Sort"]') !== null, `${column.id} is sortable`).toBe(column.sortable);
  }
}

/**
 * Checks each header's label, then hovers it: a column with a tooltip shows exactly that text, a column without one
 * has no tooltip trigger.
 */
export async function expectColumnHeaders(screen: ColumnHeadersScreen, expected: ExpectedColumnHeader[]) {
  for (const { id, label, tooltip } of expected) {
    const headerLocator = screen.getByTestId(`header-${id}`);
    await expect.element(headerLocator).toBeInTheDocument();
    const header = headerLocator.element() as HTMLElement;

    const visible = header.cloneNode(true) as HTMLElement;
    visible.querySelectorAll('.sr-only').forEach(node => node.remove());
    expect(visible.textContent?.trim(), `label of ${id}`).toBe(label);

    const trigger = header.querySelector<HTMLElement>('[data-slot="tooltip-trigger"]');
    if (tooltip === undefined) {
      expect(trigger, `${id} has no tooltip`).toBeNull();
      continue;
    }

    expect(trigger, `${id} has a tooltip`).not.toBeNull();
    await userEvent.hover(trigger!, { position: { x: 2, y: 2 } });
    await expect.poll(tooltipText, { message: `tooltip of ${id}` }).toBe(tooltip);
    await userEvent.keyboard('{Escape}');
    await expect.poll(tooltipText, { message: `tooltip of ${id} closes` }).toBeNull();
  }
}
