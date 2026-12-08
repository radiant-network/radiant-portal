/* eslint-disable complexity */
import { useMemo, useState } from 'react';
import useSWR from 'swr';

import type { FiltersValue, PatientFilters, SearchCriterion } from '@/api/api';
import type { IFilterButton, PopoverSize } from '@/components/base/buttons/filter-button';
import DataTableFilters, {
  getSortedCriterias,
  getVisibleFiltersByCriterias,
  sortOptions,
} from '@/components/base/data-table/filters/data-table-filters';
import { useI18n } from '@/components/hooks/i18n';
import usePersistedAddedFilters from '@/components/hooks/use-persisted-added-filters';
import { useTenant } from '@/components/hooks/use-tenant';
import usePersistedFilters, { type StringArrayRecord } from '@/components/hooks/usePersistedFilters';
import { patientsApi } from '@/utils/api';

import { fetchPatientFilters } from '../../api/patient';

type FiltersGroupFormProps = {
  loading?: boolean;
  setSearchCriteria: (searchCriteria: SearchCriterion[]) => void;
};

const CRITERIAS = {
  organization_code: { key: 'organization_code', weight: 1, visible: true },
  cns_diagnosis_category: { key: 'cns_diagnosis_category', weight: 2, visible: true },
  cns_integrated_diagnosis: { key: 'cns_integrated_diagnosis', weight: 3, visible: true },
  age_at_initial_dx_group: { key: 'age_at_initial_dx_group', weight: 4, visible: true },
  vital_status: { key: 'vital_status', weight: 5, visible: true },
  chemotherapy_agents: { key: 'chemotherapy_agents', visible: false },
  got_radiation_ever: { key: 'got_radiation_ever', visible: false },
  diagnosis_type_cohort: { key: 'diagnosis_type_cohort', visible: false },
};

export const ADDED_FILTERS_STORAGE_KEY = 'patient-exploration-added-filters';

const AGE_AT_INITIAL_DX_GROUP_ORDER = [
  'congenital',
  'neonatal',
  'infantile',
  'childhood',
  'juvenile',
  'young_adult',
  'middle_age',
  'senior',
  'unknown',
];

export const FILTER_DEFAULTS: StringArrayRecord = {
  vital_status: [],
  organization_code: [],
  cns_integrated_diagnosis: [],
  cns_diagnosis_category: [],
  age_at_initial_dx_group: [],
  chemotherapy_agents: [],
  got_radiation_ever: [],
  diagnosis_type_cohort: [],
};

function FiltersGroupForm({ loading = true, setSearchCriteria }: FiltersGroupFormProps) {
  const { t } = useI18n();
  const { tenant } = useTenant();
  const [changedFilterButtons, setChangedFilterButtons] = usePersistedAddedFilters(
    ADDED_FILTERS_STORAGE_KEY,
    CRITERIAS,
  );
  const [openFilters, setOpenFilters] = useState<Record<string, boolean>>({});
  const [filters, setFilters] = usePersistedFilters<StringArrayRecord>('patient-exploration-filters', {
    ...FILTER_DEFAULTS,
  });

  const { data: apiFilters } = useSWR<PatientFilters>('patient-filters', () => fetchPatientFilters(tenant), {
    revalidateOnFocus: false,
    revalidateOnMount: true,
    revalidateIfStale: false,
    revalidateOnReconnect: false,
  });

  const filterButtons = useMemo(() => {
    if (!apiFilters) return [];

    const sortedKeys = getSortedCriterias(CRITERIAS).filter(key => key in apiFilters);

    return sortedKeys.map(key => {
      const typedKey = key as keyof PatientFilters;
      const rawValues: FiltersValue[] = apiFilters[typedKey] || [];
      const values = rawValues.map(v => ({
        ...v,
        label:
          key === 'age_at_initial_dx_group'
            ? t(`patient_exploration.filters.age_at_initial_dx_group_values.${v.key}`)
            : (v.label ?? v.key),
      }));
      const baseOption: IFilterButton = {
        key,
        label: t(`patient_exploration.filters.${key}`),
        // Filters under More show once added from it or once they have a value
        isVisible:
          getVisibleFiltersByCriterias(CRITERIAS).includes(key) ||
          (filters[key] && filters[key].length > 0) ||
          changedFilterButtons.includes(key),
        isOpen: openFilters[key] || false,
        selectedItems: filters[key] || [],
        options: [],
      };

      switch (key) {
        case 'diagnosis_type_cohort':
          return {
            ...baseOption,
            options: sortOptions(values),
            popoverSize: 'lg' as PopoverSize,
          };
        case 'age_at_initial_dx_group':
          return {
            ...baseOption,
            options: [...values].sort(
              (a, b) => AGE_AT_INITIAL_DX_GROUP_ORDER.indexOf(a.key) - AGE_AT_INITIAL_DX_GROUP_ORDER.indexOf(b.key),
            ),
            popoverSize: 'lg' as PopoverSize,
            withTooltip: true,
          };
        case 'organization_code':
        case 'cns_integrated_diagnosis':
        case 'cns_diagnosis_category':
        case 'chemotherapy_agents':
          return {
            ...baseOption,
            options: sortOptions(values),
            popoverSize: 'lg' as PopoverSize,
            withTooltip: true,
          };
        default:
          return {
            ...baseOption,
            options: sortOptions(values),
          };
      }
    });
  }, [apiFilters, filters, changedFilterButtons, openFilters, t]);

  return (
    <DataTableFilters
      filterSearch={{
        placeholder: t('patient_exploration.search_placeholder'),
        api: (prefix: string) => patientsApi.autocompletePatients(tenant, prefix, '10'),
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
    />
  );
}

export default FiltersGroupForm;
