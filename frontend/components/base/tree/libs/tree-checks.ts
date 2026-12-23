export type TreeNode = {
  /** Unique position in the tree: a term with several parents appears under several ids */
  id: string;
  /** What the node stands for, e.g. a term code, shared by the positions of a term */
  value?: string;
  label: string;
  /** Muted text after the label, e.g. the term code */
  description?: string;
  children?: TreeNode[];
};

/**
 * - implied: only the chosen nodes are checked, their descendants show as checked and cannot be changed
 * - cascade: checking a node checks its descendants, a parent is checked when all its children are
 * - independent: each node is checked on its own
 */
export type CheckBehavior = 'implied' | 'cascade' | 'independent';

export type NodeCheckState = {
  checked: boolean | 'indeterminate';
  /** Checked through a checked ancestor */
  disabled: boolean;
};

const UNCHECKED: NodeCheckState = { checked: false, disabled: false };
const CHECKED: NodeCheckState = { checked: true, disabled: false };
const IMPLIED: NodeCheckState = { checked: true, disabled: true };
const INDETERMINATE: NodeCheckState = { checked: 'indeterminate', disabled: false };

export function flattenTree(nodes: TreeNode[], flat: TreeNode[] = []): TreeNode[] {
  nodes.forEach(node => {
    flat.push(node);
    if (node.children) flattenTree(node.children, flat);
  });
  return flat;
}

function getCascadeState(isChecked: boolean, childStates: NodeCheckState[]): NodeCheckState {
  if (childStates.length === 0) return isChecked ? CHECKED : UNCHECKED;
  if (childStates.every(state => state.checked === true)) return CHECKED;
  return childStates.some(state => state.checked !== false) ? INDETERMINATE : UNCHECKED;
}

function getNodeState(
  behavior: CheckBehavior,
  isChecked: boolean,
  isAncestorChecked: boolean,
  childStates: NodeCheckState[],
): NodeCheckState {
  if (behavior === 'cascade') return getCascadeState(isChecked || isAncestorChecked, childStates);
  if (isChecked) return CHECKED;
  if (behavior === 'implied' && isAncestorChecked) return IMPLIED;
  return childStates.some(state => state.checked !== false) ? INDETERMINATE : UNCHECKED;
}

/**
 * Checkbox state of every node, by node id.
 */
export function getCheckStates(
  nodes: TreeNode[],
  checked: string[],
  behavior: CheckBehavior,
): Map<string, NodeCheckState> {
  const checkedIds = new Set(checked);
  const states = new Map<string, NodeCheckState>();

  const visit = (node: TreeNode, isAncestorChecked: boolean): NodeCheckState => {
    const isChecked = checkedIds.has(node.id);
    const childStates = (node.children ?? []).map(child => visit(child, isAncestorChecked || isChecked));
    const state = getNodeState(behavior, isChecked, isAncestorChecked, childStates);
    states.set(node.id, state);
    return state;
  };
  nodes.forEach(node => visit(node, false));

  return states;
}

/**
 * Checked ids after the user toggles a node.
 */
export function toggleChecked(nodes: TreeNode[], checked: string[], id: string, behavior: CheckBehavior): string[] {
  if (behavior !== 'cascade') {
    return checked.includes(id) ? checked.filter(checkedId => checkedId !== id) : [...checked, id];
  }

  const allNodes = flattenTree(nodes);
  const node = allNodes.find(treeNode => treeNode.id === id);
  if (!node) return checked;

  // Work on the checked leaves only: the parents follow them
  const states = getCheckStates(nodes, checked, behavior);
  const isChecked = states.get(id)?.checked === true;
  const checkedLeaves = new Set(checkedIdsOf(allNodes.filter(isLeaf), states));
  flattenTree([node])
    .filter(isLeaf)
    .forEach(leaf => (isChecked ? checkedLeaves.delete(leaf.id) : checkedLeaves.add(leaf.id)));

  return checkedIdsOf(allNodes, getCheckStates(nodes, [...checkedLeaves], behavior));
}

const isLeaf = (node: TreeNode) => !node.children?.length;

const checkedIdsOf = (nodes: TreeNode[], states: Map<string, NodeCheckState>) =>
  nodes.filter(node => states.get(node.id)?.checked === true).map(node => node.id);
