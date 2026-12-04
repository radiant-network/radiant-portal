import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';

import getValueSetOptions from './option-value-set';

const TRANSLATIONS: Record<string, string> = {
  'common.sex.female': 'Féminin',
};

const t = ((key: string, defaultValue: string) => TRANSLATIONS[key] ?? defaultValue) as unknown as TFunction<
  string,
  undefined
>;

describe('getValueSetOptions', () => {
  it('labels an option from its translation key and keeps its code and count', () => {
    expect(getValueSetOptions([{ key: 'female', label: 'Female', count: 3 }], t, 'common.sex')).toEqual([
      { key: 'female', label: 'Féminin', count: 3 },
    ]);
  });

  it('falls back to the API label when the code has no key', () => {
    expect(getValueSetOptions([{ key: 'intersex', label: 'Intersex' }], t, 'common.sex')).toEqual([
      { key: 'intersex', label: 'Intersex' },
    ]);
  });

  it('falls back to the code when the code has no key and the API sends no label', () => {
    expect(getValueSetOptions([{ key: 'intersex' }], t, 'common.sex')).toEqual([
      { key: 'intersex', label: 'intersex' },
    ]);
  });
});
