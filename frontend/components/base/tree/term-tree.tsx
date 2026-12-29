import { useDeferredValue, useMemo, useState } from 'react';
import { SearchIcon } from 'lucide-react';
import useSWR from 'swr';

import Empty from '@/components/base/empties/empty';
import { Input } from '@/components/base/shadcn/input';
import { Spinner } from '@/components/base/spinner';
import { useI18n } from '@/components/hooks/i18n';
import { useTenant } from '@/components/hooks/use-tenant';
import { cn } from '@/components/lib/utils';

import { buildTree, getPositions, type OntologyTerm } from './libs/tree-build';
import { filterTree, type TreeSearchResult } from './libs/tree-search';
import TreeView, { type TreeNode, type TreeViewProps } from './tree-view';

export type TermTreeProps = {
  /** Key of the translations, under `common` and `a11y` */
  name: 'hpo_tree' | 'mondo_tree';
  fetchTerms: (tenant: string) => Promise<OntologyTerm[]>;
  rootId: string;
  /** Term codes to check or select */
  codes: string[];
  /** Checkbox or selection props of the tree, from the node ids of every position of the codes */
  treeProps: (ids: string[]) => Partial<TreeViewProps>;
  /** Bounds the height of the tree */
  className?: string;
};

const NO_IDS: string[] = [];

// The root matches broad words (HPO's "abnormal", MONDO's "disease") and would keep the whole tree: search below it
function searchBelowRoot(nodes: TreeNode[], query: string): TreeSearchResult {
  const [root] = nodes;
  if (!root?.children || !query.trim()) return { nodes, expandedIds: [], matches: [] };
  const below = filterTree(root.children, query);
  return {
    nodes: below.nodes.length > 0 ? [{ ...root, children: below.nodes }] : [],
    expandedIds: [root.id, ...below.expandedIds],
    matches: below.matches,
  };
}

/**
 * Searchable tree of the ontology terms under `rootId`.
 */
function TermTree({ name, fetchTerms, rootId, codes, treeProps, className }: TermTreeProps) {
  const { t } = useI18n();
  const { tenant } = useTenant();
  const [query, setQuery] = useState('');
  const [toggledIds, setToggledIds] = useState<string[]>();
  const { data: terms, error } = useSWR<OntologyTerm[]>(`${name}-${tenant}`, () => fetchTerms(tenant), {
    revalidateOnFocus: false,
  });

  const nodes = useMemo(() => (terms ? buildTree(terms, rootId) : []), [terms, rootId]);
  const positions = useMemo(() => getPositions(nodes), [nodes]);
  const rootIds = useMemo(() => positions.get(rootId) ?? NO_IDS, [positions, rootId]);
  const codeIds = useMemo(() => codes.flatMap(code => positions.get(code) ?? []), [codes, positions]);
  // Typing stays fluid while a broad query filters the whole tree
  const searchedQuery = useDeferredValue(query);
  const search = useMemo(() => searchBelowRoot(nodes, searchedQuery), [nodes, searchedQuery]);
  const matchCount = useMemo(() => new Set(search.matches.map(match => match.value)).size, [search]);

  // The search opens the tree on the matches until the user opens or closes a node
  const expanded = toggledIds ?? (searchedQuery.trim() ? search.expandedIds : rootIds);

  const handleQueryChange = (nextQuery: string) => {
    setQuery(nextQuery);
    setToggledIds(undefined);
  };

  if (error) {
    return <Empty showIcon={false} size="inline" role="alert" description={t(`common.${name}.error`)} />;
  }

  if (!terms) {
    return (
      <div className="flex justify-center py-8">
        <Spinner size={32} role="status" aria-label={t('a11y.spinner.loading')} />
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-2">
      <Input
        type="search"
        size="sm"
        startIcon={SearchIcon}
        value={query}
        placeholder={t(`common.${name}.search_placeholder`)}
        aria-label={t(`a11y.${name}.search`)}
        onChange={event => handleQueryChange(event.target.value)}
      />
      <p role="status" className="sr-only">
        {searchedQuery.trim() ? t(`a11y.${name}.results`, { count: matchCount }) : ''}
      </p>
      {search.nodes.length === 0 ? (
        <Empty showIcon={false} size="inline" description={t(`common.${name}.no_result`)} />
      ) : (
        <TreeView
          {...treeProps(codeIds)}
          nodes={search.nodes}
          aria-label={t(`a11y.${name}.tree`)}
          expanded={expanded}
          onExpandedChange={setToggledIds}
          className={cn('rounded-md border', className)}
        />
      )}
    </div>
  );
}

export default TermTree;
