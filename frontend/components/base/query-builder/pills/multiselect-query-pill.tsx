import { useCallback } from 'react';

import { FacetComponent } from '@/components/base/query-builder/facets/facet-container';
import { QBActionType, useQBContext, useQBDispatch } from '@/components/base/query-builder/hooks/use-query-builder';
import { getAggregationByField } from '@/components/base/query-builder/libs/aggregations';
import QueryPillContainer from '@/components/base/query-builder/pills/containers/query-pill-container';
import LabelOperator from '@/components/base/query-builder/pills/operators/label-operator';
import Operator from '@/components/base/query-builder/pills/operators/operator';
import QueryPillValues from '@/components/base/query-builder/pills/values/query-pill-values';
import TenantGenePanelQueryPillValues from '@/components/base/query-builder/pills/values/tenant-gene-panel-query-pill-values';
import type { IValueFacet } from '@/components/base/query-builder/type';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/base/shadcn/popover';

type MultiSelectPillProps = {
  queryId: string;
  sqon: IValueFacet;
};

/**
 *          ┌────────────────────────┐
 * ┌───────┌──────────────────────────────────────────┐─────────────────┐
 * | [] Q1 | Loremp Ipsum = [1,2, 3 >] [X]     | 389K | [copy] [trash]  |
 * └───────└──────────────────────────────────────────┘─────────────────┘
 *          └────────────────────────┘
 */
function MultiSelectQueryPill({ queryId, sqon }: MultiSelectPillProps) {
  const { aggregations } = useQBContext();
  const aggregation = getAggregationByField(aggregations, sqon.content.field);
  const dispatch = useQBDispatch();

  const onRemovePill = useCallback(() => {
    dispatch({
      type: QBActionType.REMOVE_FACET_PILL,
      payload: sqon,
      queryId,
    });
  }, [dispatch, queryId, sqon]);

  return (
    <QueryPillContainer onRemovePill={onRemovePill}>
      <div className="flex gap-2">
        <LabelOperator field={sqon.content.field} operator={<Operator size={14} type={sqon.op} />} />
        <Popover>
          <PopoverTrigger data-cy="query-pill-value">
            {aggregation.panelCodes ? (
              <TenantGenePanelQueryPillValues sqon={sqon} clickable />
            ) : (
              <QueryPillValues sqon={sqon} clickable />
            )}
          </PopoverTrigger>
          <PopoverContent align="start" className="p-2.5" data-cy="query-pill-editor">
            <FacetComponent field={aggregation} isOpen />
          </PopoverContent>
        </Popover>
      </div>
    </QueryPillContainer>
  );
}
export default MultiSelectQueryPill;
