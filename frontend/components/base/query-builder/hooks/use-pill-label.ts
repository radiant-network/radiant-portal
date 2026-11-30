import { useI18n } from '@/components/hooks/i18n';

import { findAggregationByField } from '../libs/aggregations';

import { useQBAggregations } from './use-query-builder';

export function usePillLabel(field: string) {
  const { t, lazyTranslate } = useI18n();
  const aggregation = findAggregationByField(useQBAggregations(), field);
  const translationKey = aggregation?.translation_key ?? field;
  const label = t(`common.facets.labels.${translationKey}`, { defaultValue: lazyTranslate(field) });

  if (!aggregation?.badge) return label;

  const badge = t(`common.facets.badge_${aggregation.badge}`, { defaultValue: aggregation.badge });
  return `${label} (${badge})`;
}
