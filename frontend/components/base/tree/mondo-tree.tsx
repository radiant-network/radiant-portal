import { useMemo, useState } from 'react';

import { mondoApi } from '@/utils/api';

import TermTree from './term-tree';
import type { TreeNode } from './tree-view';

export type MondoTreeProps = {
  /** MONDO code of the condition, '' for none */
  value?: string;
  defaultValue?: string;
  onChange?: (code: string) => void;
  /** Bounds the height of the tree */
  className?: string;
};

const ROOT_ID = 'MONDO:0700096';

const fetchTerms = (tenant: string) => mondoApi.mondoTree(tenant).then(response => response.data);

/**
 * Searchable tree of the MONDO human diseases, where one condition is selected by MONDO code: the code is selected
 * at every position of its term.
 */
function MondoTree({ value, defaultValue = '', onChange, className }: MondoTreeProps) {
  const [uncontrolledCode, setUncontrolledCode] = useState(defaultValue);
  const code = value ?? uncontrolledCode;
  const codes = useMemo(() => (code ? [code] : []), [code]);

  const handleSelect = ({ value: nextCode }: TreeNode) => {
    // "human disease" is too broad to be a condition
    if (nextCode === undefined || nextCode === code || nextCode === ROOT_ID) return;
    if (value === undefined) setUncontrolledCode(nextCode);
    onChange?.(nextCode);
  };

  return (
    <TermTree
      name="mondo_tree"
      fetchTerms={fetchTerms}
      rootId={ROOT_ID}
      codes={codes}
      treeProps={ids => ({ selected: ids, onSelect: handleSelect })}
      className={className}
    />
  );
}

export default MondoTree;
