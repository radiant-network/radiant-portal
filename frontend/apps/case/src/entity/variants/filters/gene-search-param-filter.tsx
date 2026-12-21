import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';

import { SqonOpEnum } from '@/api/api';

import useAddFilterQuery from '../hooks/use-add-filter-query';
import { GENE_PARAM } from '../hooks/use-variant-search-params';

const SYMBOL_FIELD = 'symbol';

/** Opens the query builder on a new query filtered on the gene of the URL. Render it inside the query builder. */
function GeneSearchParamFilter() {
  const [searchParams, setSearchParams] = useSearchParams();
  const addFilterQuery = useAddFilterQuery();
  const [hasMounted, setHasMounted] = useState(false);
  const gene = searchParams.get(GENE_PARAM);

  useEffect(() => setHasMounted(true), []);

  // Waits one commit: the query builder loads the saved queries in a parent effect, which runs after this one.
  useEffect(() => {
    if (!hasMounted || !gene) return;
    addFilterQuery([{ content: { field: SYMBOL_FIELD, value: [gene] }, op: SqonOpEnum.In }]);
    setSearchParams(
      previous => {
        const next = new URLSearchParams(previous);
        next.delete(GENE_PARAM);
        return next;
      },
      { replace: true },
    );
  }, [hasMounted, gene]);

  return null;
}

export default GeneSearchParamFilter;
