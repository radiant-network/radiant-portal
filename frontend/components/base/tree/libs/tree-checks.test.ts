import { describe, expect, it } from 'vitest';

import { getCheckStates, toggleChecked, type TreeNode } from './tree-checks';

const node = (id: string, children?: TreeNode[]): TreeNode => ({ id, label: id, children });

// HP:0012211 sits under two parents, so it has two positions
const TREE: TreeNode[] = [
  node('urinary', [
    node('urinary/physiology', [node('urinary/physiology/infection'), node('urinary/physiology/renal-physiology')]),
    node('urinary/kidney', [node('urinary/kidney/renal-physiology'), node('urinary/kidney/morphology')]),
  ]),
];

const checkedOf = (checked: string[], behavior: 'implied' | 'cascade' | 'independent') => {
  const states = getCheckStates(TREE, checked, behavior);
  return (id: string) => states.get(id);
};

describe('getCheckStates', () => {
  describe('implied', () => {
    it('shows the descendants of a checked node as checked and disabled, its ancestors as indeterminate', () => {
      const stateOf = checkedOf(['urinary/physiology'], 'implied');

      expect(stateOf('urinary/physiology')).toEqual({ checked: true, disabled: false });
      expect(stateOf('urinary/physiology/infection')).toEqual({ checked: true, disabled: true });
      expect(stateOf('urinary/physiology/renal-physiology')).toEqual({ checked: true, disabled: true });
      expect(stateOf('urinary')).toEqual({ checked: 'indeterminate', disabled: false });
    });

    it('leaves the other position of the same term unchecked', () => {
      const stateOf = checkedOf(['urinary/physiology'], 'implied');

      expect(stateOf('urinary/kidney')).toEqual({ checked: false, disabled: false });
      expect(stateOf('urinary/kidney/renal-physiology')).toEqual({ checked: false, disabled: false });
    });

    it('keeps a node chosen under a checked parent enabled', () => {
      const stateOf = checkedOf(['urinary/physiology', 'urinary/physiology/infection'], 'implied');

      expect(stateOf('urinary/physiology/infection')).toEqual({ checked: true, disabled: false });
    });
  });

  describe('cascade', () => {
    it('checks a parent when all its children are checked', () => {
      const stateOf = checkedOf(['urinary/physiology/infection', 'urinary/physiology/renal-physiology'], 'cascade');

      expect(stateOf('urinary/physiology')).toEqual({ checked: true, disabled: false });
      expect(stateOf('urinary')).toEqual({ checked: 'indeterminate', disabled: false });
    });

    it('checks the descendants of a checked parent id', () => {
      const stateOf = checkedOf(['urinary/physiology'], 'cascade');

      expect(stateOf('urinary/physiology')).toEqual({ checked: true, disabled: false });
      expect(stateOf('urinary/physiology/infection')).toEqual({ checked: true, disabled: false });
      expect(stateOf('urinary')).toEqual({ checked: 'indeterminate', disabled: false });
    });
  });

  describe('independent', () => {
    it('checks the node only, and shows its ancestors as indeterminate', () => {
      const stateOf = checkedOf(['urinary/physiology'], 'independent');

      expect(stateOf('urinary/physiology')).toEqual({ checked: true, disabled: false });
      expect(stateOf('urinary/physiology/infection')).toEqual({ checked: false, disabled: false });
      expect(stateOf('urinary')).toEqual({ checked: 'indeterminate', disabled: false });
    });
  });

  it('leaves every node unchecked when nothing is checked', () => {
    const states = getCheckStates(TREE, [], 'implied');

    expect([...states.values()].every(state => state.checked === false && !state.disabled)).toBe(true);
  });
});

describe('toggleChecked', () => {
  it('adds or removes the node only when implied or independent', () => {
    expect(toggleChecked(TREE, [], 'urinary/physiology', 'implied')).toEqual(['urinary/physiology']);
    expect(toggleChecked(TREE, ['urinary/kidney', 'urinary/physiology'], 'urinary/physiology', 'independent')).toEqual([
      'urinary/kidney',
    ]);
  });

  it('checks the node and its descendants when cascading', () => {
    expect(toggleChecked(TREE, [], 'urinary/physiology', 'cascade')).toEqual([
      'urinary/physiology',
      'urinary/physiology/infection',
      'urinary/physiology/renal-physiology',
    ]);
  });

  it('checks a parent once its last child is checked when cascading', () => {
    const physiology = toggleChecked(TREE, [], 'urinary/physiology', 'cascade');

    expect(toggleChecked(TREE, physiology, 'urinary/kidney', 'cascade')).toEqual([
      'urinary',
      'urinary/physiology',
      'urinary/physiology/infection',
      'urinary/physiology/renal-physiology',
      'urinary/kidney',
      'urinary/kidney/renal-physiology',
      'urinary/kidney/morphology',
    ]);
  });

  it('unchecks the node, its descendants and its ancestors when cascading', () => {
    const all = toggleChecked(TREE, [], 'urinary', 'cascade');

    expect(toggleChecked(TREE, all, 'urinary/physiology', 'cascade')).toEqual([
      'urinary/kidney',
      'urinary/kidney/renal-physiology',
      'urinary/kidney/morphology',
    ]);
  });
});
