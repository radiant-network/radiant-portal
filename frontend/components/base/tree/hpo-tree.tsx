import { useDeferredValue, useMemo, useState } from 'react';
import { SearchIcon } from 'lucide-react';
import useSWR from 'swr';

import type { HPOTreeTerm } from '@/api/api';
import Empty from '@/components/base/empties/empty';
import { Input } from '@/components/base/shadcn/input';
import { Spinner } from '@/components/base/spinner';
import { useI18n } from '@/components/hooks/i18n';
import { useTenant } from '@/components/hooks/use-tenant';
import { cn } from '@/components/lib/utils';
import { hpoApi } from '@/utils/api';

import { buildTree, getPositions } from './libs/tree-build';
import { filterTree, type TreeSearchResult } from './libs/tree-search';
import TreeView, { type TreeNode } from './tree-view';

export type HpoTreeProps = {
  value?: string[];
  defaultValue?: string[];
  onChange?: (codes: string[]) => void;
  /** Bounds the height of the tree */
  className?: string;
};

const ROOT_ID = 'HP:0000118';
const NO_CODES: string[] = [];

// The root, Phenotypic abnormality, matches "abnormal" or "anomalie" and would keep the whole tree: search below it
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
 * Searchable tree of the HPO terms, checked by HPO code: a code is checked at every position of its term, and
 * checking a term leaves its children unchecked.
 */
function HpoTree({ value, defaultValue = NO_CODES, onChange, className }: HpoTreeProps) {
  const { t } = useI18n();
  const { tenant } = useTenant();
  const [uncontrolledCodes, setUncontrolledCodes] = useState(defaultValue);
  const [query, setQuery] = useState('');
  const [toggledIds, setToggledIds] = useState<string[]>();
  const { data: terms, error } = useSWR<HPOTreeTerm[]>(
    `hpo-tree-${tenant}`,
    () => hpoApi.hpoTree(tenant).then(response => response.data),
    { revalidateOnFocus: false },
  );

  const nodes = useMemo(() => (terms ? buildTree(terms, ROOT_ID) : []), [terms]);
  const positions = useMemo(() => getPositions(nodes), [nodes]);
  const rootIds = useMemo(() => positions.get(ROOT_ID) ?? NO_CODES, [positions]);
  const codes = value ?? uncontrolledCodes;
  const checkedIds = useMemo(() => codes.flatMap(code => positions.get(code) ?? []), [codes, positions]);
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

  // One position of a term toggles its code, which checks or unchecks all its positions
  const handleCheckedChange = (_ids: string[], toggled: TreeNode) => {
    const code = toggled.value;
    if (code === undefined) return;
    const nextCodes = codes.includes(code) ? codes.filter(selected => selected !== code) : [...codes, code];
    if (value === undefined) setUncontrolledCodes(nextCodes);
    onChange?.(nextCodes);
  };

  if (error) {
    return <Empty showIcon={false} size="inline" role="alert" description={t('common.hpo_tree.error')} />;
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
        placeholder={t('common.hpo_tree.search_placeholder')}
        aria-label={t('a11y.hpo_tree.search')}
        onChange={event => handleQueryChange(event.target.value)}
      />
      <p role="status" className="sr-only">
        {searchedQuery.trim() ? t('a11y.hpo_tree.results', { count: matchCount }) : ''}
      </p>
      {search.nodes.length === 0 ? (
        <Empty showIcon={false} size="inline" description={t('common.hpo_tree.no_result')} />
      ) : (
        <TreeView
          nodes={search.nodes}
          aria-label={t('a11y.hpo_tree.tree')}
          expanded={expanded}
          onExpandedChange={setToggledIds}
          checkable
          checkBehavior="independent"
          checked={checkedIds}
          onCheckedChange={handleCheckedChange}
          className={cn('rounded-md border', className)}
        />
      )}
    </div>
  );
}

export default HpoTree;
