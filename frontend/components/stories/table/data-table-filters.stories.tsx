// @ts-nocheck
import { useState } from 'react';
import { BrowserRouter } from 'react-router';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { http } from 'msw';
import { expect } from 'storybook/test';

import { SortBodyOrderEnum } from '@/api/api';
import TableFilters from '@/apps/case/src/exploration/table/case-exploration-table-filters';
import type { IFilterButton } from '@/components/base/buttons/filter-button';
import { createAppColumnHelper } from '@/components/base/data-table/data-table';
import DataTable, { createColumnSettings, type TableColumnDef } from '@/components/base/data-table/data-table';
import DataTableFilters from '@/components/base/data-table/filters/data-table-filters';
import { ApplicationId, ConfigProvider, type PortalConfig } from '@/components/cores/applications-config';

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

const config: PortalConfig = {
  variant_entity: {
    app_id: ApplicationId.variant_entity,
  },
  germline_snv_occurrence: {
    app_id: ApplicationId.germline_snv_occurrence,
    aggregations: [] as any,
  },
  germline_cnv_occurrence: {
    app_id: ApplicationId.germline_cnv_occurrence,
    aggregations: [] as any,
  },
  admin: {
    admin_code: 'admin',
    app_id: ApplicationId.admin,
  },
  portal: {
    name: '',
    navigation: {},
  },
};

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
        <ConfigProvider config={config}>
          <Story />
        </ConfigProvider>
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
