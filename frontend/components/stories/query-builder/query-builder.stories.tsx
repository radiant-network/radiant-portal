/* eslint-disable no-use-before-define */
import { MemoryRouter, Route, Routes } from 'react-router';
import type { Meta, StoryObj } from '@storybook/react-vite';
import axios from 'axios';
import { delay, http, HttpResponse } from 'msw';
import { expect, mocked, userEvent, waitFor, within } from 'storybook/test';
import { SWRConfig } from 'swr';

import { SavedFilterType } from '@/api/index';
import type { TableColumnDef } from '@/components/base/data-table/data-table';
import {
  getDefaultQBContext,
  type ICountInput,
  type IListInput,
} from '@/components/base/query-builder/hooks/use-query-builder';
import QueryBuilder from '@/components/base/query-builder/query-builder';
import QueryBuilderDataTable from '@/components/base/query-builder/query-builder-data-table';
import { RangeOperators } from '@/components/base/query-builder/type';
import { ApplicationId, ConfigProvider, FilterTypes, type PortalConfig } from '@/components/cores/applications-config';
import { TEST_PORTAL_CONFIG } from '@/components/tests/portal-config';
import { useCaseIdFromParam, useSeqIdFromSearchParam, useTaskIdFromSearchParam } from '@/utils/helper';

import {
  httpOccurrenceAggregateApiResponse,
  httpOccurrenceAggregateStatisticsApiResponse,
  occurrenceAggregateApi,
  occurrenceAggregateStatisticApi,
} from '../api/api-occurrence';
import { userPreferenceApi } from '../api/api-user-preference';
import { httpMockCountApiResponse, httpMockListApiResponse, mockCountApi, mockListApi } from '../api/mock-api';
import { StorySection } from '../story-section';
import { mockColumnHelper, mockColumns, type TableMockData } from '../table/table-mock';

// Shared render: every story shows the same QueryBuilder + data table, differing only
// by the mocked SQON state.
function QueryBuilderStory({ args, title, description }: { args: any; title: string; description?: string }) {
  return (
    <StorySection title={title} description={description}>
      <div className="w-full">
        <QueryBuilder appId={args.appId} defaultSidebarOpen={args.defaultSidebarOpen} fetcher={args.fetcher}>
          <QueryBuilderDataTable
            id="storybook-query-builder"
            columns={
              [
                ...mockColumns,
                mockColumnHelper.accessor('isActive', {
                  header: 'Active',
                }),
              ] as TableColumnDef<TableMockData, any>[]
            }
            defaultColumnSettings={[]}
          />
        </QueryBuilder>
      </div>
    </StorySection>
  );
}

const SIDEBAR_GROUP = 'Variant';

// Each pill change saves the query builder state, and the toolbar lists the saved filters
const persistenceHandlers = [
  http.post(userPreferenceApi, () => HttpResponse.json({})),
  http.get('*/users/saved_filters', () => HttpResponse.json([])),
];

type SqonCriterion = { op: string; content: { field: string; value: (string | number)[] } };
type ListBody = { listBody?: { sqon?: { content: SqonCriterion[] } } };

const listBodies: ListBody[] = [];
const recordListRequests = http.post(mockListApi, async info => {
  listBodies.push((await info.request.clone().json()) as ListBody);
  return httpMockListApiResponse(info);
});
// A pill shows its operator only as an icon: read the one the table requested
const requestedCriterion = (field: string) =>
  listBodies.at(-1)?.listBody?.sqon?.content.find(criterion => criterion.content.field === field);

const element = (selector: string) =>
  waitFor(() => {
    const found = document.querySelector<HTMLElement>(selector);
    expect(found).not.toBeNull();
    return found!;
  });

// A facet disables Clear while it reloads its counts
async function facetClearButton(field: string) {
  const button = await element(`[data-cy="facet-clear-button-${field}"]`);
  await waitFor(() => expect(button).toBeEnabled());
  return button;
}

const pills = () => Array.from(document.querySelectorAll<HTMLElement>('[data-cy="query-pill"]'));
const pillOf = (label: string) => pills().find(pill => pill.textContent?.startsWith(label));

// TODO: the labels switch of a non-empty query has no accessible name, so axe fails while a pill is shown
async function removeAllPills() {
  while (pills().length > 0) {
    const count = pills().length;
    await userEvent.click(pills()[0].querySelector<HTMLElement>('[data-cy="query-pill-remove"]')!);
    await waitFor(() => expect(pills()).toHaveLength(count - 1));
  }
  await waitFor(() => expect(document.querySelector('[data-cy="labels-switch"]')).toBeNull());
}

async function openFacet(field: string) {
  // The saved query loads after the first render
  await waitFor(() => expect(pills().length).toBeGreaterThan(0), { timeout: 5000 });
  const group = await waitFor(() => {
    const item = Array.from(document.querySelectorAll<HTMLElement>('[data-sidebar="menu-button"]')).find(
      menuButton => menuButton.textContent?.trim() === SIDEBAR_GROUP,
    );
    expect(item).toBeDefined();
    return item!;
  });
  await userEvent.click(group);
  await userEvent.click(await element(`[data-cy="facet-header-${field}"]`));
}

type NumericalLabels = {
  defaultOperator: string;
  lessThan: string;
  greaterThan: string;
  apply: string;
  clear: string;
};

async function expectNumerical({ defaultOperator, lessThan, greaterThan, apply, clear }: NumericalLabels) {
  // `age` has no preloaded pill, so applying it creates one
  const operatorTrigger = () => element('#age_operator [role="combobox"]');
  const input = () => element('#age_value');
  const applyButton = () => element('[data-cy="facet-apply-button-age"]');
  const clearButton = () => element('#age_clear');
  const chooseOperator = async (name: string) => {
    await userEvent.click(await operatorTrigger());
    await userEvent.click(await within(document.body).findByRole('option', { name }));
  };

  const textOf = (node: Element) => node.textContent?.trim();

  listBodies.length = 0;

  await openFacet('age');
  const trigger = await operatorTrigger();
  await waitFor(() => expect(textOf(trigger)).toBe(defaultOperator));
  await expect(await applyButton()).toHaveTextContent(apply);
  await expect(await applyButton()).toBeDisabled();
  await expect(await clearButton()).toHaveTextContent(clear);
  await expect(pills()).toHaveLength(2);

  await chooseOperator(lessThan);
  await waitFor(() => expect(textOf(trigger)).toBe(lessThan));
  await userEvent.type(await input(), '30');
  await userEvent.click(await applyButton());
  await waitFor(() => expect(pillOf('age')).toHaveTextContent('30'));
  await waitFor(() => expect(requestedCriterion('age')).toEqual({ op: '<', content: { field: 'age', value: [30] } }));
  await expect(pills()).toHaveLength(3);

  await chooseOperator(greaterThan);
  await userEvent.click(await applyButton());
  await waitFor(() => expect(requestedCriterion('age')).toEqual({ op: '>', content: { field: 'age', value: [30] } }));
  await expect(pillOf('age')).toHaveTextContent('30');
  await expect(pills()).toHaveLength(3);

  await userEvent.click(await clearButton());
  const valueInput = await input();
  await waitFor(() => expect(textOf(trigger)).toBe(defaultOperator));
  await waitFor(() => expect(valueInput).toHaveValue(''));
  await expect(pillOf('age')).toHaveTextContent('30');

  await removeAllPills();
  // TODO: the operator select has no accessible name, so axe fails while the facet is open
  await userEvent.click(await element('[data-cy="facet-header-age"]'));
  await waitFor(() => expect(document.querySelector('[data-cy="facet-state-open"]')).toBeNull());
  // Keeps the focus ring of the facet header out of the screenshot
  (document.activeElement as HTMLElement | null)?.blur();
}

const facetListConfig: PortalConfig = {
  ...TEST_PORTAL_CONFIG,
  germline_snv_occurrence: {
    app_id: ApplicationId.germline_snv_occurrence,
    saved_filter_type: SavedFilterType.GERMLINE_SNV_OCCURRENCE,
    aggregations: {
      variant: {
        items: [
          {
            key: 'firstName',
            translation_key: 'multiple',
            type: FilterTypes.MULTIPLE,
          },
          {
            key: 'lastName',
            translation_key: 'multiple (with dictionary)',
            type: FilterTypes.MULTIPLE,
          },
          {
            key: 'status',
            translation_key: 'status (with dictionary)',
            type: FilterTypes.MULTIPLE,
            withDictionary: true,
          },
          {
            key: 'divider',
            translation_key: 'Divider',
            type: FilterTypes.DIVIDER,
          },
          {
            key: 'progress',
            translation_key: 'numerical (decimal)',
            type: FilterTypes.NUMERICAL,
            defaults: {
              min: 0,
              max: 100,
              defaultOperator: RangeOperators.LessThan,
              defaultMin: 0,
              defaultMax: 100,
              noDataInputOption: true,
            },
          },
          {
            key: 'age',
            translation_key: 'Age (integer)',
            type: FilterTypes.NUMERICAL,
            defaults: {
              min: 0,
              max: 100,
              // Differs from the facet's built-in default, so the stories prove the config is read
              defaultOperator: RangeOperators.GreaterThanOrEqualTo,
              defaultMin: 0,
              defaultMax: 100,
            },
          },
          {
            key: 'visits',
            translation_key: 'Visits (integer)',
            type: FilterTypes.NUMERICAL,
            defaults: {
              min: 0,
              max: 1000,
              defaultOperator: RangeOperators.LessThan,
              defaultMin: 0,
              defaultMax: 1000,
            },
          },
          {
            key: 'isActive',
            translation_key: 'isActive (boolean)',
            type: FilterTypes.BOOLEAN,
          },
          {
            key: 'search_by_symbol',
            translation_key: 'search_by_symbol',
            type: FilterTypes.SEARCH_BY,
          },
          {
            key: 'upload_list_symbol',
            translation_key: 'upload',
            type: FilterTypes.UPLOAD_LIST,
          },
        ],
      },
    },
  },
  germline_cnv_occurrence: {
    app_id: ApplicationId.germline_cnv_occurrence,
    saved_filter_type: SavedFilterType.GERMLINE_CNV_OCCURRENCE,
    aggregations: {
      pathogenicity: {
        items: [
          {
            key: 'firstName',
            translation_key: 'multiple',
            type: FilterTypes.MULTIPLE,
          },
          {
            key: 'lastName',
            translation_key: 'multiple (with dictionary)',
            type: FilterTypes.MULTIPLE,
          },
          {
            key: 'status',
            translation_key: 'status (with dictionary)',
            type: FilterTypes.MULTIPLE,
            withDictionary: true,
          },
          {
            key: 'divider',
            translation_key: 'Divider',
            type: FilterTypes.DIVIDER,
          },
          {
            key: 'progress',
            translation_key: 'numerical (decimal)',
            type: FilterTypes.NUMERICAL,
            defaults: {
              min: 0,
              max: 100,
              defaultOperator: RangeOperators.LessThan,
              defaultMin: 0,
              defaultMax: 100,
            },
          },
          {
            key: 'age',
            translation_key: 'Age (integer)',
            type: FilterTypes.NUMERICAL,
            defaults: {
              min: 0,
              max: 100,
              defaultOperator: RangeOperators.LessThan,
              defaultMin: 0,
              defaultMax: 100,
            },
          },
          {
            key: 'visits',
            translation_key: 'Visits (integer)',
            type: FilterTypes.NUMERICAL,
            defaults: {
              min: 0,
              max: 1000,
              defaultOperator: RangeOperators.LessThan,
              defaultMin: 0,
              defaultMax: 1000,
            },
          },
          {
            key: 'isActive',
            translation_key: 'isActive (boolean)',
            type: FilterTypes.BOOLEAN,
          },
        ],
      },
      frequency: {
        items: [
          {
            key: 'lastName',
            translation_key: 'multiple (with dictionary)',
            type: FilterTypes.MULTIPLE,
          },
          {
            key: 'progress',
            translation_key: 'numerical (decimal)',
            type: FilterTypes.NUMERICAL,
            defaults: {
              min: 0,
              max: 100,
              defaultOperator: RangeOperators.LessThan,
              defaultMin: 0,
              defaultMax: 100,
            },
          },
          {
            key: 'age',
            translation_key: 'Age (integer)',
            type: FilterTypes.NUMERICAL,
            defaults: {
              min: 0,
              max: 100,
              defaultOperator: RangeOperators.LessThan,
              defaultMin: 0,
              defaultMax: 100,
            },
          },
          {
            key: 'isActive',
            translation_key: 'isActive (boolean)',
            type: FilterTypes.BOOLEAN,
          },
        ],
      },
    },
  },
};

const meta = {
  title: 'Features/Query Builder',
  component: QueryBuilder,
  beforeEach: async () => {
    mocked(useCaseIdFromParam).mockReturnValue(1);
    mocked(useSeqIdFromSearchParam).mockReturnValue(1);
    mocked(useTaskIdFromSearchParam).mockReturnValue(1);
  },
  args: {
    fetcher: {
      list: async (params: IListInput) =>
        axios.post(mockListApi, { listBody: params.listBody }).then(response => response.data),
      count: async (params: ICountInput) =>
        axios.post(mockCountApi, { countBody: params.countBody }).then(response => response.data),
    },
  },
  decorators: [
    Story => (
      // A fresh cache per story: the saved query of the previous story would otherwise be served again
      <SWRConfig value={{ provider: () => new Map() }}>
        <MemoryRouter initialEntries={['/case/1?seq_id=1']}>
          <Routes>
            <Route
              path="/case/:caseId"
              element={
                <ConfigProvider config={facetListConfig}>
                  <Story />
                </ConfigProvider>
              }
            />
          </Routes>
        </MemoryRouter>
      </SWRConfig>
    ),
  ],
} satisfies Meta<typeof QueryBuilder>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Loading: Story = {
  parameters: {
    msw: {
      handlers: [
        http.post(mockListApi, httpMockListApiResponse),
        http.post(mockCountApi, httpMockCountApiResponse),
        http.post(occurrenceAggregateApi, httpOccurrenceAggregateApiResponse),
        http.post(occurrenceAggregateStatisticApi, httpOccurrenceAggregateStatisticsApiResponse),
        http.get(userPreferenceApi, async () => {
          await delay(10000);
          return new HttpResponse(null, {
            status: 403,
          });
        }),
      ],
    },
  },
  args: {
    appId: ApplicationId.germline_snv_occurrence,
    children: <></>, // unused
    defaultSidebarOpen: true,
  },
  render: args => (
    <QueryBuilderStory args={args} title="Loading" description="Do a hard refresh to reset the loading state." />
  ),
};

export const Default: Story = {
  parameters: {
    msw: {
      handlers: [
        http.post(mockListApi, httpMockListApiResponse),
        http.post(mockCountApi, httpMockCountApiResponse),
        http.post(occurrenceAggregateApi, httpOccurrenceAggregateApiResponse),
        http.post(occurrenceAggregateStatisticApi, httpOccurrenceAggregateStatisticsApiResponse),
        http.get(userPreferenceApi, () => new HttpResponse(null, { status: 404 })),
      ],
    },
  },
  args: {
    appId: ApplicationId.germline_cnv_occurrence,
    children: <></>, // unused
    defaultSidebarOpen: true,
  },
  render: args => <QueryBuilderStory args={args} title="Default" />,
};

export const Multiselect: Story = {
  tags: ['vitest'],
  parameters: {
    screenshot: { fullWidth: true },
    msw: {
      handlers: [
        recordListRequests,
        http.post(mockCountApi, httpMockCountApiResponse),
        http.post(occurrenceAggregateApi, httpOccurrenceAggregateApiResponse),
        http.post(occurrenceAggregateStatisticApi, httpOccurrenceAggregateStatisticsApiResponse),
        ...persistenceHandlers,
        http.get(userPreferenceApi, ({ params }: any) => {
          const key = params.key;
          if (key === 'data-table-storybook-query-builder') {
            return new HttpResponse(null, { status: 404 });
          }
          return HttpResponse.json({
            key,
            content: {
              ...getDefaultQBContext(),
              activeQueryId: '3593dbdf-44e7-49c9-934a-7b10db87b603',
              sqons: [
                {
                  id: '3593dbdf-44e7-49c9-934a-7b10db87b603',
                  content: [
                    {
                      content: {
                        field: 'firstName',
                        value: ['henry', 'jack', 'irene', 'liam', 'olivia', 'tanner'],
                      },
                      op: 'in',
                    },
                    {
                      content: {
                        field: 'lastName',
                        value: ['tremblay', 'anderson', 'young'],
                      },
                      op: 'in',
                    },
                    {
                      content: {
                        field: 'status',
                        value: ['single'],
                      },
                      op: 'in',
                    },
                  ],
                  op: 'and',
                },
              ],
            },
          });
        }),
      ],
    },
  },
  args: {
    appId: ApplicationId.germline_snv_occurrence,
    children: <></>, // unused
    defaultSidebarOpen: true,
  },
  render: args => <QueryBuilderStory args={args} title="Multiselect" />,
  play: async () => {
    const checkbox = (value: string) => element(`[data-cy="facet-checkbox-status-${value}"]`);
    const checkedValues = () =>
      Array.from(document.querySelectorAll('[data-cy^="facet-checkbox-status-"][data-state="checked"]')).map(item =>
        item.getAttribute('data-cy')!.replace('facet-checkbox-status-', ''),
      );

    listBodies.length = 0;

    await openFacet('status');
    await checkbox('single');
    await expect(checkedValues()).toEqual(['single']);
    await expect(pillOf('status')).toHaveTextContent('single');

    await userEvent.click(await checkbox('married'));
    await waitFor(() => expect(checkedValues()).toEqual(['single', 'married']));
    await expect(pillOf('status')).not.toHaveTextContent('married');
    await userEvent.click(await element('[data-cy="facet-apply-button-status"]'));
    await waitFor(() => expect(pillOf('status')).toHaveTextContent('single,married'));
    await waitFor(() =>
      expect(requestedCriterion('status')).toEqual({
        op: 'in',
        content: { field: 'status', value: ['single', 'married'] },
      }),
    );

    await userEvent.click(await facetClearButton('status'));
    await waitFor(() => expect(checkedValues()).toEqual([]));
    await expect(pillOf('status')).toHaveTextContent('single,married');

    await removeAllPills();
  },
};

export const Boolean: Story = {
  tags: ['vitest'],
  parameters: {
    screenshot: { fullWidth: true },
    msw: {
      handlers: [
        recordListRequests,
        http.post(mockCountApi, httpMockCountApiResponse),
        http.post(occurrenceAggregateApi, httpOccurrenceAggregateApiResponse),
        http.post(occurrenceAggregateStatisticApi, httpOccurrenceAggregateStatisticsApiResponse),
        ...persistenceHandlers,
        http.get(userPreferenceApi, ({ params }: any) => {
          const key = params.key;
          if (key === 'data-table-storybook-query-builder') {
            return new HttpResponse(null, { status: 404 });
          }
          return HttpResponse.json({
            key,
            content: {
              ...getDefaultQBContext(),
              activeQueryId: '3593dbdf-44e7-49c9-934a-7b10db87b603',
              sqons: [
                {
                  id: '3593dbdf-44e7-49c9-934a-7b10db87b603',
                  content: [
                    {
                      content: {
                        field: 'isActive',
                        value: ['true'],
                      },
                      op: 'in',
                    },
                  ],
                  op: 'and',
                },
              ],
            },
          });
        }),
      ],
    },
  },
  args: {
    appId: ApplicationId.germline_snv_occurrence,
    children: <></>, // unused
    defaultSidebarOpen: true,
  },
  render: args => <QueryBuilderStory args={args} title="Boolean" />,
  play: async () => {
    const radio = (value: string) => element(`[data-cy="facet-radio-isActive-${value}"]`);
    // The pill shows the field key in lower case
    const pill = () => pillOf('isactive');
    listBodies.length = 0;

    await openFacet('isActive');
    await expect(await radio('true')).toBeChecked();
    await expect(pill()).toHaveTextContent('true');

    await userEvent.click(await radio('false'));
    await waitFor(() => expect(pill()).toHaveTextContent('false'));
    await expect(pills()).toHaveLength(1);
    await waitFor(() =>
      expect(requestedCriterion('isActive')).toEqual({ op: 'in', content: { field: 'isActive', value: ['false'] } }),
    );

    await userEvent.click(await facetClearButton('isActive'));
    await waitFor(() => expect(pills()).toHaveLength(0));
    await expect(await radio('false')).not.toBeChecked();
    await expect(await radio('true')).not.toBeChecked();
  },
};

export const Numerical: Story = {
  tags: ['vitest'],
  parameters: {
    screenshot: { fullWidth: true },
    msw: {
      handlers: [
        recordListRequests,
        http.post(mockCountApi, httpMockCountApiResponse),
        http.post(occurrenceAggregateApi, httpOccurrenceAggregateApiResponse),
        http.post(occurrenceAggregateStatisticApi, httpOccurrenceAggregateStatisticsApiResponse),
        ...persistenceHandlers,
        http.get(userPreferenceApi, ({ params }: any) => {
          const key = params.key;
          if (key === 'data-table-storybook-query-builder') {
            return new HttpResponse(null, { status: 404 });
          }
          return HttpResponse.json({
            key,
            content: {
              ...getDefaultQBContext(),
              activeQueryId: '3593dbdf-44e7-49c9-934a-7b10db87b603',
              sqons: [
                {
                  id: '3593dbdf-44e7-49c9-934a-7b10db87b603',
                  content: [
                    {
                      content: {
                        field: 'progress',
                        value: ['50'],
                      },
                      op: '<',
                    },
                    {
                      content: {
                        field: 'visits',
                        value: ['1', '100'],
                      },
                      op: 'between',
                    },
                  ],
                  op: 'and',
                },
              ],
            },
          });
        }),
      ],
    },
  },
  args: {
    appId: ApplicationId.germline_snv_occurrence,
    children: <></>, // unused
    defaultSidebarOpen: true,
  },
  render: args => <QueryBuilderStory args={args} title="Numerical" />,
  play: async () => {
    await expectNumerical({
      defaultOperator: 'Greater than or equal to',
      lessThan: 'Less than',
      greaterThan: 'Greater than',
      apply: 'Apply',
      clear: 'Clear',
    });
  },
};

// The story indexer reads tags statically, so a spread story declares its own
export const NumericalFrench: Story = {
  ...Numerical,
  tags: ['vitest'],
  globals: { locale: 'fr' },
  play: async () => {
    await expectNumerical({
      defaultOperator: 'Plus grand ou égal à',
      lessThan: 'Plus petit que',
      greaterThan: 'Plus grand que',
      apply: 'Appliquer',
      clear: 'Effacer',
    });
  },
};

export const MultiQueries: Story = {
  parameters: {
    msw: {
      handlers: [
        http.post(mockListApi, httpMockListApiResponse),
        http.post(mockCountApi, httpMockCountApiResponse),
        http.post(occurrenceAggregateApi, httpOccurrenceAggregateApiResponse),
        http.post(occurrenceAggregateStatisticApi, httpOccurrenceAggregateStatisticsApiResponse),
        ...persistenceHandlers,
        http.get(userPreferenceApi, ({ params }: any) => {
          const key = params.key;
          if (key === 'data-table-storybook-query-builder') {
            return new HttpResponse(null, { status: 404 });
          }
          return HttpResponse.json({
            key,
            content: {
              ...getDefaultQBContext(),
              activeQueryId: '3593dbdf-44e7-49c9-934a-7b10db87b605',
              sqons: [
                {
                  id: '3593dbdf-44e7-49c9-934a-7b10db87b603',
                  content: [
                    {
                      content: {
                        field: 'firstName',
                        value: ['jack', 'karen'],
                      },
                      op: 'in',
                    },
                    {
                      content: {
                        field: 'lastName',
                        value: ['tremblay'],
                      },
                      op: 'in',
                    },
                  ],
                  op: 'or',
                },
                {
                  id: '3593dbdf-44e7-49c9-934a-7b10db87b605',
                  content: [
                    {
                      content: {
                        field: 'firstName',
                        value: ['jack', 'karen'],
                      },
                      op: 'in',
                    },
                    {
                      content: {
                        field: 'lastName',
                        value: ['tremblay'],
                      },
                      op: 'in',
                    },
                  ],
                  op: 'and',
                },
                {
                  id: '3593dbdf-44e7-49c9-934a-7b10db87b601',
                  content: [
                    {
                      content: {
                        field: 'firstName',
                        value: ['liam', 'karen'],
                      },
                      op: 'in',
                    },
                    {
                      content: {
                        field: 'progress',
                        value: ['50'],
                      },
                      op: '<',
                    },
                    {
                      content: {
                        field: 'visits',
                        value: ['1', '100'],
                      },
                      op: 'between',
                    },
                  ],
                  op: 'or',
                },
                {
                  id: '3593dbdf-44e7-49c9-934a-7b10db87b600',
                  content: [
                    {
                      content: {
                        field: 'firstName',
                        value: ['henry', 'karen'],
                      },
                      op: 'in',
                    },
                    {
                      content: {
                        field: 'progress',
                        value: ['10'],
                      },
                      op: '>',
                    },
                    {
                      content: {
                        field: 'visits',
                        value: ['95'],
                      },
                      op: '<',
                    },
                    {
                      content: {
                        field: 'isActive',
                        value: ['true'],
                      },
                      op: 'in',
                    },
                  ],
                  op: 'and',
                },
              ],
            },
          });
        }),
      ],
    },
  },
  args: {
    appId: ApplicationId.germline_snv_occurrence,
    children: <></>, // unused
    defaultSidebarOpen: true,
  },
  render: args => <QueryBuilderStory args={args} title="Multi queries" />,
};

export const CombinedQueries: Story = {
  parameters: {
    msw: {
      handlers: [
        http.post(mockListApi, httpMockListApiResponse),
        http.post(mockCountApi, httpMockCountApiResponse),
        http.post(occurrenceAggregateApi, httpOccurrenceAggregateApiResponse),
        http.post(occurrenceAggregateStatisticApi, httpOccurrenceAggregateStatisticsApiResponse),
        ...persistenceHandlers,
        http.get(userPreferenceApi, ({ params }: any) => {
          const key = params.key;
          if (key === 'data-table-storybook-query-builder') {
            return new HttpResponse(null, { status: 404 });
          }
          return HttpResponse.json({
            key,
            content: {
              ...getDefaultQBContext(),
              activeQueryId: '3593dbdf-44e7-49c9-934a-7b10db87b601',
              sqons: [
                {
                  id: '3593dbdf-44e7-49c9-934a-7b10db87b601',
                  content: [
                    {
                      content: {
                        field: 'firstName',
                        value: ['jack', 'karen'],
                      },
                      op: 'in',
                    },
                    {
                      content: {
                        field: 'lastName',
                        value: ['tremblay'],
                      },
                      op: 'in',
                    },
                  ],
                  op: 'or',
                },
                {
                  id: '3593dbdf-44e7-49c9-934a-7b10db87b602',
                  content: [
                    {
                      content: {
                        field: 'firstName',
                        value: ['jack', 'karen'],
                      },
                      op: 'in',
                    },
                    {
                      content: {
                        field: 'lastName',
                        value: ['tremblay'],
                      },
                      op: 'in',
                    },
                    {
                      content: {
                        field: 'progress',
                        value: ['50'],
                      },
                      op: '<',
                    },
                    {
                      content: {
                        field: 'visits',
                        value: ['1', '100'],
                      },
                      op: 'between',
                    },
                  ],
                  op: 'and',
                },
                {
                  id: '3593dbdf-44e7-49c9-934a-7b10db87b603',
                  content: [
                    {
                      content: {
                        field: 'firstName',
                        value: ['jack'],
                      },
                      op: 'in',
                    },
                  ],
                  op: 'or',
                },
                {
                  id: '3593dbdf-44e7-49c9-934a-7b10db87b604',
                  content: [
                    {
                      content: {
                        field: 'lastName',
                        value: ['miller'],
                      },
                      op: 'in',
                    },
                  ],
                  op: 'or',
                },
              ],
            },
          });
        }),
      ],
    },
  },
  args: {
    appId: ApplicationId.germline_snv_occurrence,
    children: <></>, // unused
    defaultSidebarOpen: true,
  },
  render: args => <QueryBuilderStory args={args} title="Combined queries" />,
};

export const SearchFacet: Story = {
  parameters: {
    msw: {
      handlers: [
        http.post(mockListApi, httpMockListApiResponse),
        http.post(mockCountApi, httpMockCountApiResponse),
        http.post(occurrenceAggregateApi, httpOccurrenceAggregateApiResponse),
        http.post(occurrenceAggregateStatisticApi, httpOccurrenceAggregateStatisticsApiResponse),
        // Mock for gene autoComplete API
        http.get('*/genes/autocomplete', ({ request }) => {
          const url = new URL(request.url);
          const prefix = url.searchParams.get('prefix') || '';

          const genes = [
            { name: 'BRCA1', id: 'ENSG00000012048' },
            { name: 'BRCA2', id: 'ENSG00000139618' },
            { name: 'TP53', id: 'ENSG00000141510' },
          ];

          return HttpResponse.json(
            genes
              .filter(gene => gene.name.toLowerCase().includes(prefix.toLowerCase()))
              .map(gene => {
                const nameRegex = new RegExp(`(${prefix})`, 'gi');
                const highlightedName = gene.name.replace(nameRegex, '<strong>$1</strong>');

                return {
                  source: { name: gene.name, id: gene.id },
                  highlight: { name: highlightedName, id: gene.id },
                };
              }),
          );
        }),
        ...persistenceHandlers,
        http.get(userPreferenceApi, ({ params }: any) => {
          const key = params.key;
          if (key === 'data-table-storybook-query-builder') {
            return new HttpResponse(null, { status: 404 });
          }
          return HttpResponse.json({
            key,
            content: {
              ...getDefaultQBContext(),
              activeQueryId: '3593dbdf-44e7-49c9-934a-7b10db87b603',
              sqons: [
                {
                  id: '3593dbdf-44e7-49c9-934a-7b10db87b603',
                  content: [
                    {
                      content: {
                        field: 'gene_symbol',
                        value: ['BRCA1', 'TP53'],
                      },
                      op: 'in',
                    },
                  ],
                  op: 'and',
                },
              ],
            },
          });
        }),
      ],
    },
  },
  args: {
    appId: ApplicationId.germline_snv_occurrence,
    children: <></>, // unused
    defaultSidebarOpen: true,
  },
  render: args => (
    <QueryBuilderStory args={args} title="Search facet" description="Test genes available: BRCA1, BRCA2, TP53." />
  ),
};

export const UploadIdFacet: Story = {
  parameters: {
    msw: {
      handlers: [
        http.post(mockListApi, httpMockListApiResponse),
        http.post(mockCountApi, httpMockCountApiResponse),
        http.post(occurrenceAggregateApi, httpOccurrenceAggregateApiResponse),
        http.post(occurrenceAggregateStatisticApi, httpOccurrenceAggregateStatisticsApiResponse),
        // Mock for gene autoComplete API
        http.get('*/genes/autocomplete', ({ request }) => {
          const url = new URL(request.url);
          const prefix = url.searchParams.get('prefix') || '';

          const genes = [
            { name: 'BRCA1', id: 'ENSG00000012048' },
            { name: 'BRCA2', id: 'ENSG00000139618' },
            { name: 'TP53', id: 'ENSG00000141510' },
          ];

          return HttpResponse.json(
            genes
              .filter(gene => gene.name.toLowerCase().includes(prefix.toLowerCase()))
              .map(gene => {
                const nameRegex = new RegExp(`(${prefix})`, 'gi');
                const highlightedName = gene.name.replace(nameRegex, '<strong>$1</strong>');

                return {
                  source: { name: gene.name, id: gene.id },
                  highlight: { name: highlightedName, id: gene.id },
                };
              }),
          );
        }),
        // Mock for gene search API (used by upload modal)
        http.post('*/genes/search', async ({ request }) => {
          try {
            const body = (await request.json()) as any;
            const inputs = body.inputs || [];

            const geneDatabase = [
              { symbol: 'BRCA1', ensembl_gene_id: 'ENSG00000012048' },
              { symbol: 'BRCA2', ensembl_gene_id: 'ENSG00000139618' },
              { symbol: 'TP53', ensembl_gene_id: 'ENSG00000141510' },
              { symbol: 'EGFR', ensembl_gene_id: 'ENSG00000146648' },
              { symbol: 'PTEN', ensembl_gene_id: 'ENSG00000171862' },
              { symbol: 'MYC', ensembl_gene_id: 'ENSG00000136997' },
              { symbol: 'KRAS', ensembl_gene_id: 'ENSG00000133703' },
            ];

            const results = geneDatabase.filter(gene =>
              inputs.some(
                (input: string) =>
                  gene.symbol.toLowerCase() === input.toLowerCase() ||
                  gene.ensembl_gene_id.toLowerCase() === input.toLowerCase(),
              ),
            );

            // Simulate API delay
            await new Promise(resolve => setTimeout(resolve, 300));

            return HttpResponse.json(results);
          } catch (error) {
            console.error('🧬 Gene search error:', error);
            return HttpResponse.json([], { status: 500 });
          }
        }),
        http.get(userPreferenceApi, () => new HttpResponse(null, { status: 404 })),
      ],
    },
  },
  args: {
    appId: ApplicationId.germline_snv_occurrence,
    children: <></>, // unused
    defaultSidebarOpen: true,
  },
  render: args => (
    <QueryBuilderStory
      args={args}
      title="Upload ID facet"
      description="Test genes available: BRCA1, BRCA2, TP53, EGFR, PTEN, MYC, KRAS. Try uploading a text file with gene names/IDs or paste them in the textarea."
    />
  ),
};

export const SavedFilters: Story = {
  parameters: {
    msw: {
      handlers: [
        http.post(mockListApi, httpMockListApiResponse),
        http.post(mockCountApi, httpMockCountApiResponse),
        http.post(occurrenceAggregateApi, httpOccurrenceAggregateApiResponse),
        http.post(occurrenceAggregateStatisticApi, httpOccurrenceAggregateStatisticsApiResponse),
        // Mock saved filters API
        http.get('*/users/saved_filters', ({ request }) => {
          const url = new URL(request.url);
          const type = url.searchParams.get('type');

          // Mock saved filters data
          const mockSavedFilters = [
            {
              id: 'filter-1',
              name: 'Active Patients Filter',
              type: type,
              favorite: false,
              user_id: 'user-123',
              created_on: '2024-01-15T10:00:00Z',
              updated_on: '2024-01-15T10:00:00Z',
              queries: [
                {
                  id: 'query-1',
                  content: [
                    {
                      content: {
                        field: 'isActive',
                        value: ['true'],
                      },
                      op: 'in',
                    },
                  ],
                  op: 'and',
                },
              ],
            },
            {
              id: 'filter-2',
              name: 'High Progress Filter',
              type: type,
              favorite: false,
              user_id: 'user-123',
              created_on: '2024-01-10T14:30:00Z',
              updated_on: '2024-01-12T16:45:00Z',
              queries: [
                {
                  id: 'query-2',
                  content: [
                    {
                      content: {
                        field: 'progress',
                        value: ['75'],
                      },
                      op: '>',
                    },
                  ],
                  op: 'and',
                },
              ],
            },
            {
              id: 'filter-3',
              name: 'Complex Multi-Query Filter',
              type: type,
              favorite: false,
              user_id: 'user-123',
              created_on: '2024-01-05T09:15:00Z',
              updated_on: '2024-01-08T11:20:00Z',
              queries: [
                {
                  id: 'query-3a',
                  content: [
                    {
                      content: {
                        field: 'firstName',
                        value: ['henry', 'liam'],
                      },
                      op: 'in',
                    },
                  ],
                  op: 'or',
                },
                {
                  id: 'query-3b',
                  content: [
                    {
                      content: {
                        field: 'visits',
                        value: ['50', '200'],
                      },
                      op: 'between',
                    },
                    {
                      content: {
                        field: 'status',
                        value: ['single'],
                      },
                      op: 'in',
                    },
                  ],
                  op: 'and',
                },
              ],
            },
            {
              id: 'filter-4',
              name: 'Test Filter for Deletion',
              type: type,
              favorite: false,
              user_id: 'user-123',
              created_on: '2024-01-01T12:00:00Z',
              updated_on: '2024-01-01T12:00:00Z',
              queries: [
                {
                  id: 'query-4',
                  content: [
                    {
                      content: {
                        field: 'lastName',
                        value: ['smith'],
                      },
                      op: 'in',
                    },
                  ],
                  op: 'and',
                },
              ],
            },
            {
              id: 'filter-5',
              name: 'Simple Filter',
              type: type,
              favorite: false,
              user_id: 'user-123',
              created_on: '2024-01-01T12:00:00Z',
              updated_on: '2024-01-01T12:00:00Z',
              queries: [
                {
                  id: 'query-5',
                  content: [
                    {
                      content: {
                        field: 'firstName',
                        value: ['alice'],
                      },
                      op: 'in',
                    },
                  ],
                  op: 'and',
                },
              ],
            },
            {
              id: 'filter-6',
              name: 'Duplicate Test COPY',
              type: type,
              favorite: false,
              user_id: 'user-123',
              created_on: '2024-01-02T12:00:00Z',
              updated_on: '2024-01-02T12:00:00Z',
              queries: [
                {
                  id: 'query-6',
                  content: [
                    {
                      content: {
                        field: 'firstName',
                        value: ['bob'],
                      },
                      op: 'in',
                    },
                  ],
                  op: 'and',
                },
              ],
            },
            {
              id: 'filter-7',
              name: 'Duplicate Test',
              type: type,
              favorite: true,
              user_id: 'user-123',
              created_on: '2024-01-03T12:00:00Z',
              updated_on: '2024-01-03T12:00:00Z',
              queries: [
                {
                  id: 'query-7',
                  content: [
                    {
                      content: {
                        field: 'firstName',
                        value: ['charlie'],
                      },
                      op: 'in',
                    },
                  ],
                  op: 'and',
                },
              ],
            },
            {
              id: 'filter-8',
              name: 'Duplicate Test COPY 1',
              type: type,
              favorite: false,
              user_id: 'user-123',
              created_on: '2024-01-04T12:00:00Z',
              updated_on: '2024-01-04T12:00:00Z',
              queries: [
                {
                  id: 'query-8',
                  content: [
                    {
                      content: {
                        field: 'firstName',
                        value: ['david'],
                      },
                      op: 'in',
                    },
                  ],
                  op: 'and',
                },
              ],
            },
          ];

          return HttpResponse.json(mockSavedFilters);
        }),
        // Mock saved filter creation
        http.post('*/users/saved_filters', async ({ request }) => {
          const body = (await request.json()) as any;
          const newFilter = {
            id: `filter-${Date.now()}`,
            name: body.name,
            type: body.type,
            favorite: false,
            user_id: 'user-123',
            created_on: new Date().toISOString(),
            updated_on: new Date().toISOString(),
            queries: body.queries,
          };
          return HttpResponse.json(newFilter);
        }),
        // Mock saved filter update
        http.put('*/users/saved_filters/:id', async ({ request, params }) => {
          const body = (await request.json()) as any;
          const updatedFilter = {
            id: params.id,
            name: body.name,
            type: body.type,
            favorite: body.favorite ?? false,
            user_id: 'user-123',
            created_on: '2024-01-15T10:00:00Z',
            updated_on: new Date().toISOString(),
            queries: body.queries,
          };
          return HttpResponse.json(updatedFilter);
        }),
        // Mock saved filter deletion
        http.delete(
          '*/users/saved_filters/:id',
          async () =>
            // Simulate successful deletion
            new HttpResponse(null, { status: 204 }),
        ),
        // Mock user preferences for query builder state (with unsaved changes)
        http.post(userPreferenceApi, () => HttpResponse.json({})),
        http.get(userPreferenceApi, ({ params }: any) => {
          const key = params.key;
          if (key === 'data-table-storybook-query-builder') {
            return new HttpResponse(null, { status: 404 });
          }
          return HttpResponse.json({
            key,
            content: {
              ...getDefaultQBContext(),
              activeQueryId: '3593dbdf-44e7-49c9-934a-7b10db87b603',
              sqons: [
                {
                  id: '3593dbdf-44e7-49c9-934a-7b10db87b603',
                  content: [
                    {
                      content: {
                        field: 'isActive',
                        value: ['true'],
                      },
                      op: 'in',
                    },
                    // This additional filter creates "unsaved changes" compared to the saved filter
                    {
                      content: {
                        field: 'firstName',
                        value: ['jack', 'karen'],
                      },
                      op: 'in',
                    },
                  ],
                  op: 'and',
                },
              ],
            },
          });
        }),
      ],
    },
  },
  args: {
    appId: ApplicationId.germline_snv_occurrence,
    children: <></>, // unused
    defaultSidebarOpen: true,
  },
  render: args => <QueryBuilderStory args={args} title="Saved filters" />,
};

const favoritesPrefHandler = (favorites: string[] | null) =>
  http.get(userPreferenceApi, ({ params }) => {
    const key = params.key as string;
    if (key.startsWith('favorites-')) {
      if (favorites === null) return new HttpResponse(null, { status: 404 });
      return HttpResponse.json({ key, content: { favorites } });
    }
    return new HttpResponse(null, { status: 404 });
  });

export const FavoritesEmpty: Story = {
  parameters: {
    msw: {
      handlers: [
        http.post(mockListApi, httpMockListApiResponse),
        http.post(mockCountApi, httpMockCountApiResponse),
        http.post(occurrenceAggregateApi, httpOccurrenceAggregateApiResponse),
        http.post(occurrenceAggregateStatisticApi, httpOccurrenceAggregateStatisticsApiResponse),
        favoritesPrefHandler(null),
      ],
    },
  },
  args: {
    appId: ApplicationId.germline_snv_occurrence,
    children: <></>,
    defaultSidebarOpen: true,
  },
  render: args => (
    <QueryBuilderStory
      args={args}
      title="Favorites — empty"
      description="No favorites yet. Open the Favorites rail item to see the empty illustration + copy."
    />
  ),
};

export const FavoritesPopulated: Story = {
  parameters: {
    msw: {
      handlers: [
        http.post(mockListApi, httpMockListApiResponse),
        http.post(mockCountApi, httpMockCountApiResponse),
        http.post(occurrenceAggregateApi, httpOccurrenceAggregateApiResponse),
        http.post(occurrenceAggregateStatisticApi, httpOccurrenceAggregateStatisticsApiResponse),
        favoritesPrefHandler(['firstName', 'status']),
        http.post(userPreferenceApi, () => HttpResponse.json({})),
      ],
    },
  },
  args: {
    appId: ApplicationId.germline_snv_occurrence,
    children: <></>,
    defaultSidebarOpen: true,
  },
  render: args => (
    <QueryBuilderStory
      args={args}
      title="Favorites — populated"
      description="Two preloaded favorites. Page auto-lands on the Favorites panel. Click a filled star to trigger the 0.5s undo window, then the slide-out animation."
    />
  ),
};

export const FavoritesLoading: Story = {
  parameters: {
    msw: {
      handlers: [
        http.post(mockListApi, httpMockListApiResponse),
        http.post(mockCountApi, httpMockCountApiResponse),
        http.post(occurrenceAggregateApi, httpOccurrenceAggregateApiResponse),
        http.post(occurrenceAggregateStatisticApi, httpOccurrenceAggregateStatisticsApiResponse),
        http.get(userPreferenceApi, async ({ params }) => {
          const key = params.key as string;
          if (key.startsWith('favorites-')) {
            await delay(10000);
            return new HttpResponse(null, { status: 404 });
          }
          return new HttpResponse(null, { status: 404 });
        }),
      ],
    },
  },
  args: {
    appId: ApplicationId.germline_snv_occurrence,
    children: <></>,
    defaultSidebarOpen: true,
  },
  render: args => (
    <QueryBuilderStory
      args={args}
      title="Favorites — loading"
      description="Favorites fetch hangs. The query-builder skeleton stays until the fetch resolves; refresh the story to reset."
    />
  ),
};

export const FavoritesLoadError: Story = {
  parameters: {
    msw: {
      handlers: [
        http.post(mockListApi, httpMockListApiResponse),
        http.post(mockCountApi, httpMockCountApiResponse),
        http.post(occurrenceAggregateApi, httpOccurrenceAggregateApiResponse),
        http.post(occurrenceAggregateStatisticApi, httpOccurrenceAggregateStatisticsApiResponse),
        http.get(userPreferenceApi, ({ params }) => {
          const key = params.key as string;
          if (key.startsWith('favorites-')) return new HttpResponse(null, { status: 500 });
          return new HttpResponse(null, { status: 404 });
        }),
      ],
    },
  },
  args: {
    appId: ApplicationId.germline_snv_occurrence,
    children: <></>,
    defaultSidebarOpen: true,
  },
  render: args => (
    <QueryBuilderStory
      args={args}
      title="Favorites — load error"
      description="GET on favorites keys returns 500. Open the Favorites rail: error state + Retry button."
    />
  ),
};

export const FavoritesSaveError: Story = {
  parameters: {
    msw: {
      handlers: [
        http.post(mockListApi, httpMockListApiResponse),
        http.post(mockCountApi, httpMockCountApiResponse),
        http.post(occurrenceAggregateApi, httpOccurrenceAggregateApiResponse),
        http.post(occurrenceAggregateStatisticApi, httpOccurrenceAggregateStatisticsApiResponse),
        favoritesPrefHandler([]),
        http.post(userPreferenceApi, ({ params }) => {
          const key = params.key as string;
          if (key.startsWith('favorites-')) return new HttpResponse(null, { status: 500 });
          return HttpResponse.json({});
        }),
      ],
    },
  },
  args: {
    appId: ApplicationId.germline_snv_occurrence,
    children: <></>,
    defaultSidebarOpen: true,
  },
  render: args => (
    <QueryBuilderStory
      args={args}
      title="Favorites — save error"
      description="POST on favorites keys returns 500. Click any star on a facet: optimistic update, then revert + error toast."
    />
  ),
};
