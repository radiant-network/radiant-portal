import { describe, expect, it } from 'vitest';

import { matchesGene, matchesPanel, toDuplicateCode, toPanelCode } from './gene-panels-utils';

describe('Panel code', () => {
  it('is upper case, without accent or space', () => {
    expect(toPanelCode('épilepsie rare')).toBe('EPILEPSIE_RARE');
  });

  it('keeps the whole suffix of a duplicate within 50 characters', () => {
    expect(toDuplicateCode('MMG')).toBe('MMG_COPIE');
    expect(toDuplicateCode('A'.repeat(50))).toBe(`${'A'.repeat(44)}_COPIE`);
  });
});

describe('matchesPanel', () => {
  it('finds a panel by its French name without the accents', () => {
    const panel = { id: 1, code: 'EPI', name_en: 'Seizures', name_fr: 'Épilepsie', gene_count: 1, version: 1 };

    expect(matchesPanel(panel, 'epilep')).toBe(true);
    expect(matchesPanel(panel, 'cardio')).toBe(false);
  });
});

describe('matchesGene', () => {
  it('finds a gene by a part of its symbol or Ensembl ID, whatever the case', () => {
    const gene = { ensembl_id: 'ENSG00000155657', symbol: 'TTN' };

    expect(matchesGene(gene, 'tt')).toBe(true);
    expect(matchesGene(gene, 'ensg00000155657')).toBe(true);
    expect(matchesGene(gene, 'DMD')).toBe(false);
  });
});
