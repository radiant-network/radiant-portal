/* eslint-disable complexity */
import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import isEqual from 'lodash/isEqual';
import { SearchIcon } from 'lucide-react';

import type { Aggregation } from '@/api/api';
import { ActionButton } from '@/components/base/buttons';
import CheckboxFilter from '@/components/base/checkboxes/checkbox-filter';
import { useFacetConfig } from '@/components/base/query-builder/facets/hooks/use-facet-config';
import { Button } from '@/components/base/shadcn/button';
import { CardContent, CardFooter } from '@/components/base/shadcn/card';
import { Input } from '@/components/base/shadcn/input';
import { Label } from '@/components/base/shadcn/label';
import { Separator } from '@/components/base/shadcn/separator';
import { Skeleton } from '@/components/base/shadcn/skeleton';
import { Switch } from '@/components/base/shadcn/switch';
import type { Aggregation as AggregationConfig } from '@/components/cores/applications-config';
import { useI18n } from '@/components/hooks/i18n';
import { formatDate } from '@/components/lib/date';
import { thousandNumberFormat } from '@/components/lib/number-format';

import {
  QBActionType,
  useQBContext,
  useQBDispatch,
  useQBHistory,
  useQBMultiselectValue,
} from '../hooks/use-query-builder';
import { useTenantGenePanels } from '../hooks/use-tenant-gene-panels';
import { TermOperators } from '../type';

import { getFacetSessionDictionary, setFacetSessionDictionary } from './libs/facet-storage';

type MultiFacetProps = {
  field: AggregationConfig;
  maxVisibleItems?: number;
};

/**
 * Wait for api Aggregation to be updated to extend aggregation and make label defined
 */
type MultiSelectAggregation = {
  key: string;
  count: number;
  label: string;
};

/**
 * Handle search through aggregates
 */
function searchOptions(search: string, aggregates: MultiSelectAggregation[]) {
  const terms = search.toLowerCase().split(/\s+/).filter(Boolean);
  return aggregates.filter(option => {
    const key = option.key.toLowerCase();
    const label = option.label.toLowerCase();
    // Helper to check if all terms appear in order in the string
    function allTermsInOrder(str: string, terms: string[]) {
      let lastIndex = 0;
      for (const term of terms) {
        const idx = str.indexOf(term, lastIndex);
        if (idx === -1) return false;
        lastIndex = idx + term.length;
      }
      return true;
    }
    return allTermsInOrder(key, terms) || allTermsInOrder(label, terms);
  });
}

/**
 * Compute visible items count
 */
function getVisibleItemsCount(itemLength: number, maxVisibleItems: number) {
  return maxVisibleItems < itemLength ? maxVisibleItems : itemLength;
}

/**
 * Sort aggregation by
 * - Selected by user
 * - Count number
 */
function sortAggregates(qbValues: string[]) {
  return (a: Aggregation, b: Aggregation) => {
    const aApplied = qbValues.includes(a.key);
    const bApplied = qbValues.includes(b.key);

    if (aApplied === bApplied) {
      return b.count! - a.count!;
    }

    return aApplied ? -1 : 1;
  };
}

/**
 * Multi select facet
 * - Allow to select multi string value
 */
export function MultiSelectFacet({ field, maxVisibleItems = 5 }: MultiFacetProps) {
  const { t, sanitize, lazyTranslate } = useI18n();
  const dictionarySwitchId = useId();
  const { appId, builderFetcher, searchAutoFocus = true } = useFacetConfig();
  const dispatch = useQBDispatch();

  const [isDictionaryEnabled, setIsDictionaryEnabled] = useState<boolean>(
    getFacetSessionDictionary({ appId, field: field.key }),
  );
  const { data: apiAggregates, isLoading } = builderFetcher({
    field: field.key,
    withDictionary: isDictionaryEnabled,
  });

  const { data: genePanels } = useTenantGenePanels({ enabled: !!field.panelCodes });

  const history = useQBHistory();
  const { activeQueryId } = useQBContext();
  const defaultItems = useQBMultiselectValue(field.key) as string[];

  const aggregates = useMemo(() => {
    const multiAggregates = (apiAggregates ?? []).map((aggregate: Aggregation) => ({
      ...aggregate,
      label: t(`common.facets.values.${field.key}.${sanitize(aggregate.key)}`, {
        defaultValue: aggregate.label ?? lazyTranslate(aggregate.key),
      }),
    })) as MultiSelectAggregation[];
    return multiAggregates.sort(sortAggregates(defaultItems));
  }, [apiAggregates, defaultItems, t]);

  const [items, setItems] = useState<MultiSelectAggregation[]>(aggregates);
  const [selectedItems, setSelectedItems] = useState<string[]>(defaultItems);
  const [searchValue, setSearchValue] = useState<string>('');
  const [visibleItemsCount, setVisibleItemsCount] = useState(
    getVisibleItemsCount((apiAggregates ?? []).length, maxVisibleItems),
  );

  /** The panels of the network change over time: tells which version the filter uses. */
  const getPanelVersion = (key: string) => {
    const panel = genePanels?.find(candidate => candidate.key === key);
    if (!panel?.version || !panel.version_date) return undefined;
    return t('common.facets.panel_version', {
      version: panel.version,
      date: formatDate(panel.version_date, t('common.date.year_month_day')),
    });
  };

  /**
   * Search function on all aggregates
   */
  const handleSearch = useCallback(
    (search: string) => {
      if (!search.trim()) {
        setItems(aggregates);
        setVisibleItemsCount(getVisibleItemsCount(aggregates.length, maxVisibleItems));
        return;
      }

      const results = searchOptions(search, aggregates);
      setItems(results);

      if (maxVisibleItems > results.length) {
        setVisibleItemsCount(results.length);
      } else if (results.length > maxVisibleItems) {
        setVisibleItemsCount(maxVisibleItems);
      }
    },
    [maxVisibleItems, aggregates],
  );

  /**
   * Save dictionary state in session
   */
  const handleOnDictionaryChecked = useCallback(() => {
    const value: boolean = !isDictionaryEnabled;
    setIsDictionaryEnabled(value);
    setFacetSessionDictionary({ appId, field: field.key, isDictionaryEnabled: value });
  }, [isDictionaryEnabled]);

  const showMore = useCallback(() => {
    setVisibleItemsCount(items.length);
  }, [items]);

  const showLess = useCallback(() => {
    setVisibleItemsCount(maxVisibleItems);
  }, [maxVisibleItems]);

  const selectAll = useCallback(() => {
    if (selectedItems.length === items.length) {
      return;
    }
    setSelectedItems(items.map(f => f.key!));
  }, [items, selectedItems]);

  const clearAllSelections = useCallback(() => {
    setSelectedItems([]); // Uncheck ALL values (including those from query builder)
  }, [field.key]);

  const unSelectAll = useCallback(() => {
    if (selectedItems.length === 0) {
      return;
    }
    clearAllSelections();
  }, [selectedItems, clearAllSelections]);

  /**
   * Update selected items list when a item checkox is checked
   */
  const handleOnItemCheckedChange = (item: Aggregation) => {
    if (selectedItems.includes(item.key ?? '')) {
      setSelectedItems(selectedItems.filter(f => f !== item.key));
      return;
    }
    setSelectedItems([...selectedItems, item.key!]);
  };

  const reset = useCallback(() => {
    clearAllSelections();
  }, [clearAllSelections]);

  const applyWithOperator = useCallback(
    (operator: TermOperators) => {
      dispatch({
        type: QBActionType.ADD_OR_UPDATE_FACET_PILL,
        payload: {
          content: {
            field: field.key,
            value: [...selectedItems],
          },
          op: operator,
        },
      });
      setSearchValue('');
    },
    [selectedItems, appId, field.key],
  );

  const apply = useCallback(() => {
    applyWithOperator(TermOperators.In);
  }, [applyWithOperator]);

  const applyNotIn = useCallback(() => {
    applyWithOperator(TermOperators.NotIn);
  }, [applyWithOperator]);

  const applySomeNotIn = useCallback(() => {
    applyWithOperator(TermOperators.In);
  }, [applyWithOperator]);

  /**
   * Initialize state when aggregates are loaded
   */
  useEffect(() => {
    if (!isLoading) {
      setItems(aggregates);
      setVisibleItemsCount(getVisibleItemsCount((apiAggregates ?? []).length, maxVisibleItems));
    }
  }, [isLoading, apiAggregates]);

  /**
   * Refresh the labels of the shown items (e.g. language switch), keeping the search and the order
   */
  useEffect(() => {
    setItems(current => {
      const labelOf = (key?: string) => aggregates.find(aggregate => aggregate.key === key)?.label;
      // Same array when no label changed, so the effect cannot loop
      if (current.every(item => (labelOf(item.key) ?? item.label) === item.label)) return current;
      return current.map(item => ({ ...item, label: labelOf(item.key) ?? item.label }));
    });
  }, [aggregates]);

  /**
   * Search value
   */
  useEffect(() => {
    handleSearch(searchValue);
  }, [searchValue]);

  /**
   * Update only when field has been changed from a remote component
   */
  useEffect(() => {
    if (history.target == field.key) {
      setItems(aggregates);
      if (!isEqual(defaultItems, selectedItems)) {
        setSelectedItems(defaultItems);
      }
    }
  }, [history.uuid]);

  /**
   * Update when active query change
   */
  useEffect(() => {
    setItems(aggregates);
    if (!isEqual(defaultItems, selectedItems)) {
      setSelectedItems(defaultItems);
    }
  }, [activeQueryId]);

  return (
    <>
      <CardContent size="sm" variant="outline">
        <Input
          data-cy={`facet-search-input-${field.key}`}
          startIcon={SearchIcon}
          size="xs"
          type="text"
          placeholder={t('common.facets.search.placeholder')}
          aria-label={t('common.facets.search.placeholder')}
          className="w-full text-xs mt-3 py-1.5 px-3 mb-4 border border-border rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500"
          onChange={e => setSearchValue(e.target.value)}
          value={searchValue}
          // eslint-disable-next-line jsx-a11y/no-autofocus -- focus moves into the facet search when the facet opens, opt-out via searchAutoFocus
          autoFocus={searchAutoFocus}
        />

        <div className="flex gap-2 items-center">
          <Button
            data-cy={`facet-select-all-${field.key}`}
            size="xs"
            onClick={() => selectAll()}
            variant="link"
            className="px-0"
          >
            {t('common.facets.buttons.all')}
          </Button>
          <Separator orientation="vertical" className="h-4" />
          <Button
            data-cy={`facet-select-none-${field.key}`}
            size="xs"
            onClick={() => unSelectAll()}
            variant="link"
            className="px-0"
          >
            {t('common.facets.buttons.none')}
          </Button>

          {field.withDictionary && (
            <>
              <div className="grow" />
              <Label htmlFor={dictionarySwitchId} className="text-xs">
                {t('common.facets.with_dictionary')}
              </Label>
              <Switch
                data-cy={`facet-dictionary-button-${field.key}`}
                id={dictionarySwitchId}
                checked={isDictionaryEnabled}
                size="sm"
                onCheckedChange={handleOnDictionaryChecked}
              />
            </>
          )}
        </div>

        <div className="max-h-[250px] overflow-auto">
          {/* Loading skeleton state */}
          {isLoading &&
            Array.from({ length: 3 }, (_, i) => (
              <div className="flex justify-between items-center py-2 space-x-2" key={`skeleton-${i}`}>
                <Skeleton className="w-full h-6 rounded" />
                <Skeleton className="h-6 w-12 rounded-md" />
              </div>
            ))}

          {/* No Result Found */}
          {!isLoading && items.length === 0 && (
            <div className="text-muted-foreground py-4">{t('common.facets.no_values_found')}</div>
          )}

          {/* Actual content */}
          {!isLoading &&
            items.length > 0 &&
            items.slice(0, visibleItemsCount).map(item => (
              <div className="gap-3 py-1.5" key={item.key}>
                <CheckboxFilter
                  dataCy={`facet-checkbox-${field.key}-${item.key}`}
                  size="xs"
                  label={item.label}
                  description={getPanelVersion(item.key)}
                  checked={selectedItems.some(f => f === item.key)}
                  count={item.count}
                  onCheckedChange={() => handleOnItemCheckedChange(item)}
                />
              </div>
            ))}
        </div>

        {!isLoading && items.length > visibleItemsCount && (
          <Button
            data-cy={`facet-show-more-${field.key}`}
            className="mt-2 px-0"
            onClick={showMore}
            size="xs"
            variant="link"
          >
            {t('common.facets.buttons.show_more', { value: thousandNumberFormat(items.length - visibleItemsCount) })}
          </Button>
        )}
        {!isLoading && visibleItemsCount > maxVisibleItems && (
          <Button
            data-cy={`facet-show-less-${field.key}`}
            className="mt-2 px-0"
            onClick={showLess}
            size="xs"
            variant="link"
          >
            {t('common.facets.buttons.show_less')}
          </Button>
        )}
      </CardContent>
      <CardFooter size="sm">
        <div className="flex align-right justify-end items-center space-x-2">
          <Button
            data-cy={`facet-clear-button-${field.key}`}
            size="2xs"
            variant="ghost"
            onClick={reset}
            disabled={selectedItems.length === 0 || isLoading}
          >
            {t('common.facets.buttons.clear')}
          </Button>
          <div className="flex space-x-2">
            <ActionButton
              dataCy={`facet-apply-button-${field.key}`}
              size="2xs"
              variant="outline"
              className="h-7"
              color="primary"
              actions={[
                {
                  id: 'some_not_in',
                  label: t('common.facets.buttons.some_not_in'),
                  onClick: applySomeNotIn,
                },
                {
                  id: 'not_in',
                  label: t('common.facets.buttons.not_in'),
                  onClick: applyNotIn,
                },
              ]}
              onDefaultAction={apply}
              disabled={isLoading}
            >
              {t('common.facets.buttons.apply')}
            </ActionButton>
          </div>
        </div>
      </CardFooter>
    </>
  );
}
