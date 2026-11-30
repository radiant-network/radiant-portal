import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';

import { defaultSettings, getPatientExplorationColumns } from './patient-exploration-table-settings';

const t = ((key: string) => key) as unknown as TFunction<string, undefined>;

describe('patient exploration table settings', () => {
  it('places the diagnosis category column right after the integrated diagnosis', () => {
    const ids = getPatientExplorationColumns(t).map(column => column.id);

    expect(ids.indexOf('cns_diagnosis_category')).toBe(ids.indexOf('cns_integrated_diagnosis') + 1);
  });

  it('shows the diagnosis category column by default, after the integrated diagnosis', () => {
    const ids = defaultSettings.map(setting => setting.id);
    const category = defaultSettings.find(setting => setting.id === 'cns_diagnosis_category');

    expect(ids.indexOf('cns_diagnosis_category')).toBe(ids.indexOf('cns_integrated_diagnosis') + 1);
    expect(category?.visible).toBe(true);
    expect(category?.label).toBe('patient_exploration.columns.cns_diagnosis_category');
  });
});
