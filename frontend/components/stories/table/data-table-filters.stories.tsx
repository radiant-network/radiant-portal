// @ts-nocheck
import { useState } from 'react';
import { BrowserRouter } from 'react-router';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { http } from 'msw';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { SortBodyOrderEnum } from '@/api/api';
import TableFilters from '@/apps/case/src/exploration/table/case-exploration-table-filters';
import type { IFilterButton } from '@/components/base/buttons/filter-button';
import { createAppColumnHelper } from '@/components/base/data-table/data-table';
import DataTable, { createColumnSettings, type TableColumnDef } from '@/components/base/data-table/data-table';
import DataTableFilters from '@/components/base/data-table/filters/data-table-filters';

import {
  caseAutocompleteApi,
  caseFiltersApi,
  caseSearchApi,
  httpCaseAutocompleteResponse,
  httpCaseFiltersApiResponse,
  httpCaseSearchApiResponse,
} from '../api/api-case';
import { StorySection } from '../story-section';

import { data, type TableMockData } from './table-mock';

const columnHelper = createAppColumnHelper<TableMockData>();

const meta = {
  title: 'Features/Data Table/Filters',
  component: DataTable,
  args: {
    id: 'storybook',
    columns: [
      columnHelper.accessor('firstName', {
        cell: info => info.getValue(),
        header: () => <span>First Name</span>,
      }),
      columnHelper.accessor(row => row.lastName, {
        id: 'lastName',
        cell: info => <i>{info.getValue()}</i>,
        header: () => <span>Last Name</span>,
      }),
      columnHelper.accessor('age', {
        header: () => 'Age',
        cell: info => info.renderValue(),
      }),
      columnHelper.accessor('visits', {
        header: () => <span>Visits</span>,
      }),
      columnHelper.accessor('status', {
        header: 'Status',
      }),
      columnHelper.accessor('progress', {
        header: 'Profile Progress',
      }),
    ] as TableColumnDef<TableMockData, any>[],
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
    defaultColumnSettings: createColumnSettings([
      {
        id: 'firstName',
        visible: true,
        label: 'First Name',
      },
      {
        id: 'lastName',
        visible: true,
        label: 'Last Name',
      },
      {
        id: 'age',
        visible: true,
        label: 'Age',
      },
      {
        id: 'visits',
        visible: true,
        label: 'firstName',
      },
      {
        id: 'status',
        visible: true,
        label: 'Status',
      },
      {
        id: 'progress',
        visible: true,
        label: 'Profile Progress',
      },
    ]),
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

export const Loading: Story = {
  args: {
    loadingStates: {
      list: true,
      total: true,
    },
    enableColumnOrdering: false,
    enableFullscreen: true,
    tableIndexResultPosition: 'hidden',
    TableFilters: <TableFilters loading={true} setSearchCriteria={() => {}} />,
  },
  render: args => (
    <StorySection title="Loading">
      <DataTable {...args} />
    </StorySection>
  ),
};

export const Default: Story = {
  parameters: {
    msw: {
      handlers: [
        http.post(caseSearchApi, httpCaseSearchApiResponse),
        http.post(caseFiltersApi, httpCaseFiltersApiResponse),
        http.get(caseAutocompleteApi, httpCaseAutocompleteResponse),
      ],
    },
  },
  args: {
    loadingStates: {
      list: false,
      total: false,
    },
    data,
    enableColumnOrdering: false,
    enableFullscreen: true,
    tableIndexResultPosition: 'hidden',
    TableFilters: <TableFilters loading={false} setSearchCriteria={() => {}} />,
  },
  render: args => (
    <StorySection title="Default">
      <DataTable {...args} />
    </StorySection>
  ),
};

const WRAPPING_CRITERIAS = {
  priority: { key: 'priority', weight: 1, visible: true },
  status: { key: 'status', weight: 2, visible: true },
  type: { key: 'type', weight: 3, visible: true },
  diagnosis_lab: { key: 'diagnosis_lab', weight: 4, visible: true },
  analysis: { key: 'analysis', weight: 5, visible: true },
  project: { key: 'project', visible: false },
};

const WRAPPING_LABELS = {
  priority: 'Priority',
  status: 'Status',
  type: 'Type',
  diagnosis_lab: 'Diagnostic lab',
  analysis: 'Analysis',
  project: 'Project',
};

function WrappingFilters() {
  const [filters, setFilters] = useState({ priority: ['stat'] });
  const [changedFilterButtons, setChangedFilterButtons] = useState<string[]>([]);
  const [openFilters, setOpenFilters] = useState<Record<string, boolean>>({});

  const filterButtons: IFilterButton[] = Object.values(WRAPPING_CRITERIAS).map(({ key, visible }) => ({
    key,
    label: WRAPPING_LABELS[key],
    isVisible: visible,
    isOpen: false,
    selectedItems: filters[key] ?? [],
    options: [{ key: 'stat', label: 'STAT' }],
  }));

  return (
    <DataTableFilters
      loading={false}
      filterSearch={{ placeholder: 'Case, Run, Patient, or MRN', api: async () => ({ data: [] }) }}
      filterButtons={filterButtons}
      changedFilterButtons={changedFilterButtons}
      setChangedFilterButtons={setChangedFilterButtons}
      filters={filters}
      setFilters={setFilters}
      openFilters={openFilters}
      setOpenFilters={setOpenFilters}
      setSearchCriteria={() => {}}
      criterias={WRAPPING_CRITERIAS}
      defaultFilters={{}}
    />
  );
}

export const Wrapping: Story = {
  tags: ['vitest'],
  parameters: {
    // cmdk points aria-controls at its list even while the list is not rendered
    a11y: { options: { rules: { 'aria-valid-attr-value': { enabled: false } } } },
  },
  render: () => (
    <StorySection title="Wrapping" description="Filters that don't fit wrap one by one, not as a whole group.">
      <div className="flex flex-col gap-8">
        <div className="w-[640px]" data-testid="wrapping">
          <WrappingFilters />
        </div>
        <div className="w-[380px]" data-testid="wrapping-narrow">
          <WrappingFilters />
        </div>
      </div>
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    const container = canvasElement.querySelector('[data-testid="wrapping"]')!;
    const search = container.querySelector('[data-cy="table-filters-search-input"]')!.closest('[cmdk-root]')!;
    const bottom = (element: Element) => Math.round(element.getBoundingClientRect().bottom);
    const button = (key: string) => container.querySelector(`[data-cy="filter-button-${key}"]`)!;

    // The first filter stays next to the search, the last ones wrap below it
    await expect(Math.abs(bottom(button('priority')) - bottom(search))).toBeLessThanOrEqual(1);
    await expect(bottom(button('more'))).toBeGreaterThan(bottom(search));

    // More and Clear stay on the line of the last filter instead of wrapping alone
    const narrow = canvasElement.querySelector('[data-testid="wrapping-narrow"]')!;
    const analysis = narrow.querySelector('[data-cy="filter-button-analysis"]')!;
    await expect(bottom(narrow.querySelector('[data-cy="filter-button-more"]')!)).toBe(bottom(analysis));
    await expect(bottom(narrow.querySelector('[data-cy="table-filters-clear"]')!)).toBe(bottom(analysis));
  },
};

const CRITERIAS = {
  status: { key: 'status_code', weight: 2, visible: true },
  priority: { key: 'priority_code', weight: 1, visible: true },
  project: { key: 'project_code', visible: false },
  analysis: { key: 'analysis_code', visible: false },
};

const FILTERS = {
  status: {
    label: 'Status',
    options: [
      { key: 'active', label: 'Active' },
      { key: 'completed', label: 'Completed' },
    ],
  },
  priority: {
    label: 'Priority',
    options: [
      { key: 'stat', label: 'STAT' },
      { key: 'routine', label: 'Routine' },
    ],
  },
  project: { label: 'Project', options: [{ key: 'N1', label: 'Neurodevelopment' }], showKey: true },
  analysis: { label: 'Analysis', options: [{ key: 'WGA', label: 'Whole genome' }], showKey: true },
};

function ControlledFilters({ setSearchCriteria }: { setSearchCriteria: (criteria: unknown) => void }) {
  const [filters, setFilters] = useState<Record<string, string[]>>({});
  const [changedFilterButtons, setChangedFilterButtons] = useState<string[]>([]);
  const [openFilters, setOpenFilters] = useState<Record<string, boolean>>({});

  const filterButtons: IFilterButton[] = Object.entries(CRITERIAS).map(([key, { visible }]) => ({
    key,
    ...FILTERS[key],
    isVisible: visible || changedFilterButtons.includes(key) || (filters[key] ?? []).length > 0,
    isOpen: openFilters[key] ?? false,
    selectedItems: filters[key] ?? [],
  }));

  return (
    <DataTableFilters
      filterButtons={filterButtons}
      changedFilterButtons={changedFilterButtons}
      setChangedFilterButtons={setChangedFilterButtons}
      filters={filters}
      setFilters={setFilters}
      openFilters={openFilters}
      setOpenFilters={setOpenFilters}
      setSearchCriteria={setSearchCriteria}
      criterias={CRITERIAS}
      defaultFilters={{}}
    />
  );
}

const filterButtonKeys = (canvasElement: HTMLElement) =>
  Array.from(canvasElement.querySelectorAll('[data-cy^="filter-button-"]')).map(button =>
    button.getAttribute('data-cy')!.replace('filter-button-', ''),
  );
const filterButton = (canvasElement: HTMLElement, key: string) =>
  canvasElement.querySelector<HTMLElement>(`[data-cy="filter-button-${key}"]`)!;
const filterOption = (filter: string, option: string) =>
  waitFor(() => {
    const element = document.querySelector<HTMLElement>(`[data-cy="filter-option-${filter}-${option}"]`);
    expect(element).not.toBeNull();
    return element!;
  });
const optionTexts = (filter: string) =>
  Array.from(document.querySelectorAll(`[data-cy^="filter-option-${filter}-"]`)).map(option =>
    option.closest('[cmdk-item]')?.textContent?.trim(),
  );
const clearAllButton = (canvasElement: HTMLElement) =>
  canvasElement.querySelector<HTMLElement>('[data-cy="table-filters-clear"]');

async function closePopover() {
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(within(document.body).queryByRole('dialog')).toBeNull());
}

// A filter opened on appear ignores its first close request
async function closePopoverOpenedOnAppear() {
  await userEvent.keyboard('{Escape}');
  await closePopover();
}

async function addFilterFromMore(canvasElement: HTMLElement, key: string) {
  await userEvent.click(filterButton(canvasElement, 'more'));
  await userEvent.click(await filterOption('more', key));
  await waitFor(() => expect(filterButtonKeys(canvasElement)).toContain(key));
  await expect(await filterOption(key, FILTERS[key].options[0].key)).toBeVisible();
  await closePopoverOpenedOnAppear();
}

async function expectHiddenFiltersAndMore(canvasElement: HTMLElement, more: string) {
  await expect(filterButtonKeys(canvasElement)).toEqual(['priority', 'status', 'more']);
  await expect(filterButton(canvasElement, 'more')).toHaveTextContent(more);

  await userEvent.click(filterButton(canvasElement, 'more'));
  await filterOption('more', 'analysis');
  await expect(optionTexts('more')).toEqual(['Project', 'Analysis']);
  await userEvent.click(await filterOption('more', 'analysis'));

  await waitFor(() => expect(filterButtonKeys(canvasElement)).toEqual(['priority', 'status', 'analysis', 'more']));
  await expect(await filterOption('analysis', 'WGA')).toBeVisible();
  await closePopoverOpenedOnAppear();

  await addFilterFromMore(canvasElement, 'project');
  await expect(filterButtonKeys(canvasElement)).toEqual(['priority', 'status', 'analysis', 'project']);
}

export const HiddenFiltersAndMore: Story = {
  tags: ['vitest'],
  render: () => (
    <StorySection
      title="Hidden filters and More"
      description="Visible filters are ordered by weight. More lists the hidden filters; choosing one adds it after the others, open, and removes it from More."
    >
      <ControlledFilters setSearchCriteria={() => {}} />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    await expectHiddenFiltersAndMore(canvasElement, 'More');
  },
};

// The story indexer reads tags statically, so a spread story declares its own
export const HiddenFiltersAndMoreFrench: Story = {
  ...HiddenFiltersAndMore,
  tags: ['vitest'],
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    await expectHiddenFiltersAndMore(canvasElement, 'Plus');
  },
};

export const KeyLabelOptions: Story = {
  tags: ['vitest'],
  args: { setSearchCriteria: fn() },
  render: args => (
    <StorySection
      title="Key and label options"
      description="A filter with showKey lists each option as “key - label”, and sends the key."
    >
      <ControlledFilters setSearchCriteria={args.setSearchCriteria} />
    </StorySection>
  ),
  play: async ({ canvasElement, args }) => {
    await addFilterFromMore(canvasElement, 'project');
    await userEvent.click(filterButton(canvasElement, 'project'));
    await filterOption('project', 'N1');
    await expect(optionTexts('project')).toEqual(['N1 - Neurodevelopment']);

    await userEvent.click(await filterOption('project', 'N1'));
    await waitFor(() =>
      expect(args.setSearchCriteria).toHaveBeenLastCalledWith([{ field: 'project_code', value: ['N1'] }]),
    );
    await expect(await filterOption('project', 'N1')).toHaveAttribute('data-state', 'checked');
    await closePopover();
  },
};

async function expectClear(canvasElement: HTMLElement, args: any, clear: string) {
  const lastCriteria = () => args.setSearchCriteria.mock.lastCall?.[0];
  await expect(clearAllButton(canvasElement)).toBeNull();

  await userEvent.click(filterButton(canvasElement, 'priority'));
  await userEvent.click(await filterOption('priority', 'stat'));
  await closePopover();
  await userEvent.click(filterButton(canvasElement, 'status'));
  await userEvent.click(await filterOption('status', 'active'));
  await waitFor(() =>
    expect(lastCriteria()).toEqual([
      { field: 'priority_code', value: ['stat'] },
      { field: 'status_code', value: ['active'] },
    ]),
  );
  await expect(canvasElement.querySelector('[data-cy="filter-badge-status"]')).toHaveTextContent('1');

  const clearStatus = document.querySelector<HTMLElement>('[data-cy="filter-clear-status"]')!;
  await expect(clearStatus).toHaveTextContent(clear);
  await userEvent.click(clearStatus);
  await waitFor(() => expect(lastCriteria()).toEqual([{ field: 'priority_code', value: ['stat'] }]));
  await expect(canvasElement.querySelector('[data-cy="filter-badge-status"]')).toBeNull();
  await closePopover();

  await addFilterFromMore(canvasElement, 'project');
  await expect(clearAllButton(canvasElement)).toHaveTextContent(clear);

  await userEvent.click(clearAllButton(canvasElement)!);
  await waitFor(() => expect(lastCriteria()).toEqual([]));
  await expect(filterButtonKeys(canvasElement)).toEqual(['priority', 'status', 'more']);
  await expect(canvasElement.querySelector('[data-cy="filter-badge-priority"]')).toBeNull();
  await expect(clearAllButton(canvasElement)).toBeNull();
}

export const Clear: Story = {
  tags: ['vitest'],
  args: { setSearchCriteria: fn() },
  render: args => (
    <StorySection
      title="Clear"
      description="Selecting an option sends it in the search criteria. Clear in a filter empties that filter; Clear all empties every filter and hides the filters added from More."
    >
      <ControlledFilters setSearchCriteria={args.setSearchCriteria} />
    </StorySection>
  ),
  play: async ({ canvasElement, args }) => {
    await expectClear(canvasElement, args, 'Clear');
  },
};

export const ClearFrench: Story = {
  ...Clear,
  tags: ['vitest'],
  globals: { locale: 'fr' },
  play: async ({ canvasElement, args }) => {
    await expectClear(canvasElement, args, 'Effacer');
  },
};
