// @ts-nocheck
import { useState } from 'react';
import { BrowserRouter } from 'react-router';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { SearchIcon } from 'lucide-react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { SortBodyOrderEnum } from '@/api/api';
import { createAppColumnHelper, createColumnSettings } from '@/components/base/data-table/data-table';
import DataTable, { type TableColumnDef } from '@/components/base/data-table/data-table';
import TableSelectionSummary from '@/components/base/data-table/data-table-selection-summary';
import EmptyState from '@/components/base/empties/empty';
import { Button } from '@/components/base/shadcn/button';
import { Card, CardContent } from '@/components/base/shadcn/card';
import { Input } from '@/components/base/shadcn/input';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/base/shadcn/tooltip';

import { noUserPreferenceHandlers } from '../api/api-user-preference';
import { StorySection } from '../story-section';

import { data, mockColumns, mockDefaultColumnSettings, type TableMockData } from './table-mock';

const columnHelper = createAppColumnHelper<TableMockData>();

const COLUMN_LABELS = ['First Name', 'Last Name', 'Age', 'Visits', 'Status', 'Profile Progress'];

const headerCells = (canvasElement: HTMLElement) =>
  Array.from(canvasElement.querySelectorAll<HTMLTableCellElement>('thead th'));
const headerLabels = (canvasElement: HTMLElement) => headerCells(canvasElement).map(th => th.textContent?.trim());
const headerCell = (canvasElement: HTMLElement, label: string) =>
  headerCells(canvasElement).find(th => th.textContent?.trim() === label)!;
const bodyRows = (canvasElement: HTMLElement) => Array.from(canvasElement.querySelectorAll('tbody tr'));
const hasButton = (element: HTMLElement, name: string) => within(element).queryByRole('button', { name }) !== null;

async function blurAndCloseTooltip() {
  (document.activeElement as HTMLElement | null)?.blur();
  await waitFor(() => expect(within(document.body).queryByRole('tooltip')).toBeNull());
}

// The sort button only shows on hover or keyboard focus
async function clickSort(canvasElement: HTMLElement, label: string, sortButton: RegExp) {
  within(headerCell(canvasElement, label)).getByRole('button', { name: sortButton }).focus();
  await userEvent.keyboard('{Enter}');
}

const PAGE_SIZE = 10;
const SERVER_ROWS: TableMockData[] = Array.from({ length: 30 }, (_, index) => ({
  ...data[index % data.length],
  firstName: `row ${index + 1}`,
}));
const ROWS_BY_AGE_DESC = [...SERVER_ROWS].sort((a, b) => b.age - a.age);
const pageState = (pageIndex: number) => ({ pageIndex, pageSize: PAGE_SIZE });

/** The pagination asked by the last call: tanstack passes an updater of the previous state rather than a value. */
function lastPaginationAsked(onPaginationChange: ReturnType<typeof fn>, previous: object) {
  const update = onPaginationChange.mock.lastCall?.[0];
  return typeof update === 'function' ? update(previous) : update;
}

async function goToPage(
  canvasElement: HTMLElement,
  args: any,
  { button, from, to, rows }: { button: string; from: number; to: number; rows: TableMockData[] },
) {
  const canvas = within(canvasElement);
  args.pagination.onPaginationChange.mockClear();
  await userEvent.click(canvas.getByRole('button', { name: button }));
  await expect(args.pagination.onPaginationChange).toHaveBeenCalledOnce();
  await expect(lastPaginationAsked(args.pagination.onPaginationChange, pageState(from))).toEqual(pageState(to));
  await expect(await canvas.findByText(rows[to * PAGE_SIZE].firstName)).toBeInTheDocument();
}

async function expectServerPagination(
  canvasElement: HTMLElement,
  args: any,
  labels: { first: string; previous: string; next: string; results: string },
) {
  const canvas = within(canvasElement);
  const results = (from: number, to: number) => labels.results.replace('{from}', `${from}`).replace('{to}', `${to}`);
  const expectNavigation = async ({ backward, forward }: { backward: boolean; forward: boolean }) => {
    for (const [name, enabled] of [
      [labels.first, backward],
      [labels.previous, backward],
      [labels.next, forward],
    ] as const) {
      const button = canvas.getByRole('button', { name });
      await (enabled ? expect(button).toBeEnabled() : expect(button).toBeDisabled());
    }
  };

  await expectNavigation({ backward: false, forward: true });

  await goToPage(canvasElement, args, { button: labels.next, from: 0, to: 1, rows: SERVER_ROWS });
  await expect(canvas.getByText(results(11, 20))).toBeInTheDocument();
  await expectNavigation({ backward: true, forward: true });

  await goToPage(canvasElement, args, { button: labels.next, from: 1, to: 2, rows: SERVER_ROWS });
  await expect(canvas.getByText(results(21, 30))).toBeInTheDocument();
  await expect(bodyRows(canvasElement)).toHaveLength(PAGE_SIZE);
  await expectNavigation({ backward: true, forward: false });

  await goToPage(canvasElement, args, { button: labels.first, from: 2, to: 0, rows: SERVER_ROWS });
  await expect(canvas.getByText(results(1, 10))).toBeInTheDocument();
  await expectNavigation({ backward: false, forward: true });

  await goToPage(canvasElement, args, { button: labels.next, from: 0, to: 1, rows: SERVER_ROWS });
  await goToPage(canvasElement, args, { button: labels.previous, from: 1, to: 0, rows: SERVER_ROWS });
  await expect(canvas.getByText(results(1, 10))).toBeInTheDocument();
  await expectNavigation({ backward: false, forward: true });
}

async function expectDefaultSortingCycle(
  canvasElement: HTMLElement,
  args: any,
  {
    sort,
    sortButton,
    sortedDescending,
    next,
  }: { sort: string; sortButton: RegExp; sortedDescending: string; next: string },
) {
  const canvas = within(canvasElement);
  await canvas.findByText(ROWS_BY_AGE_DESC[0].firstName);
  await expect(hasButton(headerCell(canvasElement, 'Age'), sortedDescending)).toBe(true);
  for (const label of COLUMN_LABELS.filter(label => label !== 'Age')) {
    await expect(hasButton(headerCell(canvasElement, label), sort)).toBe(true);
  }

  for (const sorting of [
    [{ field: 'firstName', order: SortBodyOrderEnum.Asc }],
    [{ field: 'firstName', order: SortBodyOrderEnum.Desc }],
    args.serverOptions.defaultSorting,
  ]) {
    await goToPage(canvasElement, args, { button: next, from: 0, to: 1, rows: ROWS_BY_AGE_DESC });
    args.serverOptions.onSortingChange.mockClear();
    args.pagination.onPaginationChange.mockClear();
    await clickSort(canvasElement, 'First Name', sortButton);
    await waitFor(() => expect(args.serverOptions.onSortingChange).toHaveBeenCalledOnce());
    await expect(args.serverOptions.onSortingChange).toHaveBeenCalledWith(sorting);
    await expect(args.pagination.onPaginationChange).toHaveBeenCalledOnce();
    await expect(lastPaginationAsked(args.pagination.onPaginationChange, pageState(1))).toEqual(pageState(0));
    await expect(await canvas.findByText(ROWS_BY_AGE_DESC[0].firstName)).toBeInTheDocument();
    await expect(args.serverOptions.onSortingChange).toHaveBeenCalledOnce();
    await expect(args.pagination.onPaginationChange).toHaveBeenCalledOnce();
  }
  await waitFor(() => expect(hasButton(headerCell(canvasElement, 'Age'), sortedDescending)).toBe(true));
  await blurAndCloseTooltip();
}

const COLUMN_SETTINGS_MENU = '#data-table-column-settings-dropdown';

async function openColumnSettingsMenu(canvasElement: HTMLElement, name: string) {
  await userEvent.click(within(canvasElement).getByRole('button', { name }));
  return waitFor(() => {
    const element = document.querySelector<HTMLElement>(COLUMN_SETTINGS_MENU);
    expect(element).not.toBeNull();
    return element!;
  });
}

// Closing returns the focus to the settings button, which opens its tooltip.
async function closeColumnSettingsMenu() {
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(document.querySelector(COLUMN_SETTINGS_MENU)).toBeNull());
  await blurAndCloseTooltip();
}

const menuColumns = (menu: HTMLElement) =>
  Array.from(menu.querySelectorAll('label')).map(label => ({
    label: label.textContent?.trim(),
    checked: document.getElementById(label.htmlFor)?.getAttribute('data-state') === 'checked',
  }));

const menuCheckbox = (menu: HTMLElement, column: string) => {
  const label = Array.from(menu.querySelectorAll('label')).find(element => element.textContent?.trim() === column)!;
  return document.getElementById(label.htmlFor)!;
};

/** Opens the column settings menu and returns each listed column with its checkbox state, then closes it. */
async function readColumnSettingsMenu(canvasElement: HTMLElement, name: string) {
  const columns = menuColumns(await openColumnSettingsMenu(canvasElement, name));
  await closeColumnSettingsMenu();
  return columns;
}

async function toggleColumnInSettingsMenu(canvasElement: HTMLElement, name: string, column: string) {
  await userEvent.click(menuCheckbox(await openColumnSettingsMenu(canvasElement, name), column));
  await closeColumnSettingsMenu();
}

const TOGGLED_COLUMN = 'Status';
const FIXED_COLUMN = 'First Name';

async function expectHideAndShowColumn(canvasElement: HTMLElement, columnSettings: string) {
  await within(canvasElement).findByText('tanner');
  await expect(headerLabels(canvasElement)).toContain(TOGGLED_COLUMN);

  await toggleColumnInSettingsMenu(canvasElement, columnSettings, TOGGLED_COLUMN);
  await waitFor(() => expect(headerLabels(canvasElement)).not.toContain(TOGGLED_COLUMN));

  await toggleColumnInSettingsMenu(canvasElement, columnSettings, TOGGLED_COLUMN);
  await waitFor(() => expect(headerLabels(canvasElement)).toEqual(COLUMN_LABELS));
}

// The pin button stays hidden until its header is hovered
async function choosePinAction(canvasElement: HTMLElement, column: string, pin: string, action: string) {
  const cell = headerCell(canvasElement, column);
  await userEvent.hover(cell);
  await userEvent.click(within(cell).getByRole('button', { name: pin }));
  await userEvent.click(await within(document.body).findByRole('menuitem', { name: action }));
  await waitFor(() => expect(within(document.body).queryByRole('menu')).toBeNull());
  await userEvent.unhover(cell);
}

async function expectPinAndUnpinColumn(
  canvasElement: HTMLElement,
  { pin, pinLeft, unpin }: { pin: string; pinLeft: string; unpin: string },
) {
  await within(canvasElement).findByText('tanner');
  await expect(headerCell(canvasElement, TOGGLED_COLUMN)).not.toHaveAttribute('data-cy');

  await choosePinAction(canvasElement, TOGGLED_COLUMN, pin, pinLeft);
  await waitFor(() => expect(headerCell(canvasElement, TOGGLED_COLUMN)).toHaveAttribute('data-cy', 'pinned-start'));

  await choosePinAction(canvasElement, TOGGLED_COLUMN, pin, unpin);
  await waitFor(() => expect(headerCell(canvasElement, TOGGLED_COLUMN)).not.toHaveAttribute('data-cy'));
}

async function expectColumnSettingsAndReset(
  canvasElement: HTMLElement,
  { columnSettings, reset, reorder }: { columnSettings: string; reset: string; reorder: string },
) {
  await within(canvasElement).findByText('tanner');
  await expect(headerLabels(canvasElement)).toEqual(COLUMN_LABELS);

  const menu = await openColumnSettingsMenu(canvasElement, columnSettings);
  const resetButton = within(menu).getByRole('button', { name: reset });
  await expect(menuColumns(menu)).toEqual(
    COLUMN_LABELS.filter(label => label !== FIXED_COLUMN).map(label => ({ label, checked: true })),
  );
  await expect(within(menu).getByRole('button', { name: reorder })).toBeInTheDocument();
  await expect(resetButton).toBeDisabled();

  await userEvent.click(menuCheckbox(menu, TOGGLED_COLUMN));
  await waitFor(() => expect(headerLabels(canvasElement)).not.toContain(TOGGLED_COLUMN));
  await expect(resetButton).toBeEnabled();

  await userEvent.click(resetButton);
  await waitFor(() => expect(headerLabels(canvasElement)).toEqual(COLUMN_LABELS));
  await expect(menuCheckbox(menu, TOGGLED_COLUMN)).toHaveAttribute('data-state', 'checked');
  await expect(resetButton).toBeDisabled();
  await closeColumnSettingsMenu();
}

async function expectDefaultTable(
  canvasElement: HTMLElement,
  { pin, sort, results, columnSettings }: { pin: string; sort: string; results: string; columnSettings: string },
) {
  const canvas = within(canvasElement);
  await canvas.findByText(SERVER_ROWS[0].firstName);
  await expect(headerLabels(canvasElement)).toEqual(COLUMN_LABELS);
  for (const label of COLUMN_LABELS) {
    await expect(hasButton(headerCell(canvasElement, label), pin)).toBe(true);
    await expect(hasButton(headerCell(canvasElement, label), sort)).toBe(true);
  }
  await expect(bodyRows(canvasElement)).toHaveLength(PAGE_SIZE);
  await expect(canvas.getByRole('status')).toBeEmptyDOMElement();
  await expect(canvas.getByText(results)).toBeInTheDocument();
  await expect(await readColumnSettingsMenu(canvasElement, columnSettings)).toEqual(
    COLUMN_LABELS.map(label => ({ label, checked: true })),
  );
}

const meta = {
  title: 'Features/Data Table',
  component: DataTable,
  tags: ['vitest'],
  args: {
    id: 'storybook',
    columns: mockColumns,
    data,
    serverOptions: {
      defaultSorting: [
        {
          field: 'germline_pf_wgs',
          order: SortBodyOrderEnum.Asc,
        },
      ],
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      onSortingChange: sorting => {},
    },
    defaultColumnSettings: mockDefaultColumnSettings,
    loadingStates: {
      total: false,
      list: false,
    },
    pagination: {
      type: 'server',
      state: {
        pageIndex: 0,
        pageSize: 10,
      },
      onPaginationChange: () => {},
    },
    total: 10,
  },
  parameters: {
    screenshot: { fullWidth: true },
    msw: { handlers: noUserPreferenceHandlers },
  },
  decorators: [
    Story => (
      <BrowserRouter>
        <Story />
      </BrowserRouter>
    ),
  ],
} satisfies Meta<typeof DataTable<any>>;

export default meta;

type Story = StoryObj<typeof meta>;

// Shared full-page wrapper: every story renders the same DataTable scaffold,
// differing only by args / state.
function DataTableStory({ args, title, description }: { args: any; title: string; description?: string }) {
  return (
    <StorySection title={title} description={description}>
      <div className="bg-muted w-full size-auto overflow-auto p-3">
        <Card className="h-auto size-max w-full">
          <CardContent>
            <DataTable {...args} />
          </CardContent>
        </Card>
      </div>
    </StorySection>
  );
}

/** Keeps the server pagination state as a page does, shows the rows of the current page, and reports each change. */
function ServerPaginatedStory({
  args,
  rows,
  title,
  description,
}: {
  args: any;
  rows: TableMockData[];
  title: string;
  description: string;
}) {
  const [state, setState] = useState(args.pagination.state);
  const onPaginationChange = (update: any) => {
    args.pagination.onPaginationChange(update);
    setState(update);
  };
  return (
    <DataTableStory
      args={{
        ...args,
        data: rows.slice(state.pageIndex * state.pageSize, (state.pageIndex + 1) * state.pageSize),
        total: rows.length,
        pagination: { ...args.pagination, state, onPaginationChange },
      }}
      title={title}
      description={description}
    />
  );
}

export const Loading: Story = {
  args: {
    loadingStates: {
      list: true,
      total: true,
    },
  },
  render: args => <DataTableStory args={args} title="Loading" />,
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByRole('status')).not.toBeEmptyDOMElement();
    await expect(within(canvasElement).queryByText('tanner')).toBeNull();
  },
};

const SERVER_PAGINATION = { type: 'server', state: pageState(0), onPaginationChange: fn() };

export const DefaultSorting: Story = {
  args: {
    serverOptions: {
      defaultSorting: [{ field: 'age', order: SortBodyOrderEnum.Desc }],
      onSortingChange: fn(),
    },
    pagination: SERVER_PAGINATION,
  },
  render: args => (
    <ServerPaginatedStory
      args={args}
      rows={ROWS_BY_AGE_DESC}
      title="Default sorting"
      description="The sort icon shows on the default-sorted column on load. Sorting another column sends its key and order and goes back to the first page, and clearing it brings the default sort back."
    />
  ),
  play: async ({ canvasElement, args }) => {
    await expectDefaultSortingCycle(canvasElement, args, {
      sort: 'Sort',
      sortButton: /^Sort/,
      sortedDescending: 'Sorted descending',
      next: 'Go to next page',
    });
  },
};

export const DefaultSortingFrench: Story = {
  ...DefaultSorting,
  globals: { locale: 'fr' },
  play: async ({ canvasElement, args }) => {
    await expectDefaultSortingCycle(canvasElement, args, {
      sort: 'Trier',
      sortButton: /^Tri/,
      sortedDescending: 'Trié par ordre décroissant',
      next: 'Aller à la page suivante',
    });
  },
};

export const Empty: Story = {
  args: {
    loadingStates: {
      list: false,
      total: false,
    },
    data: [],
  },
  render: args => <DataTableStory args={args} title="Empty" />,
  play: async ({ canvasElement }) => {
    await expect((await within(canvasElement).findAllByText('No results')).length).toBeGreaterThan(0);
  },
};

export const EmptyFrench: Story = {
  ...Empty,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    await expect((await within(canvasElement).findAllByText('Aucun résultat')).length).toBeGreaterThan(0);
  },
};

export const CustomEmptyState: Story = {
  args: {
    loadingStates: {
      list: false,
      total: false,
    },
    data: [],
    emptyState: (
      <EmptyState
        title="Custom empty state"
        description="Replaces the default empty state"
        iconType="custom"
        icon={SearchIcon}
        size="mini"
      >
        <Button size="sm" variant="outline">
          Action
        </Button>
      </EmptyState>
    ),
  },
  render: args => <DataTableStory args={args} title="Custom empty state" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText('Replaces the default empty state')).toBeInTheDocument();
    await expect(canvas.getByRole('button', { name: 'Action' })).toBeInTheDocument();
  },
};

export const Error: Story = {
  args: {
    loadingStates: {
      list: false,
      total: false,
    },
    data: [],
    hasError: true,
  },
  render: args => <DataTableStory args={args} title="Error" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText('Error loading this content')).toBeInTheDocument();
    await expect(canvas.getByText('Try refreshing the page or try again in a few minutes.')).toBeInTheDocument();
  },
};

export const ErrorFrench: Story = {
  ...Error,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText('Erreur lors du chargement du contenu')).toBeInTheDocument();
    await expect(
      canvas.getByText('Essayer de rafraichir la page ou essayer à nouveau dans quelques minutes.'),
    ).toBeInTheDocument();
  },
};

export const Default: Story = {
  args: {
    enableFullscreen: true,
    enableColumnOrdering: true,
    pagination: SERVER_PAGINATION,
  },
  render: args => (
    <ServerPaginatedStory
      args={args}
      rows={SERVER_ROWS}
      title="Default"
      description="Each pagination button asks for one page through onPaginationChange, and is disabled when there is no page in its direction."
    />
  ),
  play: async ({ canvasElement, args }) => {
    await expectDefaultTable(canvasElement, {
      pin: 'Pin column',
      sort: 'Sort',
      results: 'Results 1 - 10 of 30',
      columnSettings: 'Column settings',
    });
    await expectServerPagination(canvasElement, args, {
      first: 'Go to first page',
      previous: 'Go to previous page',
      next: 'Go to next page',
      results: 'Results {from} - {to} of 30',
    });
  },
};

export const DefaultFrench: Story = {
  ...Default,
  globals: { locale: 'fr' },
  play: async ({ canvasElement, args }) => {
    await expectDefaultTable(canvasElement, {
      pin: 'Épingler la colonne',
      sort: 'Trier',
      results: 'Résultats 1 - 10 de 30',
      columnSettings: 'Paramètres des colonnes',
    });
    await expectServerPagination(canvasElement, args, {
      first: 'Aller à la première page',
      previous: 'Aller à la page précédente',
      next: 'Aller à la page suivante',
      results: 'Résultats {from} - {to} de 30',
    });
  },
};

export const DefaultColumnSettings: Story = {
  args: {
    id: 'storybook-default-column-settings',
    data: data.slice(0, 10),
    enableColumnOrdering: true,
    columns: [
      columnHelper.accessor('firstName', { id: 'firstName', header: 'First Name' }),
      columnHelper.accessor('lastName', { id: 'lastName', header: 'Last Name' }),
      columnHelper.accessor('age', { id: 'age', header: 'Age', enableSorting: false }),
      columnHelper.accessor('visits', { id: 'visits', header: 'Visits', enablePinning: false }),
      columnHelper.accessor('status', { id: 'status', header: 'Status' }),
      columnHelper.accessor('progress', { id: 'progress', header: 'Profile Progress' }),
    ] as TableColumnDef<TableMockData, any>[],
    defaultColumnSettings: createColumnSettings([
      { id: 'firstName', visible: true, label: 'First Name', pinningPosition: 'start' },
      { id: 'lastName', visible: true, label: 'Last Name' },
      { id: 'age', visible: true, label: 'Age' },
      { id: 'visits', visible: true, label: 'Visits' },
      { id: 'status', visible: false, label: 'Status' },
      { id: 'progress', visible: true, label: 'Profile Progress', pinningPosition: 'end' },
    ]),
  },
  render: args => (
    <DataTableStory
      args={args}
      title="Default column settings"
      description="A column hidden by default, columns pinned at the start and at the end by default, a column that cannot be sorted and one that cannot be pinned."
    />
  ),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('tanner');
    await expect(headerLabels(canvasElement)).toEqual(['First Name', 'Last Name', 'Age', 'Visits', 'Profile Progress']);
    await expect(headerCell(canvasElement, 'First Name')).toHaveAttribute('data-cy', 'pinned-start');
    await expect(headerCell(canvasElement, 'Profile Progress')).toHaveAttribute('data-cy', 'pinned-end');
    for (const label of ['Last Name', 'Age', 'Visits']) {
      await expect(headerCell(canvasElement, label)).not.toHaveAttribute('data-cy');
    }
    await expect(hasButton(headerCell(canvasElement, 'Age'), 'Sort')).toBe(false);
    await expect(hasButton(headerCell(canvasElement, 'Age'), 'Pin column')).toBe(true);
    await expect(hasButton(headerCell(canvasElement, 'Visits'), 'Pin column')).toBe(false);
    await expect(hasButton(headerCell(canvasElement, 'Visits'), 'Sort')).toBe(true);
    await expect(await readColumnSettingsMenu(canvasElement, 'Column settings')).toEqual([
      { label: 'First Name', checked: true },
      { label: 'Last Name', checked: true },
      { label: 'Age', checked: true },
      { label: 'Visits', checked: true },
      { label: 'Status', checked: false },
      { label: 'Profile Progress', checked: true },
    ]);
  },
};

export const HideAndShowColumn: Story = {
  args: {
    id: 'storybook-hide-and-show-column',
    data: data.slice(0, 10),
    enableColumnOrdering: true,
  },
  render: args => (
    <DataTableStory
      args={args}
      title="Hide and show column"
      description="Unchecking a column in the column settings hides it, checking it again shows it back in place."
    />
  ),
  play: async ({ canvasElement }) => {
    await expectHideAndShowColumn(canvasElement, 'Column settings');
  },
};

export const HideAndShowColumnFrench: Story = {
  ...HideAndShowColumn,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    await expectHideAndShowColumn(canvasElement, 'Paramètres des colonnes');
  },
};

export const PinAndUnpinColumn: Story = {
  args: {
    id: 'storybook-pin-and-unpin-column',
    data: data.slice(0, 10),
  },
  render: args => (
    <DataTableStory
      args={args}
      title="Pin and unpin column"
      description="The pin menu of a header pins its column at the start, and unpins it."
    />
  ),
  play: async ({ canvasElement }) => {
    await expectPinAndUnpinColumn(canvasElement, { pin: 'Pin column', pinLeft: 'Pin left', unpin: 'Unpin' });
  },
};

export const PinAndUnpinColumnFrench: Story = {
  ...PinAndUnpinColumn,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    await expectPinAndUnpinColumn(canvasElement, {
      pin: 'Épingler la colonne',
      pinLeft: 'Épingler à gauche',
      unpin: 'Désépingler',
    });
  },
};

export const ColumnSettings: Story = {
  args: {
    id: 'storybook-column-settings',
    data: data.slice(0, 10),
    enableColumnOrdering: true,
    columns: [
      columnHelper.accessor('firstName', { id: 'firstName', header: 'First Name' }),
      columnHelper.accessor('lastName', { id: 'lastName', header: 'Last Name' }),
      columnHelper.accessor('age', { id: 'age', header: 'Age' }),
      columnHelper.accessor('visits', { id: 'visits', header: 'Visits' }),
      columnHelper.accessor('status', { id: 'status', header: 'Status' }),
      columnHelper.accessor('progress', { id: 'progress', header: 'Profile Progress' }),
    ] as TableColumnDef<TableMockData, any>[],
    defaultColumnSettings: createColumnSettings([
      { id: 'firstName', visible: true, label: 'First Name', pinningPosition: 'start', fixed: true },
      { id: 'lastName', visible: true, label: 'Last Name' },
      { id: 'age', visible: true, label: 'Age' },
      { id: 'visits', visible: true, label: 'Visits' },
      { id: 'status', visible: true, label: 'Status' },
      { id: 'progress', visible: true, label: 'Profile Progress', pinningPosition: 'end' },
    ]),
  },
  render: args => (
    <DataTableStory
      args={args}
      title="Column settings"
      description="A fixed column cannot be hidden: the column settings do not list it. Reset is disabled until a setting changes, and restores the default settings."
    />
  ),
  play: async ({ canvasElement }) => {
    await expectColumnSettingsAndReset(canvasElement, {
      columnSettings: 'Column settings',
      reset: 'Reset',
      reorder: 'Reorder Status',
    });
  },
};

export const ColumnSettingsFrench: Story = {
  ...ColumnSettings,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    await expectColumnSettingsAndReset(canvasElement, {
      columnSettings: 'Paramètres des colonnes',
      reset: 'Réinitialiser',
      reorder: 'Réordonner Status',
    });
  },
};

export const Fullscreen: Story = {
  args: {
    enableFullscreen: true,
  },
  render: args => (
    <DataTableStory
      args={args}
      title="Fullscreen"
      description="Use the “Open in new canvas” button at the top right of the screen for a better preview."
    />
  ),
  parameters: { screenshot: false },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByRole('button', { name: 'Fullscreen' }));
    await expect(await canvas.findByRole('button', { name: 'Exit fullscreen' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await expect(await canvas.findByRole('button', { name: 'Fullscreen' })).toBeInTheDocument();
  },
};

export const LessThan10Results: Story = {
  args: {
    data: data.slice(0, 1),
    total: 1,
    enableFullscreen: true,
    enableColumnOrdering: true,
  },
  render: args => <DataTableStory args={args} title="Less than 10 results" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('tanner');
    await expect(bodyRows(canvasElement)).toHaveLength(1);
    await expect(canvas.getByText('Results 1 - 1 of 1')).toBeInTheDocument();
  },
};

export const DataTableFiltersAndLessThan10Results: Story = {
  args: {
    data: data.slice(0, 1),
    total: 1,
    TableFilters: <Input aria-label="Search" placeholder="Search" className="max-w-xs" />,
    enableFullscreen: true,
    enableColumnOrdering: true,
    tableIndexResultPosition: 'bottom',
  },
  render: args => <DataTableStory args={args} title="Filters + less than 10 results" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('tanner');
    await expect(canvas.getByRole('textbox', { name: 'Search' })).toBeInTheDocument();
    const table = canvasElement.querySelector('table')!;
    const results = canvas.getByText('Results 1 - 1 of 1');
    await expect(table.compareDocumentPosition(results) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  },
};

export const PaginationHidden: Story = {
  args: {
    pagination: { type: 'hidden' },
  },
  render: args => <DataTableStory args={args} title="Pagination hidden" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('tanner');
    await expect(canvas.queryByRole('button', { name: 'Go to next page' })).toBeNull();
    await expect(canvas.queryByRole('combobox', { name: 'Rows per page' })).toBeNull();
  },
};

export const PaginationLocale: Story = {
  args: {
    pagination: { type: 'locale', state: { pageIndex: 0, pageSize: 5 } },
  },
  render: args => <DataTableStory args={args} title="Pagination locale" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('tanner');
    await expect(bodyRows(canvasElement)).toHaveLength(5);
    await userEvent.click(canvas.getByRole('button', { name: 'Go to next page' }));
    await expect(await canvas.findByText(data[5].firstName)).toBeInTheDocument();
    await expect(canvas.queryByText('tanner')).toBeNull();
    await userEvent.click(canvas.getByRole('button', { name: 'Go to previous page' }));
    await expect(await canvas.findByText('tanner')).toBeInTheDocument();
  },
};

export const GroupBy: Story = {
  args: {
    data: data.slice(0, 10),
    enableFullscreen: true,
    enableColumnOrdering: true,
    columns: [
      columnHelper.accessor('firstName', {
        id: 'firstName',
        cell: info => info.getValue(),
        header: () => <span>First Name</span>,
      }),
      columnHelper.accessor(row => row.lastName, {
        id: 'lastName',
        cell: info => <i>{info.getValue()}</i>,
        header: () => <span>Last Name</span>,
      }),
      columnHelper.accessor('age', {
        id: 'age',
        header: () => 'Age',
        cell: info => info.renderValue(),
        aggregatedCell: ({ getValue }) => <>{`[${getValue()[0]}-${getValue()[1]}]`}</>,
        aggregationFn: 'extent',
        enableGrouping: true,
      }),
      columnHelper.accessor('visits', {
        id: 'visits',
        header: () => <span>Visits</span>,
        aggregationFn: 'sum',
      }),
      columnHelper.accessor('status', {
        id: 'status',
        header: 'Status',
        getGroupingValue: row => `Group By ${row.status}`,
        enableGrouping: true,
      }),
      columnHelper.accessor('progress', {
        id: 'progress',
        header: 'Profile Progress',
        cell: ({ getValue }) => `${Math.round(getValue<number>() * 100) / 100}%`,
        aggregationFn: 'mean',
        aggregatedCell: ({ getValue }) => `~${Math.round(getValue<number>() * 100) / 100}%`,
      }),
    ] as TableColumnDef<TableMockData, any>[],
  },
  render: args => <DataTableStory args={args} title="Group by" description="You can group by status." />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('tanner');
    await userEvent.click(canvas.getByRole('button', { name: 'Group by' }));
    await userEvent.click(await within(document.body).findByRole('menuitemcheckbox', { name: /Status/ }));
    await expect(await canvas.findByRole('button', { name: 'Grouped by status' })).toBeInTheDocument();
    const statuses = new Set(data.slice(0, 10).map(row => row.status));
    await expect(await canvas.findAllByRole('button', { name: 'Expand row' })).toHaveLength(statuses.size);
  },
};

export const Footer: Story = {
  args: {
    columns: [
      columnHelper.accessor('firstName', {
        cell: info => info.getValue(),
        header: () => <span>First Name</span>,
        footer: () => <span>First Name</span>,
      }),
      columnHelper.accessor(row => row.lastName, {
        id: 'lastName',
        cell: info => <i>{info.getValue()}</i>,
        header: () => <span>Last Name</span>,
        footer: () => <span>Last Name</span>,
      }),
      columnHelper.accessor('age', {
        header: () => 'Age',
        cell: info => info.renderValue(),
        footer: () => <span>Age</span>,
      }),
      columnHelper.accessor('visits', {
        header: () => <span>Visits</span>,
        footer: () => <span>Visits</span>,
      }),
      columnHelper.accessor('status', {
        header: 'Status',
        footer: () => <span>Status</span>,
      }),
      columnHelper.accessor('progress', {
        header: 'Profile Progress',
        footer: () => <span>Profile Progress</span>,
      }),
    ],
  },
  render: args => <DataTableStory args={args} title="Footer" />,
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('tanner');
    const footers = Array.from(canvasElement.querySelectorAll('tfoot td, tfoot th')).map(cell =>
      cell.textContent?.trim(),
    );
    await expect(footers).toEqual(COLUMN_LABELS);
  },
};

function SelectableDataTableStory({ args }: { args: any }) {
  const [rowSelection, setRowSelection] = useState({});
  const selectedCount = Object.keys(rowSelection).length;

  return (
    <DataTableStory
      title="Row selection"
      description="`enableRowSelectionColumn` adds the checkbox column, pinned first; `toolbarActions` renders left of the table settings; `selectionSummary` replaces the results index while rows are selected."
      args={{
        ...args,
        rowSelection,
        onRowSelectionChange: setRowSelection,
        toolbarActions:
          selectedCount === 0 ? (
            <Tooltip>
              <TooltipTrigger asChild>
                {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- focusable so keyboard users can open the tooltip */}
                <span tabIndex={0}>
                  <Button size="sm" disabled>
                    Download report
                  </Button>
                </span>
              </TooltipTrigger>
              <TooltipContent>Select at least one item</TooltipContent>
            </Tooltip>
          ) : (
            <Button size="sm">Download report</Button>
          ),
        selectionSummary: selectedCount > 0 ? <TableSelectionSummary count={selectedCount} /> : undefined,
      }}
    />
  );
}

export const RowSelection: Story = {
  args: {
    data: data.slice(0, 10),
    enableFullscreen: true,
    enableColumnOrdering: true,
    enableRowSelectionColumn: true,
    getRowId: (row: TableMockData) => `${row.firstName}-${row.lastName}`,
  },
  render: args => <SelectableDataTableStory args={args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('tanner');
    const selectionHeader = headerCells(canvasElement)[0];
    await expect(selectionHeader).toHaveAttribute('data-cy', 'pinned-start');
    await expect(
      within(selectionHeader).getByRole('checkbox', { name: 'Select all rows on this page' }),
    ).toBeInTheDocument();
    await expect(canvas.getByRole('button', { name: 'Download report' })).toBeDisabled();
    await userEvent.click(canvas.getAllByRole('checkbox', { name: 'Select row' })[0]);
    await expect(canvas.getByRole('button', { name: 'Download report' })).toBeEnabled();
    await expect(await canvas.findByText('1 item selected')).toBeInTheDocument();
  },
};
