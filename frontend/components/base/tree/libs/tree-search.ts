import type { TreeNode } from './tree-checks';

export type TreeSearchResult = {
  /** The matches with their descendants, under their ancestors */
  nodes: TreeNode[];
  /** Ancestors of the matches, to open so that the matches show */
  expandedIds: string[];
  /** The matching nodes, at every position */
  matches: TreeNode[];
};

const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// Normalizing every label on each keystroke is the main cost of a search on a large tree. One cache per tree,
// keyed by text, so that the positions of a term share their entries
const normalizedTexts = new WeakMap<TreeNode[], Map<string, string>>();

const normalizerOf = (nodes: TreeNode[]) => {
  const texts = normalizedTexts.get(nodes) ?? new Map<string, string>();
  normalizedTexts.set(nodes, texts);
  return (text: string) => {
    let normalized = texts.get(text);
    if (normalized === undefined) {
      normalized = normalize(text);
      texts.set(text, normalized);
    }
    return normalized;
  };
};

/**
 * Keeps the nodes whose label or description contains every word of the query, in any order, ignoring case and
 * accents.
 */
export function filterTree(nodes: TreeNode[], query: string): TreeSearchResult {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return { nodes, expandedIds: [], matches: [] };

  const expandedIds: string[] = [];
  const matches: TreeNode[] = [];
  const normalized = normalizerOf(nodes);
  const isMatch = ({ label, description }: TreeNode) =>
    words.every(
      word => normalized(label).includes(word) || (description !== undefined && normalized(description).includes(word)),
    );

  const visit = (node: TreeNode): TreeNode | undefined => {
    const children = (node.children ?? []).map(visit).filter((child): child is TreeNode => child !== undefined);
    const hasMatchBelow = children.length > 0;
    if (hasMatchBelow) expandedIds.push(node.id);
    if (isMatch(node)) {
      matches.push(node);
      return node;
    }
    return hasMatchBelow ? { ...node, children } : undefined;
  };

  return { nodes: nodes.map(visit).filter((node): node is TreeNode => node !== undefined), expandedIds, matches };
}
