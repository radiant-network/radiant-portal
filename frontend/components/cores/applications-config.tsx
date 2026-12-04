import { createContext, type ReactNode, useContext } from 'react';

import type { SavedFilterType } from '@/api/index';
import type { RangeOperators } from '@/components/base/query-builder/type';

export enum ApplicationId {
  'admin' = 'admin',
  'germline_snv_occurrence' = 'germline_snv_occurrence',
  'germline_cnv_occurrence' = 'germline_cnv_occurrence',
  'somatic_snv_to_occurrence' = 'somatic_snv_to_occurrence',
  'somatic_snv_tn_occurrence' = 'somatic_snv_tn_occurrence',
  'somatic_cnv_to_occurrence' = 'somatic_cnv_to_occurrence',
  'variant_entity' = 'variant_entity',
  'study' = 'study',
}

export interface IFilterRangeTypes {
  key: string;
  name: string | React.ReactNode;
}

export interface IFilterCheckboxConfig {
  nameMapping?: {
    [field: string]: string;
  };
  showMoreReadOnly?: boolean;
  showSelectAll?: boolean;
  withFooter?: boolean;
  extraFilterDictionary?: string[];
  facetTranslate?: (value: string) => string;
  categoryIcon?: ReactNode;
}

export interface IFilterRangeConfig {
  max: number | undefined;
  min: number | undefined;
  step?: number | string;
  operators?: RangeOperators[];
  rangeTypes?: IFilterRangeTypes[];
  defaultOperator?: RangeOperators;
  defaultMin?: number;
  defaultMax?: number;
  noDataInputOption?: boolean;
  intervalDecimal?: number;
}

export interface IFilterTextInputConfig {
  label: ReactNode;
  placeholder: string;
  tooltip?: {
    text: ReactNode;
  };
  validateInput?: (text: string) => boolean;
}

export type TFilterGroupConfig = IFilterRangeConfig | IFilterTextInputConfig | IFilterCheckboxConfig;
export enum FilterTypes {
  MULTIPLE = 'multiple',
  BOOLEAN = 'boolean',
  NUMERICAL = 'numerical',
  DIVIDER = 'divider',
  SEARCH_BY = 'search_by',
  SEARCH_BY_VARIANT = 'search_by_variant',
  UPLOAD_LIST = 'upload_list',
}

export interface Aggregation {
  key: string;
  translation_key: string;
  type: FilterTypes;
  defaults?: TFilterGroupConfig;
  tooltips?: string[];
  intervalDecimal?: { [key: string]: number };
  withDictionary?: boolean;
  panelCodes?: boolean;
  facetHidden?: boolean;
  badge?: string;
}

export interface AggregationGroup {
  items: Aggregation[];
}

export type AggregationConfig = {
  [key: string]: AggregationGroup;
};

export interface BaseAppsConfig {
  app_id: ApplicationId;
}

export interface AppsConfig extends BaseAppsConfig {
  aggregations: AggregationConfig;
  saved_filter_type: SavedFilterType;
}

/** Listing page with facets but no saved filters (e.g. studies). */
export interface AppsListConfig extends BaseAppsConfig {
  aggregations: AggregationConfig;
}

export interface AppsAdminConfig extends BaseAppsConfig {
  admin_code: string;
}

export interface PortalConfig {
  admin: AppsAdminConfig;
  variant_entity: BaseAppsConfig;
  germline_snv_occurrence: AppsConfig;
  germline_cnv_occurrence: AppsConfig;
  somatic_snv_to_occurrence: AppsConfig;
  somatic_snv_tn_occurrence: AppsConfig;
  somatic_cnv_to_occurrence: AppsConfig;
  study?: AppsListConfig;
  portal: {
    name: string;
    default_language: 'en' | 'fr';
    navigation: {
      dashboard?: boolean;
      variant?: boolean;
      profile?: boolean;
      settings?: boolean;
      logout?: boolean;
    };
  };
}

const ConfigContext = createContext<PortalConfig | undefined>(undefined);

interface ConfigProviderProps {
  children: ReactNode;
  config: PortalConfig | undefined;
}

export const ConfigProvider = ({ children, config }: ConfigProviderProps) => (
  <ConfigContext.Provider value={config}>{children}</ConfigContext.Provider>
);

export const useConfig = (): PortalConfig => {
  const context = useContext(ConfigContext);
  if (!context) {
    throw new Error('useConfig must be used within a ConfigProvider');
  }
  return context;
};
