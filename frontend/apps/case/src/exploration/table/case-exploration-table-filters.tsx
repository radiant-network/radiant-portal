/* eslint-disable complexity */
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { useRouteLoaderData, useSearchParams } from 'react-router';
import useSWR from 'swr';

import type { CaseFilters, SearchCriterion } from '@/api/api';
import type { IFilterButton, PopoverSize } from '@/components/base/buttons/filter-button';
import DataTableFilters, {
  getSortedCriterias,
  getVisibleFiltersByCriterias,
  sortOptions,
} from '@/components/base/data-table/filters/data-table-filters';
import getItemPriority, { PRIORITY_ORDER } from '@/components/base/data-table/filters/options/option-priority';
import getValueSetOptions from '@/components/base/data-table/filters/options/option-value-set';
import { useI18n } from '@/components/hooks/i18n';
import usePersistedAddedFilters from '@/components/hooks/use-persisted-added-filters';
import { useTenant } from '@/components/hooks/use-tenant';
import usePersistedFilters, { type StringArrayRecord } from '@/components/hooks/usePersistedFilters';
import { caseApi } from '@/utils/api';

import { PROTECTED_LAYOUT_ROUTE_ID } from '../../components/case-assignment';

import CaseAssigneeFilter from './filters/case-assignee-filter';

type FiltersGroupFormProps = {
  loading?: boolean;
  setSearchCriteria: (searchCriteria: SearchCriterion[]) => void;
  extraFilters?: ReactNode;
  onClear?: () => void;
};

const CRITERIAS = {
  assignee_id: { key: 'assignee_id', weight: 0, visible: true },
  priority_code: { key: 'priority_code', weight: 1, visible: true },
  status_code: { key: 'status_code', weight: 2, visible: true },
  case_type: { key: 'case_type', weight: 3, visible: true },
  diagnosis_lab_code: { key: 'diagnosis_lab_code', weight: 4, visible: true },
  analysis_catalog_code: { key: 'analysis_catalog_code', weight: 5, visible: true },
  project_code: { key: 'project_code', visible: false },
  ordering_organization_code: { key: 'ordering_organization_code', visible: false },
  panel_code: { key: 'panel_code', visible: false },
  life_status_code: { key: 'proband_life_status_code', visible: false },
  case_category_code: { key: 'case_category_code', visible: false },
};

export const FILTER_DEFAULTS = {
  assignee_id: [],
  priority_code: [],
  status_code: [],
  case_type: [],
  project_code: [],
  analysis_catalog_code: [],
  diagnosis_lab_code: [],
  ordering_organization_code: [],
  panel_code: [],
  life_status_code: [],
  case_category_code: [],
};

const PRIORITY_PARAM = 'priority';

export const ADDED_FILTERS_STORAGE_KEY = 'case-exploration-added-filters';

const CASE_TYPE_ORDER = ['germline_family', 'germline', 'somatic'];

const OPTION_TRANSLATION_PREFIXES = {
  life_status_code: 'common.life_status',
  case_category_code: 'common.case_category',
};

async function fetchFilters(tenant: string) {
  const response = await caseApi.casesFilters(tenant);
  return response.data;
}

function FiltersGroupForm({ loading = true, setSearchCriteria, extraFilters, onClear }: FiltersGroupFormProps) {
  const { t } = useI18n();
  const { tenant } = useTenant();
  const [searchParams, setSearchParams] = useSearchParams();
  const sessionUser = useRouteLoaderData<{ sub: string }>(PROTECTED_LAYOUT_ROUTE_ID);
  const [changedFilterButtons, setChangedFilterButtons] = usePersistedAddedFilters(
    ADDED_FILTERS_STORAGE_KEY,
    CRITERIAS,
  );
  const [openFilters, setOpenFilters] = useState<Record<string, boolean>>({});
  const [filters, setFilters] = usePersistedFilters<StringArrayRecord>('case-exploration-filters', {
    ...FILTER_DEFAULTS,
  });

  useEffect(() => {
    const priority = searchParams.get(PRIORITY_PARAM);
    if (priority === null) return;
    if (PRIORITY_ORDER.includes(priority)) setFilters({ ...FILTER_DEFAULTS, priority_code: [priority] });
    setSearchParams(
      params => {
        params.delete(PRIORITY_PARAM);
        return params;
      },
      { replace: true },
    );
  }, [searchParams, setSearchParams, setFilters]);

  const { data: apiFilters } = useSWR<CaseFilters>('case-filters', () => fetchFilters(tenant), {
    revalidateOnFocus: false,
    revalidateOnMount: true,
    revalidateIfStale: false,
    revalidateOnReconnect: false,
  });

  // Memoize filter buttons to prevent unnecessary re-renders
  const filterButtons = useMemo(() => {
    if (!apiFilters) return [];

    // Order by weight defined in CRITERIAS
    const sortedKeys = getSortedCriterias(CRITERIAS).filter(key => key in apiFilters);

    return sortedKeys.map((key): IFilterButton => {
      const baseOption: IFilterButton = {
        key,
        label: t(`case_exploration.case.filters.${key}`),
        isVisible: getVisibleFiltersByCriterias(CRITERIAS).includes(key),
        isOpen: openFilters[key] || false,
        selectedItems: filters[key] || [],
        options: [],
      };

      switch (key) {
        case 'assignee_id':
          return {
            ...baseOption,
            render: ({ selected, onSelect }) => (
              <CaseAssigneeFilter
                assignees={apiFilters.assignee_id || []}
                selected={selected}
                currentUserId={sessionUser?.sub}
                onSelect={onSelect}
              />
            ),
          };
        case 'priority_code':
          return {
            ...baseOption,
            options: getItemPriority(apiFilters[key] || []),
          };
        case 'status_code':
          return {
            ...baseOption,
            options: sortOptions(getValueSetOptions(apiFilters[key] || [], t, 'case_exploration.status')),
          };
        case 'case_type':
          return {
            ...baseOption,
            options: CASE_TYPE_ORDER.filter(caseType =>
              (apiFilters[key] || []).some(option => option.key === caseType),
            ).map(caseType => ({
              key: caseType,
              label: t(`case_exploration.analysis_type_code.${caseType}`),
            })),
          };
        case 'diagnosis_lab_code':
        case 'analysis_catalog_code':
          return {
            ...baseOption,
            popoverSize: 'lg' as PopoverSize,
            options: sortOptions(apiFilters[key] || []),
            showKey: true,
            withTooltip: true,
          };
        case 'project_code':
        case 'ordering_organization_code':
        case 'panel_code':
          return {
            ...baseOption,
            popoverSize: 'lg' as PopoverSize,
            isVisible: (filters[key] && filters[key].length > 0) || changedFilterButtons.includes(key) || false,
            options: sortOptions(apiFilters[key] || []),
            showKey: true,
            withTooltip: true,
          };
        case 'life_status_code':
        case 'case_category_code':
          return {
            ...baseOption,
            isVisible: (filters[key] && filters[key].length > 0) || changedFilterButtons.includes(key) || false,
            options: sortOptions(getValueSetOptions(apiFilters[key] || [], t, OPTION_TRANSLATION_PREFIXES[key])),
          };
        default:
          return baseOption;
      }
    });
  }, [apiFilters, filters, changedFilterButtons, openFilters, t, sessionUser?.sub]);

  return (
    <DataTableFilters
      filterSearch={{
        placeholder: t('case_exploration.filters_group.search_placeholder'),
        minSearchLength: 1,
        api: (prefix: string) => caseApi.autocompleteCases(tenant, prefix, '10'),
      }}
      filterButtons={filterButtons}
      changedFilterButtons={changedFilterButtons}
      setChangedFilterButtons={setChangedFilterButtons}
      filters={filters}
      setFilters={setFilters}
      openFilters={openFilters}
      setOpenFilters={setOpenFilters}
      loading={loading}
      setSearchCriteria={setSearchCriteria}
      criterias={CRITERIAS}
      defaultFilters={FILTER_DEFAULTS}
      extraFilters={extraFilters}
      onClear={onClear}
    />
  );
}

export default FiltersGroupForm;
