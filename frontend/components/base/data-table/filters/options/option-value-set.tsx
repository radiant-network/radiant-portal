import type { TFunction } from 'i18next';

import type { FiltersValue } from '@/api/api';
import type { IFilterButtonItem } from '@/components/base/buttons/filter-button';

export default function getValueSetOptions(
  options: FiltersValue[],
  t: TFunction<string, undefined>,
  translationKeyPrefix: string,
): IFilterButtonItem[] {
  return options.map(option => ({
    ...option,
    label: t(`${translationKeyPrefix}.${option.key}`, option.label ?? option.key),
  }));
}
