import { useCallback, useMemo } from 'react';

import usePersistedFilters from './usePersistedFilters';

type Criterias = Record<string, { visible: boolean }>;

function usePersistedAddedFilters(storageKey: string, criterias: Criterias): [string[], (keys: string[]) => void] {
  const [stored, setStored] = usePersistedFilters(storageKey, { keys: [] as string[] });
  // Drops a retired filter or one now shown by default
  const addedFilters = useMemo(
    () => stored.keys.filter(key => criterias[key] && !criterias[key].visible),
    [stored, criterias],
  );
  const setAddedFilters = useCallback((keys: string[]) => setStored({ keys }), [setStored]);

  return [addedFilters, setAddedFilters];
}

export default usePersistedAddedFilters;
