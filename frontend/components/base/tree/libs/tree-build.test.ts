import { describe, expect, it } from 'vitest';

import { buildTree, getPositions } from './tree-build';

const TERMS = [
  { id: 'HP:1', name: 'Root', parents: [] },
  { id: 'HP:2', name: 'Urinary', parents: ['HP:1'] },
  { id: 'HP:3', name: 'Kidney', parents: ['HP:1'] },
  { id: 'HP:4', name: 'Renal physiology', parents: ['HP:2', 'HP:3'] },
  { id: 'HP:9', name: 'Elsewhere', parents: ['HP:8'] },
];

describe('buildTree', () => {
  it('builds the tree under the root, with the term id as value and the path of child ranks as id', () => {
    expect(buildTree(TERMS, 'HP:1')).toEqual([
      {
        id: '0',
        value: 'HP:1',
        label: 'Root',
        description: '(HP:1)',
        children: [
          {
            id: '0/0',
            value: 'HP:2',
            label: 'Urinary',
            description: '(HP:2)',
            children: [
              { id: '0/0/0', value: 'HP:4', label: 'Renal physiology', description: '(HP:4)', children: undefined },
            ],
          },
          {
            id: '0/1',
            value: 'HP:3',
            label: 'Kidney',
            description: '(HP:3)',
            children: [
              { id: '0/1/0', value: 'HP:4', label: 'Renal physiology', description: '(HP:4)', children: undefined },
            ],
          },
        ],
      },
    ]);
  });

  it('returns nothing when the root is not in the list', () => {
    expect(buildTree(TERMS, 'HP:0')).toEqual([]);
  });
});

describe('getPositions', () => {
  it('lists every position of a value, so a term with two parents has two', () => {
    const positions = getPositions(buildTree(TERMS, 'HP:1'));

    expect(positions.get('HP:4')).toEqual(['0/0/0', '0/1/0']);
    expect(positions.get('HP:2')).toEqual(['0/0']);
    expect(positions.get('HP:9')).toBeUndefined();
  });
});
