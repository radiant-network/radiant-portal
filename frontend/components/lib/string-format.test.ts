import { describe, expect, it } from 'vitest';

import { stripAgeRange } from './string-format';

describe('stripAgeRange', () => {
  it('removes the age range at the end of the label', () => {
    expect(stripAgeRange('Young Adult (≥ 16 years and < 40 years)')).toBe('Young Adult');
    expect(stripAgeRange('Jeune adulte (≥ 16 ans et < 40 ans)')).toBe('Jeune adulte');
    expect(stripAgeRange('Néonatal (< 28 jours)')).toBe('Néonatal');
  });

  it('keeps a label without an age range', () => {
    expect(stripAgeRange('Congenital')).toBe('Congenital');
    expect(stripAgeRange('Inconnu')).toBe('Inconnu');
  });
});
