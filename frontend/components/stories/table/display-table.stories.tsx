import { useState } from 'react';
import { BrowserRouter } from 'react-router';
import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CellContext, HeaderContext, RowSelectionState } from '@tanstack/react-table';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { SavedFilterType } from '@/api/api';
import RowSelectionCell from '@/components/base/data-table/cells/row-selection-cell';
import { type AppFeatures, createAppColumnHelper, type TableColumnDef } from '@/components/base/data-table/data-table';
import DisplayTable from '@/components/base/data-table/display-table';
import RowSelectionHeader from '@/components/base/data-table/headers/table-row-selection-header';
import { ApplicationId, ConfigProvider, type PortalConfig } from '@/components/cores/applications-config';

import { StorySection } from '../story-section';

import { data, type TableMockData } from './table-mock';

const columnHelper = createAppColumnHelper<TableMockData>();

const COLUMN_LABELS = ['First Name', 'Last Name', 'Age', 'Visits', 'Status', 'Profile Progress'];

const headerRows = (canvasElement: HTMLElement) => Array.from(canvasElement.querySelectorAll('thead tr'));
const headerLabels = (row: Element) => Array.from(row.querySelectorAll('th')).map(th => th.textContent?.trim());
const bodyRows = (canvasElement: HTMLElement) => Array.from(canvasElement.querySelectorAll('tbody tr'));
const scrollContainer = (canvasElement: HTMLElement) => within(canvasElement).getByRole('status').parentElement!;

/** Every column in order, every row, and none of the DataTable actions: no pinning, no sorting. */
async function expectPlainTable(canvasElement: HTMLElement) {
  await within(canvasElement).findByText('tanner');
  await expect(headerLabels(headerRows(canvasElement)[0])).toEqual(COLUMN_LABELS);
  await expect(bodyRows(canvasElement)).toHaveLength(data.length);
  await expect(within(canvasElement).queryAllByRole('button')).toHaveLength(0);
  await expect(canvasElement.querySelector('thead th[data-cy^="pinned"]')).toBeNull();
  await expect(within(canvasElement).getByRole('status')).toBeEmptyDOMElement();
}

const config: PortalConfig = {
  variant_entity: {
    app_id: ApplicationId.variant_entity,
  },
  germline_snv_occurrence: {
    app_id: ApplicationId.germline_snv_occurrence,
    aggregations: [] as any,
    saved_filter_type: SavedFilterType.GERMLINE_SNV_OCCURRENCE,
  },
  germline_cnv_occurrence: {
    app_id: ApplicationId.germline_cnv_occurrence,
    aggregations: [] as any,
    saved_filter_type: SavedFilterType.GERMLINE_CNV_OCCURRENCE,
  },
  somatic_snv_to_occurrence: {
    app_id: ApplicationId.somatic_snv_to_occurrence,
    aggregations: [] as any,
    saved_filter_type: SavedFilterType.SOMATIC_SNV_OCCURRENCE,
  },
  somatic_snv_tn_occurrence: {
    app_id: ApplicationId.somatic_snv_tn_occurrence,
    aggregations: [] as any,
    saved_filter_type: SavedFilterType.SOMATIC_SNV_OCCURRENCE,
  },
  somatic_cnv_to_occurrence: {
    app_id: ApplicationId.somatic_cnv_to_occurrence,
    aggregations: [] as any,
    saved_filter_type: SavedFilterType.SOMATIC_CNV_OCCURRENCE,
  },
  admin: {
    admin_code: 'admin',
    app_id: ApplicationId.admin,
  },
  portal: {
    name: '',
    default_language: 'en',
    navigation: {},
  },
};

const meta = {
  title: 'Components/Display Table',
  component: DisplayTable,
  tags: ['vitest'],
  args: {
    data,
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
  parameters: {
    screenshot: { fullWidth: true },
  },
} satisfies Meta<typeof DisplayTable>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {},
  render: args => (
    <StorySection title="Default">
      <DisplayTable {...args} />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    await expectPlainTable(canvasElement);
    await expect(scrollContainer(canvasElement).style.maxHeight).not.toBe('');
    await expect(within(canvasElement).queryByRole('region')).toBeNull();
  },
};

export const Borderless: Story = {
  args: {
    variant: 'borderless',
  },
  render: args => (
    <StorySection title="Borderless">
      <DisplayTable {...args} />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    await expectPlainTable(canvasElement);
    await expect(canvasElement.querySelector('table')).not.toHaveClass('border-collapse');
  },
};

export const Border: Story = {
  args: {
    variant: 'border',
  },
  render: args => (
    <StorySection title="Border">
      <DisplayTable {...args} />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    await expectPlainTable(canvasElement);
    await expect(canvasElement.querySelector('table')).toHaveClass('border-collapse');
  },
};

export const FullHeight: Story = {
  args: {
    fullHeight: true,
  },
  render: args => (
    <StorySection
      title="Full height"
      description="Renders every row without the default 10-row max height, so the table never scrolls vertically."
    >
      <DisplayTable {...args} />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    await expectPlainTable(canvasElement);
    await expect(scrollContainer(canvasElement).style.maxHeight).toBe('');
    await expect(within(canvasElement).queryByRole('region')).toBeNull();
    await expect(scrollContainer(canvasElement)).not.toHaveAttribute('tabindex');
  },
};

export const WithHeaderGroups: Story = {
  args: {
    variant: 'border',
    columns: [
      columnHelper.group({
        id: 'group_1',
        header: () => <span>Group 1</span>,
        columns: columnHelper.columns([
          columnHelper.accessor('firstName', {
            cell: info => info.getValue(),
            header: () => <span>First Name</span>,
            footer: props => props.column.id,
          }),
          columnHelper.accessor(row => row.lastName, {
            id: 'lastName',
            cell: info => info.getValue(),
            header: () => <span>Last Name</span>,
            footer: props => props.column.id,
          }),
        ]),
      }),
      columnHelper.group({
        header: 'group_2',
        columns: columnHelper.columns([
          columnHelper.accessor('age', {
            header: () => 'Age',
            footer: props => props.column.id,
          }),
          columnHelper.group({
            header: 'More Info',
            columns: columnHelper.columns([
              columnHelper.accessor('visits', {
                header: () => <span>Visits</span>,
              }),
              columnHelper.accessor('status', {
                header: 'Status',
              }),
              columnHelper.accessor('progress', {
                header: 'Profile Progress',
              }),
            ]),
          }),
        ]),
      }),
    ] as TableColumnDef<TableMockData, any>[],
  },
  render: args => (
    <StorySection title="With header groups">
      <DisplayTable {...args} />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('tanner');
    const groupHeader = (label: string) =>
      Array.from(canvasElement.querySelectorAll('thead th')).find(th => th.textContent?.trim() === label)!;
    await expect(groupHeader('Group 1')).toHaveAttribute('colspan', '2');
    await expect(groupHeader('group_2')).toHaveAttribute('colspan', '4');
    await expect(groupHeader('More Info')).toHaveAttribute('colspan', '3');
    await expect(canvasElement.querySelectorAll('thead td').length).toBeGreaterThan(0);
    const container = scrollContainer(canvasElement);
    await waitFor(() => expect(within(canvasElement).getByRole('region')).toBe(container));
    await expect(container).toHaveAttribute('tabindex', '0');
    for (const th of Array.from(canvasElement.querySelectorAll('thead th'))) {
      await expect(th.textContent?.trim()).not.toBe('');
    }
    const rows = headerRows(canvasElement);
    await expect(headerLabels(rows[rows.length - 1]).filter(Boolean)).toEqual([
      'First Name',
      'Last Name',
      'Age',
      'Visits',
      'Status',
      'Profile Progress',
    ]);
    const footers = Array.from(canvasElement.querySelectorAll('tfoot td')).map(cell => cell.textContent?.trim());
    await expect(footers.filter(Boolean)).toEqual(['firstName', 'lastName', 'age']);
  },
};

export const Loading: Story = {
  args: {
    loading: true,
  },
  render: args => (
    <StorySection title="Loading" description="Renders skeleton rows in place of the data while it is loading.">
      <DisplayTable {...args} />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('status')).not.toBeEmptyDOMElement();
    await expect(canvasElement.querySelector('table')).toHaveAttribute('aria-hidden', 'true');
    await expect(canvas.queryByText('tanner')).toBeNull();
  },
};

export const Empty: Story = {
  args: {
    data: [],
  },
  render: args => (
    <StorySection title="Empty">
      <DisplayTable {...args} />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByText('No results')).toBeInTheDocument();
    await expect(within(canvasElement).queryByRole('region')).toBeNull();
  },
};

export const EmptyFrench: Story = {
  ...Empty,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByText('Aucun résultat')).toBeInTheDocument();
  },
};

export const WithRowSelection: Story = {
  args: {
    columns: [
      {
        id: 'rowSelection',
        size: 48,
        maxSize: 48,
        header: (header: HeaderContext<AppFeatures, any, unknown>) => <RowSelectionHeader table={header.table} />,
        cell: (info: CellContext<AppFeatures, any, unknown>) => <RowSelectionCell row={info.row} />,
      },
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
  },
  render: args => {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
    return (
      <StorySection
        title="With row selection"
        description="Click a row's checkbox to select it, or use the header checkbox to toggle all rows on the page."
      >
        <DisplayTable {...args} rowSelection={rowSelection} onRowSelectionChange={setRowSelection} />
      </StorySection>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('tanner');
    const rowCheckboxes = () => within(canvasElement.querySelector('tbody')!).getAllByRole('checkbox');
    await expect(rowCheckboxes().every(box => box.getAttribute('data-state') === 'unchecked')).toBe(true);
    await userEvent.click(canvas.getByRole('checkbox', { name: 'Select all rows on this page' }));
    await expect(rowCheckboxes().every(box => box.getAttribute('data-state') === 'checked')).toBe(true);
  },
};
