import { describe, expect, it } from 'vitest';

import type { TreeNode } from './tree-checks';
import { filterTree } from './tree-search';

const node = (id: string, label: string, children?: TreeNode[], description?: string): TreeNode => ({
  id,
  label,
  description,
  children,
});

const TREE: TreeNode[] = [
  node('root', 'Phenotypic abnormality', [
    node('root/ear', 'Abnormality of the ear'),
    node('root/kidney', 'Abnormality of the kidney', [
      node('root/kidney/cyst', 'Cyst'),
      node('root/kidney/stone', 'Stone'),
    ]),
    node('root/heart', 'Abnormality of the heart', [node('root/heart/rhythm', 'Rhythm', undefined, '(HP:0011675)')]),
  ]),
];

const idsOf = (nodes: TreeNode[]): string[] => nodes.flatMap(item => [item.id, ...idsOf(item.children ?? [])]);

describe('filterTree', () => {
  it('keeps a match with all its descendants, under its ancestors only', () => {
    const { nodes, expandedIds } = filterTree(TREE, 'kidney');

    expect(idsOf(nodes)).toEqual(['root', 'root/kidney', 'root/kidney/cyst', 'root/kidney/stone']);
    expect(expandedIds).toEqual(['root']);
  });

  it('ignores case and accents, in the label and in the description', () => {
    const accented = [node('a', 'Anomalie du rein'), node('b', 'Épilepsie', undefined, '(HP:0001250)')];

    expect(idsOf(filterTree(accented, 'EPILEPSIE').nodes)).toEqual(['b']);
    expect(idsOf(filterTree(accented, 'hp:0001250').nodes)).toEqual(['b']);
    expect(idsOf(filterTree(accented, 'épilepsie').nodes)).toEqual(['b']);
  });

  it('opens a match that holds another match, and the ancestors of a deep match', () => {
    expect(filterTree(TREE, 'abnormality').expandedIds).toEqual(['root']);
    expect(filterTree(TREE, 'cyst').expandedIds.sort()).toEqual(['root', 'root/kidney']);

    const nested = [node('a', 'Kidney', [node('a/b', 'Kidney cyst'), node('a/c', 'Other')])];
    const { nodes, expandedIds } = filterTree(nested, 'kidney');
    expect(idsOf(nodes)).toEqual(['a', 'a/b', 'a/c']);
    expect(expandedIds).toEqual(['a']);
  });

  it('matches the nodes holding every word of the query, in any order', () => {
    const nested = [node('a', 'Kidney', [node('a/b', 'Kidney cyst'), node('a/c', 'Cyst')])];

    expect(filterTree(nested, 'cyst  kidney').matches.map(match => match.id)).toEqual(['a/b']);
  });

  it('returns the whole tree, nothing to open, for a blank query, and nothing for no match', () => {
    expect(filterTree(TREE, '  ')).toEqual({ nodes: TREE, expandedIds: [], matches: [] });
    expect(filterTree(TREE, 'zzz')).toEqual({ nodes: [], expandedIds: [], matches: [] });
  });
});
