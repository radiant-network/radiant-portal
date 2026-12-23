import { useCallback } from 'react';

import { QBActionType, useQBContext, useQBDispatch } from '@/components/base/query-builder/hooks/use-query-builder';
import type { IValueFacet } from '@/components/base/query-builder/type';

/** Adds the pills to a new query, or to the empty query when there is one, and makes it the active query. */
function useAddFilterQuery() {
  const { sqons } = useQBContext();
  const dispatch = useQBDispatch();

  return useCallback(
    (pills: IValueFacet[]) => {
      // ADD_QUERY is a no-op when an empty query already exists, so reuse it.
      const emptyQuery = sqons.find(sqon => sqon.content.length === 0);
      if (emptyQuery) {
        dispatch({ type: QBActionType.SET_ACTIVE_QUERY, payload: { id: emptyQuery.id } });
      } else {
        dispatch({ type: QBActionType.ADD_QUERY });
      }
      pills.forEach(pill => dispatch({ type: QBActionType.ADD_OR_UPDATE_FACET_PILL, payload: pill }));
    },
    [sqons, dispatch],
  );
}

export default useAddFilterQuery;
