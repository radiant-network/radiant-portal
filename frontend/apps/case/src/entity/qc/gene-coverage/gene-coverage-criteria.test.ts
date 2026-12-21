import i18next from 'i18next';
import { beforeAll, describe, expect, it } from 'vitest';

import type { GeneCoverageAppliedRule } from '@/api/api';

import en from '../../../../../../translations/common/en.json';
import fr from '../../../../../../translations/common/fr.json';

import { formatCompleteness, getStatusLegend } from './gene-coverage-criteria';

const i18n = i18next.createInstance();
const t = i18n.t.bind(i18n);

const RULE = { warning_floor: 95 } as GeneCoverageAppliedRule;
const TINTS = 'Tints apply the same rule at each depth.';

beforeAll(async () => {
  await i18n.init({
    lng: 'en',
    resources: { en: { translation: en }, fr: { translation: fr } },
    interpolation: { escapeValue: false },
  });
});

describe('getStatusLegend', () => {
  it('lists Pass, Warning from the floor up to the completeness, Fail below the floor, then the tints', () => {
    expect(getStatusLegend(t, RULE, { depth: 30, completeness: 98 })).toEqual([
      'Pass: ≥ 98% of bases at 30x',
      'Warning: 95–98%',
      'Fail: below 95%',
      TINTS,
    ]);
  });

  it('lists the same lines in French', () => {
    expect(getStatusLegend(i18n.getFixedT('fr'), RULE, { depth: 30, completeness: 98 })).toEqual([
      'Conforme : ≥ 98 % des bases à 30x',
      'Attention : 95 à 98 %',
      'Échec : moins de 95 %',
      'Les teintes appliquent la même règle à chaque profondeur.',
    ]);
  });

  it('has no Warning line at the warning floor', () => {
    expect(getStatusLegend(t, RULE, { depth: 30, completeness: 95 })).toEqual([
      'Pass: ≥ 95% of bases at 30x',
      'Fail: below 95%',
      TINTS,
    ]);
  });

  it('fails below the completeness when it is under the warning floor', () => {
    expect(getStatusLegend(t, RULE, { depth: 50, completeness: 90 })).toEqual([
      'Pass: ≥ 90% of bases at 50x',
      'Fail: below 90%',
      TINTS,
    ]);
  });
});

describe('formatCompleteness', () => {
  it('drops the ≥ at 100%', () => {
    expect(formatCompleteness(t, 100)).toBe('100%');
  });
});
