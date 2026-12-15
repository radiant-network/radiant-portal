/// <reference types="cypress"/>
export const filters = [
  {
    key: 'diagnosis_lab_code',
    label: 'Diagnostic Lab',
    field: 'diagnosis_lab_code',
    isVisibleByDefault: true,
  },
  {
    key: 'filter_is_pass',
    label: 'Filter',
    field: 'filter_is_pass',
    isVisibleByDefault: true,
  },
  {
    key: 'zygosity',
    label: 'Zygosity',
    field: 'zygosity',
    isVisibleByDefault: true,
  },
  {
    key: 'transmission_mode',
    label: 'Transmission',
    field: 'transmission_mode',
    isVisibleByDefault: true,
  },
  {
    key: 'analysis_catalog_code',
    label: 'Analysis',
    field: 'analysis_catalog_code',
    isVisibleByDefault: false,
  },
  {
    key: 'sex_code',
    label: 'Sex',
    field: 'sex_code',
    isVisibleByDefault: false,
  },
];
