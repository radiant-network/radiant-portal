import type { TFunction } from 'i18next';

import ShapeTriangleDownIcon from '@/components/base/icons/shape-triangle-down-icon';
import { IndicatorVariants } from '@/components/base/shadcn/indicator';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/base/shadcn/tooltip';
import { useI18n } from '@/components/hooks/i18n';
import { cn } from '@/components/lib/utils';

export const GQ_LOW_THRESHOLD = 20;
export const GQ_HIGH_THRESHOLD = 40;

export type GenotypeQualityLevel = 'high' | 'moderate' | 'low';

export function getGenotypeQualityLevel(value: number): GenotypeQualityLevel {
  if (value < GQ_LOW_THRESHOLD) return 'low';
  if (value < GQ_HIGH_THRESHOLD) return 'moderate';
  return 'high';
}

export function getGenotypeQualityTooltip(value: number, t: TFunction<string, undefined>) {
  const level = getGenotypeQualityLevel(Math.round(value));
  return t('common.genotype_quality.tooltip', { level: t(`common.genotype_quality.levels.${level}`) });
}

type GenotypeQualityIndicatorProps = {
  value: number;
  /** Inline adds the label in muted text, e.g. after a sample id */
  variant?: 'table' | 'inline';
  /** False inside a container hidden from assistive technologies */
  isFocusable?: boolean;
  className?: string;
};

function GenotypeQualityIndicator({
  value,
  variant = 'table',
  isFocusable = true,
  className,
}: GenotypeQualityIndicatorProps) {
  const { t } = useI18n();
  const rounded = Math.round(value);
  const level = getGenotypeQualityLevel(rounded);
  const tooltip = getGenotypeQualityTooltip(value, t);
  const text = variant === 'inline' ? `${t('common.genotype_quality.label')} ${rounded}` : String(rounded);
  const triangleClassName = IndicatorVariants({ variant: level === 'low' ? 'red' : 'grey' }).base({ size: 'sm' });

  return (
    <Tooltip>
      <TooltipTrigger
        data-level={level}
        className={cn(
          'inline-flex items-center gap-1',
          variant === 'inline' ? 'text-xs' : 'text-sm',
          {
            'text-muted-foreground': variant === 'inline' && level !== 'low',
            'text-destructive font-semibold': level === 'low',
          },
          className,
        )}
        tabIndex={isFocusable ? undefined : -1}
      >
        {level !== 'high' && <ShapeTriangleDownIcon aria-hidden className={triangleClassName} />}
        {text}
        <span className="sr-only">{tooltip}</span>
      </TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  );
}

export default GenotypeQualityIndicator;
