import type { ReactNode } from 'react';

import { usePillLabel } from '../../hooks/use-pill-label';
import { useQBSettings } from '../../hooks/use-query-builder';

type LabelOperatorQueryPillProps = {
  field: string;
  operator: ReactNode;
};

/**
 * Label for a pill
 *
 * The label must match the facet title, so it is resolved from the aggregation's
 * `translation_key` (like the facet does), not the raw sqon field key.
 *
 *          ┌────────────┐                   ┌─────┐
 * ┌───────┌───────────────────────────────────────────────────────────┐─────────────────┐
 * | [] Q1 | Loremp Ipsum = [1,2, 3 >][X] and Ipsum < 60[x]     | 389K | [copy] [trash]  |
 * └───────└───────────────────────────────────────────────────────────┘─────────────────┘
 *          └────────────┘                   └─────┘
 */
function LabelOperator({ field, operator }: LabelOperatorQueryPillProps) {
  const { labelsEnabled } = useQBSettings();
  const label = usePillLabel(field);

  if (!labelsEnabled) return null;

  return (
    <div className="flex items-center">
      <span className="ml-1 mr-0.5 text-xs font-medium">{label}</span>
      <span className="ml-1 mr-0.5">{operator}</span>
    </div>
  );
}
export default LabelOperator;
