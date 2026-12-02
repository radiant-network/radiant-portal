import { useI18n } from '@/components/hooks/i18n';
import { cn } from '@/components/lib/utils';

export type ThresholdBarVariant =
  | 'amber'
  | 'red'
  | 'orange'
  | 'yellow'
  | 'lime'
  | 'green'
  | 'cyan'
  | 'blue'
  | 'violet'
  | 'fuchsia'
  | 'neutral';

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
  amber: 'bg-amber/50',
  red: 'bg-red/50',
  orange: 'bg-orange/50',
  yellow: 'bg-yellow/50',
  lime: 'bg-lime/50',
  green: 'bg-green/50',
  cyan: 'bg-cyan/50',
  blue: 'bg-blue/50',
  violet: 'bg-violet/50',
  fuchsia: 'bg-fuchsia/50',
  neutral: 'bg-neutral/50',
};

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/**
 * Turns the zones into consecutive segments from min to max: sorted by `to`, clamped to the scale,
 * empty ones skipped, and the space left after the last one filled in neutral.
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
  if (from < max) segments.push({ from, to: max, variant: 'neutral' });
  return segments;
}

function ThresholdBar({ zones, label, value, min = 0, max = 100, className }: ThresholdBarProps) {
  const { t } = useI18n();
  const range = max > min ? max - min : 1;
  const hasValue = value !== undefined && value !== null && Number.isFinite(value);
  const clampedValue = hasValue ? clamp(value, min, max) : undefined;
  const percentOf = (position: number) => ((position - min) / range) * 100;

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
        };

  return (
    <div {...ariaProps} className={cn('relative h-4 w-full', !hasValue && 'opacity-50', className)}>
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
  );
}

export default ThresholdBar;
