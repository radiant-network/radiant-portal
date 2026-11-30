import { http, HttpResponse } from 'msw';
import { expect } from 'vitest';
import { userEvent } from 'vitest/browser';

import DataTable, {
  type ColumnSettings,
  type RowData,
  type TableColumnDef,
} from '@/components/base/data-table/data-table';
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

const config = {
  admin: { admin_code: 'admin', app_id: 'admin' },
  portal: { name: '', default_language: 'en', navigation: {} },
} as unknown as PortalConfig;

const tooltipText = () => document.querySelector('[role="tooltip"]')?.textContent ?? null;

/**
 * Renders the columns in a real DataTable, every column shown and one empty row, so only the headers are tested.
 * Cells are blanked: they need the contexts of their page (case, interpretation, CNV profile…).
 */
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

  const testColumns = columns.map(column => ({
    ...column,
    header: (context: any) => (
      <span data-testid={`header-${column.id}`}>
        {typeof column.header === 'function'
          ? (column.header as (ctx: any) => React.ReactNode)(context)
          : column.header}
      </span>
    ),
    cell: () => null,
  })) as TableColumnDef<T, any>[];

  return renderWithProviders(
    <TooltipProvider delayDuration={0}>
      <DataTable
        id="column-headers-test"
        columns={testColumns}
        data={[{} as T]}
        defaultColumnSettings={columnSettings.map(setting => ({ ...setting, visible: true }))}
        loadingStates={{ list: false, total: false }}
        pagination={{ type: 'server', state: { pageIndex: 0, pageSize: 10 }, onPaginationChange: () => {} }}
        total={1}
      />
    </TooltipProvider>,
    { config },
  );
}

/**
 * Checks each header's label, then hovers it: a column with a tooltip shows exactly that text, a column without one
 * has no tooltip trigger.
 */
export async function expectColumnHeaders(
  screen: Awaited<ReturnType<typeof renderColumnHeaders>>,
  expected: ExpectedColumnHeader[],
) {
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
