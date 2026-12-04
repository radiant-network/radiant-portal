import type { ReactNode } from 'react';

import { useI18n } from '@/components/hooks/i18n';
import { cn } from '@/components/lib/utils';

export const THRESHOLD_BAR_VARIANTS = ['red', 'amber', 'emerald', 'blue', 'fuchsia', 'grey'] as const;

export type ThresholdBarVariant = (typeof THRESHOLD_BAR_VARIANTS)[number];

export type ThresholdBarZone = { to: number; variant: ThresholdBarVariant };

type ThresholdBarSegment = { from: number; to: number; variant: ThresholdBarVariant };

export type ThresholdBarProps = {
  zones: ThresholdBarZone[];
  label: string;
  value?: number | null;
  min?: number;
  max?: number;
  showScale?: boolean;
  ticks?: number[];
  showValue?: boolean;
  formatValue?: (value: number) => string;
  /** Replaces the formatted text above the marker, e.g. with a badge */
  renderValue?: (value: number) => ReactNode;
  className?: string;
};

const ZONE_CLASSES: Record<ThresholdBarVariant, string> = {
  red: 'bg-threshold-red/80',
  amber: 'bg-threshold-amber/80',
  emerald: 'bg-threshold-emerald/80',
  blue: 'bg-threshold-blue/80',
  fuchsia: 'bg-threshold-fuchsia/80',
  grey: 'bg-threshold-grey/80',
};

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/**
 * Turns the zones into consecutive segments from min to max: sorted by `to`, clamped to the scale,
 * empty ones skipped, and the space left after the last one filled in grey.
 */
export function getThresholdBarSegments(zones: ThresholdBarZone[], min: number, max: number): ThresholdBarSegment[] {
  const segments: ThresholdBarSegment[] = [];
  let from = min;
  for (const { to, variant } of [...zones].sort((a, b) => a.to - b.to)) {
    const end = clamp(to, min, max);
    if (end > from) {
      segments.push({ from, to: end, variant });
      from = end;
    }
  }
  if (from < max) segments.push({ from, to: max, variant: 'grey' });
  return segments;
}

/** Ticks strictly inside the scale, sorted and without duplicates: min and max have their own labels. */
export function getThresholdBarTicks(ticks: number[], min: number, max: number): number[] {
  return [...new Set(ticks)].filter(tick => tick > min && tick < max).sort((a, b) => a - b);
}

type AriaPropsParams = Pick<ThresholdBarProps, 'label' | 'value'> & {
  t: ReturnType<typeof useI18n>['t'];
  min: number;
  max: number;
  clampedValue?: number;
};

function getAriaProps({ t, label, value, min, max, clampedValue }: AriaPropsParams) {
  // A meter requires a value: without one, the bar is a labelled image
  if (clampedValue === undefined || value === undefined || value === null) {
    return { role: 'img', 'aria-label': t('a11y.threshold_bar.no_value', { label }) };
  }

  let valueText: string | undefined;
  if (value > max) valueText = t('a11y.threshold_bar.above_scale', { value });
  if (value < min) valueText = t('a11y.threshold_bar.below_scale', { value });

  return {
    role: 'meter',
    'aria-label': label,
    'aria-valuemin': min,
    'aria-valuemax': max,
    'aria-valuenow': clampedValue,
    'aria-valuetext': valueText,
  };
}

function ThresholdBar({
  zones,
  label,
  value,
  min = 0,
  max = 100,
  showScale = false,
  ticks = [],
  showValue = false,
  formatValue = String,
  renderValue,
  className,
}: ThresholdBarProps) {
  const { t } = useI18n();
  const range = max > min ? max - min : 1;
  const hasValue = value !== undefined && value !== null && Number.isFinite(value);
  const clampedValue = hasValue ? clamp(value, min, max) : undefined;
  const percentOf = (position: number) => ((position - min) / range) * 100;
  const isAboveScale = hasValue && value > max;
  const isBelowScale = hasValue && value < min;
  const hasScale = showScale || ticks.length > 0;
  const ariaProps = getAriaProps({ t, label, value, min, max, clampedValue });

  return (
    <div {...ariaProps} className={cn('w-full', !hasValue && 'opacity-50', className)}>
      {showValue && (
        <ThresholdBarValue
          value={value}
          clampedValue={clampedValue}
          formatValue={formatValue}
          renderValue={renderValue}
          percentOf={percentOf}
        />
      )}
      <div className="relative h-5.5">
        {clampedValue !== undefined && (isAboveScale || isBelowScale) && (
          <svg
            data-slot="threshold-bar-out-of-scale"
            aria-hidden
            viewBox="0 0 12 6"
            className="absolute top-0 h-1.5 w-3 -translate-x-1/2 fill-threshold-red"
            style={{ left: `${percentOf(clampedValue)}%` }}
          >
            <path d="M0 0H12L6 6Z" />
          </svg>
        )}
        <div className="absolute inset-x-0 bottom-0 h-4">
          <div className="absolute inset-x-0 top-1/2 flex h-2 -translate-y-1/2 overflow-hidden rounded-full">
            {getThresholdBarSegments(zones, min, max).map(segment => (
              <div
                key={`${segment.from}-${segment.to}`}
                data-slot="threshold-bar-zone"
                data-variant={segment.variant}
                className={ZONE_CLASSES[segment.variant]}
                style={{ width: `${((segment.to - segment.from) / range) * 100}%` }}
              />
            ))}
          </div>
          {clampedValue !== undefined && (
            <div
              data-slot="threshold-bar-marker"
              className="absolute top-0 h-4 w-0.5 -translate-x-1/2 rounded-full bg-foreground"
              style={{ left: `${percentOf(clampedValue)}%` }}
            />
          )}
        </div>
      </div>
      {hasScale && (
        <ThresholdBarScale min={min} max={max} ticks={ticks} formatValue={formatValue} percentOf={percentOf} />
      )}
    </div>
  );
}

type ThresholdBarValueProps = Pick<ThresholdBarProps, 'value' | 'renderValue'> &
  Required<Pick<ThresholdBarProps, 'formatValue'>> & {
    clampedValue?: number;
    percentOf: (position: number) => number;
  };

/** The real value above the marker (or above the triangle when out of scale); the height is kept without a value. */
function ThresholdBarValue({ value, clampedValue, formatValue, renderValue, percentOf }: ThresholdBarValueProps) {
  const position = clampedValue === undefined ? undefined : percentOf(clampedValue);
  return (
    // A rendered value, such as a badge, is taller than the text
    <div aria-hidden className={cn('relative text-xs font-medium text-foreground', renderValue ? 'h-5' : 'h-4')}>
      {position !== undefined && value !== undefined && value !== null && (
        <span
          data-slot="threshold-bar-value"
          className="absolute bottom-0 -translate-x-1/2 whitespace-nowrap"
          style={{ left: `${position}%` }}
        >
          {renderValue ? renderValue(value) : formatValue(value)}
        </span>
      )}
    </div>
  );
}

type ThresholdBarScaleProps = Required<Pick<ThresholdBarProps, 'min' | 'max' | 'ticks' | 'formatValue'>> & {
  percentOf: (position: number) => number;
};

function ThresholdBarScale({ min, max, ticks, formatValue, percentOf }: ThresholdBarScaleProps) {
  return (
    <div data-slot="threshold-bar-scale" aria-hidden className="relative h-5 text-xs text-muted-foreground">
      <span className="absolute left-0 top-1">{formatValue(min)}</span>
      {getThresholdBarTicks(ticks, min, max).map(tick => (
        <div
          key={tick}
          data-slot="threshold-bar-tick"
          className="absolute top-0 -translate-x-1/2 flex flex-col items-center"
          style={{ left: `${percentOf(tick)}%` }}
        >
          <span className="h-1 w-px bg-muted-foreground" />
          <span>{formatValue(tick)}</span>
        </div>
      ))}
      <span className="absolute right-0 top-1">{formatValue(max)}</span>
    </div>
  );
}

export default ThresholdBar;
