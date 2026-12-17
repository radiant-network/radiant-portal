# Table

Data-Table and Display-Table have been build with [tanstack headless ui](https://tanstack.com/table/latest).



## Filters

`DataTableFilters` (`components/base/data-table/filters/data-table-filters.tsx`) is a controlled component: the table's filters component owns its state and passes it down.

Filters are declared in a `CRITERIAS` object. A filter with `visible: false` sits under the More button until the user adds it or it has a value.

### Keeping the filters when leaving the page

Two hooks save the filter row in `localStorage`, each under its own key:

- `usePersistedFilters` keeps the selected values.
- `usePersistedAddedFilters` keeps the filters added from More, even with no value. It ignores a stored filter that was removed from `CRITERIAS` or is now shown by default.

```tsx
export const ADDED_FILTERS_STORAGE_KEY = 'case-exploration-added-filters';

const [changedFilterButtons, setChangedFilterButtons] = usePersistedAddedFilters(ADDED_FILTERS_STORAGE_KEY, CRITERIAS);
const [filters, setFilters] = usePersistedFilters<StringArrayRecord>('case-exploration-filters', { ...FILTER_DEFAULTS });
```

Clear restores `FILTER_DEFAULTS` and empties the added filters. Both are saved, so the cleared filters don't come back.

The storage is per browser, not per user.

The case list, the patient list and the uninterpreted cases use both hooks.



## Creating and managing cells

Beside some specific case, a cell should been create inside `components/base/data-table/cells`. The goal of this approach is to prioritize re-usability.

If a cell is dependent to application specific component, it should be placed inside `apps/{application}/src/components/{feature}/cells`

e.g. `InterpretationCell` needs `InterpretationDialog` to works, a component unique to case-entity/variant-tab. 



## Always add an attraction layer when using a basic component

If the cell is only a basic component, you should still create an cell component equivalent to manage the `EmptyCell` state or state specific related to the table. 

```typescript
// affected-status-badge-cell.tsx
import AffectedStatusBadge, { AffectedStatusBadgeProps } from '../../badges/affected-status-badge';
import EmptyCell from './empty-cell';

function AffectedStatusCell({ status, ...props }: AffectedStatusBadgeProps) {
  if (!status) return <EmptyCell />;
  return <AffectedStatusBadge status={status} {...props} />;
}

export default AffectedStatusCell;

// affected-status-badge.tsx
import AffectedStatusBadge, { AffectedStatusBadgeProps } from '../../badges/affected-status-badge';
import EmptyCell from './empty-cell';

function AffectedStatusCell({ status, ...props }: AffectedStatusBadgeProps) {
  if (!status) return <EmptyCell />;
  return <AffectedStatusBadge status={status} {...props} />;
}

export default AffectedStatusCell;

```



### Storybook

Every new shared cell gets its own story in `frontend/components/stories/table/cells/`, or a `.browser.test.tsx` next
to the cell when it has behaviour. The goal is always to prioritize re-usability.

See [Storybook Documentation](./storybook.md)