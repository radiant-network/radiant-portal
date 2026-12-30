import { describe, expect, it } from 'vitest';

import { matchesGene, matchesPanel } from './gene-panels-utils';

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
