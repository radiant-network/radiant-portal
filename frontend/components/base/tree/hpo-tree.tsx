import { useState } from 'react';

import { hpoApi } from '@/utils/api';

import TermTree from './term-tree';
import type { TreeNode } from './tree-view';

export type HpoTreeProps = {
  value?: string[];
  defaultValue?: string[];
  onChange?: (codes: string[]) => void;
  /** Bounds the height of the tree */
  className?: string;
};

const ROOT_ID = 'HP:0000118';
const NO_CODES: string[] = [];

const fetchTerms = (tenant: string) => hpoApi.hpoTree(tenant).then(response => response.data);

/**
 * Searchable tree of the HPO terms, checked by HPO code: a code is checked at every position of its term, and
 * checking a term leaves its children unchecked.
 */
function HpoTree({ value, defaultValue = NO_CODES, onChange, className }: HpoTreeProps) {
  const [uncontrolledCodes, setUncontrolledCodes] = useState(defaultValue);
  const codes = value ?? uncontrolledCodes;

  // One position of a term toggles its code, which checks or unchecks all its positions
  const handleCheckedChange = (_ids: string[], toggled: TreeNode) => {
    const code = toggled.value;
    if (code === undefined) return;
    const nextCodes = codes.includes(code) ? codes.filter(selected => selected !== code) : [...codes, code];
    if (value === undefined) setUncontrolledCodes(nextCodes);
    onChange?.(nextCodes);
  };

  return (
    <TermTree
      name="hpo_tree"
      fetchTerms={fetchTerms}
      rootId={ROOT_ID}
      codes={codes}
      treeProps={ids => ({
        checkable: true,
        checkBehavior: 'independent',
        checked: ids,
        onCheckedChange: handleCheckedChange,
      })}
      className={className}
    />
  );
}

export default HpoTree;
