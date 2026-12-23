import { flattenTree, type TreeNode } from './tree-checks';

export type OntologyTerm = {
  id: string;
  name: string;
  parents: string[];
};

/**
 * Tree under the term `rootId`, from a flat list of terms. A term with several parents appears under each: the
 * node value is the term id, the node id the path of child ranks (`0/3/12`). The list must not hold a cycle.
 */
export function buildTree(terms: OntologyTerm[], rootId: string): TreeNode[] {
  const childrenOf = new Map<string, OntologyTerm[]>();
  terms.forEach(term =>
    new Set(term.parents).forEach(parent => {
      const siblings = childrenOf.get(parent);
      if (siblings) siblings.push(term);
      else childrenOf.set(parent, [term]);
    }),
  );

  // One description string per term, shared by its positions
  const descriptions = new Map<string, string>();
  const descriptionOf = (id: string) => {
    let description = descriptions.get(id);
    if (description === undefined) {
      description = `(${id})`;
      descriptions.set(id, description);
    }
    return description;
  };

  const toNode = ({ id, name }: OntologyTerm, path: string): TreeNode => ({
    id: path,
    value: id,
    label: name,
    description: descriptionOf(id),
    children: childrenOf.get(id)?.map((child, rank) => toNode(child, `${path}/${rank}`)),
  });

  const root = terms.find(term => term.id === rootId);
  return root ? [toNode(root, '0')] : [];
}

/**
 * Node ids of every position of each node value.
 */
export function getPositions(nodes: TreeNode[]): Map<string, string[]> {
  const positions = new Map<string, string[]>();
  flattenTree(nodes).forEach(({ id, value }) => {
    if (value === undefined) return;
    const valuePositions = positions.get(value);
    if (valuePositions) valuePositions.push(id);
    else positions.set(value, [id]);
  });
  return positions;
}
