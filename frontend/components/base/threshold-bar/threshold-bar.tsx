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

function ThresholdBar({ zones, label, value, min = 0, max = 100, className }: ThresholdBarProps) {
  const { t } = useI18n();
  const range = max > min ? max - min : 1;
  const hasValue = value !== undefined && value !== null && Number.isFinite(value);
  const clampedValue = hasValue ? clamp(value, min, max) : undefined;
  const percentOf = (position: number) => ((position - min) / range) * 100;
  const isAboveScale = hasValue && value > max;
  const isBelowScale = hasValue && value < min;

  let valueText: string | undefined;
  if (isAboveScale) valueText = t('a11y.threshold_bar.above_scale', { value });
  if (isBelowScale) valueText = t('a11y.threshold_bar.below_scale', { value });

  // A meter requires a value: without one, the bar is a labelled image
  const ariaProps =
    clampedValue === undefined
      ? { role: 'img', 'aria-label': t('a11y.threshold_bar.no_value', { label }) }
      : {
          role: 'meter',
          'aria-label': label,
          'aria-valuemin': min,
          'aria-valuemax': max,
          'aria-valuenow': clampedValue,
          'aria-valuetext': valueText,
        };

  return (
    <div {...ariaProps} className={cn('relative h-5.5 w-full', !hasValue && 'opacity-50', className)}>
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
  );
}

export default ThresholdBar;
