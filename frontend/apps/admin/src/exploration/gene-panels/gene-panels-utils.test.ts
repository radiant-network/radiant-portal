import { describe, expect, it } from 'vitest';

import {
  addGenes,
  applyChanges,
  compareGenes,
  type GeneRef,
  indexHgncChanges,
  matchesGene,
  matchesPanel,
  NO_CHANGES,
  removeGenes,
  toDuplicateCode,
  toggleComparedVersion,
  toPanelCode,
} from './gene-panels-utils';

const A = { ensembl_id: 'ENSG1', symbol: 'AAA' };
const B = { ensembl_id: 'ENSG2', symbol: 'BBB' };
const C = { ensembl_id: 'ENSG3', symbol: 'CCC' };

const symbols = (genes: GeneRef[]) => genes.map(gene => gene.symbol);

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

describe('Gene changes', () => {
  it('lists the added and removed genes and the resulting list', () => {
    const result = applyChanges([A, B], { added: [C], removedIds: ['ENSG1'] });

    expect(symbols(result.added)).toEqual(['CCC']);
    expect(symbols(result.removed)).toEqual(['AAA']);
    expect(symbols(result.genes)).toEqual(['BBB', 'CCC']);
  });

  it('leaves out a change that the current version already holds', () => {
    const result = applyChanges([A, C], { added: [C], removedIds: ['ENSG2'] });

    expect(result.added).toEqual([]);
    expect(result.removed).toEqual([]);
  });

  it('counts only the genes that are not already in the list', () => {
    const { changes, addedCount } = addGenes([A], NO_CHANGES, [A, B]);

    expect(addedCount).toBe(1);
    expect(symbols(changes.added)).toEqual(['BBB']);
  });

  it('is no change to remove a gene then add it back', () => {
    const removed = removeGenes(NO_CHANGES, ['ENSG1']);

    expect(addGenes([A], removed, [A]).changes).toEqual(NO_CHANGES);
  });

  it('is no change to add a gene then remove it', () => {
    const { changes } = addGenes([A], NO_CHANGES, [B]);

    expect(removeGenes(changes, ['ENSG2'])).toEqual(NO_CHANGES);
  });
});

describe('compareGenes', () => {
  it('counts the lists that contain each gene', () => {
    expect(
      compareGenes([
        [B, A],
        [B, C],
      ]),
    ).toEqual([
      { ...A, presence: [true, false], count: 1 },
      { ...B, presence: [true, true], count: 2 },
      { ...C, presence: [false, true], count: 1 },
    ]);
  });

  it('puts a gene renamed between two versions on one row', () => {
    expect(compareGenes([[A], [{ ...A, symbol: 'AAA2' }]])).toEqual([{ ...A, presence: [true, true], count: 2 }]);
  });
});

describe('toggleComparedVersion', () => {
  const sets = [
    { panelId: 1, version: 2 },
    { panelId: 2, version: 1 },
  ];

  it('puts the versions of a panel side by side in ascending order', () => {
    expect(toggleComparedVersion(sets, { panelId: 1, version: 1 })).toEqual([
      { panelId: 1, version: 1 },
      { panelId: 1, version: 2 },
      { panelId: 2, version: 1 },
    ]);
  });

  it('removes a version that is already compared', () => {
    expect(toggleComparedVersion(sets, { panelId: 2, version: 1 })).toEqual([{ panelId: 1, version: 2 }]);
  });

  it('adds a new panel last', () => {
    expect(toggleComparedVersion(sets, { panelId: 3, version: 4 }).at(-1)).toEqual({ panelId: 3, version: 4 });
  });
});

describe('indexHgncChanges', () => {
  const changes = indexHgncChanges([
    { ensembl_id: 'ENSG1', symbol: 'AAA', status: 'renamed', current_symbol: 'AAA2', panel_ids: [1, 2] },
    { ensembl_id: 'ENSG2', symbol: 'BBB', status: 'withdrawn', panel_ids: [1] },
  ]);

  it('finds the change of a gene saved under its former symbol only', () => {
    expect(changes.ofGene(A)?.current_symbol).toBe('AAA2');
    expect(changes.ofGene({ ...A, symbol: 'AAA2' })).toBeUndefined();
  });

  it('counts the changed genes of each panel', () => {
    expect([1, 2, 3].map(changes.countOfPanel)).toEqual([2, 1, 0]);
  });
});
