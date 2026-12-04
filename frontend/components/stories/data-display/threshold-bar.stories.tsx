import type { Meta, StoryObj } from '@storybook/react-vite';
import { TriangleAlertIcon } from 'lucide-react';
import { expect, within } from 'storybook/test';

import { Badge } from '@/components/base/shadcn/badge';
import ThresholdBar, {
  type ThresholdBarProps,
  type ThresholdBarZone,
} from '@/components/base/threshold-bar/threshold-bar';

import { StoryLabel, StorySection, StoryShowcase } from '../story-section';

type Example = Pick<
  ThresholdBarProps,
  'label' | 'value' | 'showScale' | 'ticks' | 'showValue' | 'formatValue' | 'renderValue'
> & {
  id: string;
  zones: ThresholdBarZone[];
};

const EXAMPLES: Example[] = [
  {
    id: 'red-emerald',
    label: 'Red / emerald',
    value: 80,
    zones: [
      { to: 50, variant: 'red' },
      { to: 100, variant: 'emerald' },
    ],
  },
  {
    id: 'amber-emerald',
    label: 'Amber / emerald',
    value: 60,
    zones: [
      { to: 50, variant: 'amber' },
      { to: 100, variant: 'emerald' },
    ],
  },
  {
    id: 'emerald-amber',
    label: 'Emerald / amber (lower is better)',
    value: 25,
    zones: [
      { to: 63, variant: 'emerald' },
      { to: 100, variant: 'amber' },
    ],
  },
  {
    id: 'red-grey-emerald',
    label: 'Red / grey / emerald',
    value: 75,
    zones: [
      { to: 30, variant: 'red' },
      { to: 50, variant: 'grey' },
      { to: 100, variant: 'emerald' },
    ],
  },
  {
    id: 'out-of-scale',
    label: 'Value out of scale (150 on 0–100)',
    value: 150,
    zones: [
      { to: 50, variant: 'red' },
      { to: 100, variant: 'emerald' },
    ],
  },
  {
    id: 'below-scale',
    label: 'Value below scale (-20 on 0–100)',
    value: -20,
    zones: [
      { to: 50, variant: 'red' },
      { to: 100, variant: 'emerald' },
    ],
  },
  {
    id: 'no-value',
    label: 'No value',
    zones: [
      { to: 50, variant: 'red' },
      { to: 100, variant: 'emerald' },
    ],
  },
  {
    id: 'unsorted-incomplete',
    label: 'Unsorted and incomplete zones',
    value: 40,
    zones: [
      { to: 70, variant: 'emerald' },
      { to: 20, variant: 'red' },
    ],
  },
];

// The examples from this index on are the edge cases, shown in their own column
const EDGE_CASES_START = 4;

const SCALE_EXAMPLES: Example[] = [
  {
    id: 'scale-min-max',
    label: 'Min and max',
    value: 80,
    showScale: true,
    zones: [
      { to: 50, variant: 'red' },
      { to: 100, variant: 'emerald' },
    ],
  },
  {
    id: 'scale-ticks',
    label: 'Ticks at the thresholds, in %',
    value: 75,
    ticks: [30, 50],
    formatValue: value => `${value} %`,
    zones: [
      { to: 30, variant: 'red' },
      { to: 50, variant: 'grey' },
      { to: 100, variant: 'emerald' },
    ],
  },
  {
    id: 'scale-every-25',
    label: 'Ticks every 25',
    value: 60,
    ticks: [25, 50, 75],
    zones: [
      { to: 50, variant: 'amber' },
      { to: 100, variant: 'emerald' },
    ],
  },
];

const VALUE_EXAMPLES: Example[] = [
  {
    id: 'value-normal',
    label: 'Normal value',
    value: 72,
    showValue: true,
    zones: [
      { to: 50, variant: 'red' },
      { to: 100, variant: 'emerald' },
    ],
  },
  {
    id: 'value-above-scale',
    label: 'Value above the scale',
    value: 150,
    showValue: true,
    zones: [
      { to: 50, variant: 'red' },
      { to: 100, variant: 'emerald' },
    ],
  },
  {
    id: 'value-with-scale',
    label: 'Value with scale',
    value: 75,
    showValue: true,
    ticks: [30, 50],
    formatValue: value => `${value} %`,
    zones: [
      { to: 30, variant: 'red' },
      { to: 50, variant: 'grey' },
      { to: 100, variant: 'emerald' },
    ],
  },
  {
    id: 'value-custom',
    label: 'Custom value',
    value: 40,
    showValue: true,
    renderValue: value => (
      <Badge variant="amber">
        <TriangleAlertIcon />
        {`${value} %`}
      </Badge>
    ),
    zones: [
      { to: 50, variant: 'amber' },
      { to: 100, variant: 'emerald' },
    ],
  },
];

function renderExamples(examples: Example[]) {
  return (
    <div className="flex w-56 flex-col gap-4">
      {examples.map(({ id, ...example }) => (
        <div key={id} className="flex flex-col gap-1">
          <StoryLabel>{example.label}</StoryLabel>
          <ThresholdBar {...example} />
        </div>
      ))}
    </div>
  );
}

const meta = {
  title: 'Components/Threshold Bar',
  component: ThresholdBar,
  tags: ['vitest'],
  args: { label: 'Sequencing quality', value: 80, zones: EXAMPLES[0].zones },
} satisfies Meta<typeof ThresholdBar>;

export default meta;

type Story = StoryObj<typeof meta>;

const zonesOf = (meter: HTMLElement) =>
  Array.from(meter.querySelectorAll<HTMLElement>('[data-slot="threshold-bar-zone"]')).map(zone => [
    zone.dataset.variant,
    zone.style.width,
  ]);
const markerOf = (meter: HTMLElement) => meter.querySelector<HTMLElement>('[data-slot="threshold-bar-marker"]');
const outOfScaleOf = (meter: HTMLElement) =>
  meter.querySelector<SVGElement>('[data-slot="threshold-bar-out-of-scale"]');
const valueOf = (meter: HTMLElement) => meter.querySelector<HTMLElement>('[data-slot="threshold-bar-value"]');

export const Default: Story = {
  render: () => (
    <StoryShowcase direction="row">
      <StorySection title="Threshold bar" description="Zones split by thresholds, and a marker at the measured value.">
        {renderExamples(EXAMPLES.slice(0, EDGE_CASES_START))}
      </StorySection>
      <StorySection title="Edge cases" description="Out of scale, no value, imperfect zones.">
        {renderExamples(EXAMPLES.slice(EDGE_CASES_START))}
      </StorySection>
      <StorySection title="With scale" description="Min and max under the bar, and optional ticks.">
        {renderExamples(SCALE_EXAMPLES)}
      </StorySection>
      <StorySection
        title="With value"
        description="The measured value above the marker, as text or rendered (e.g. a badge)."
      >
        {renderExamples(VALUE_EXAMPLES)}
      </StorySection>
    </StoryShowcase>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const meter = (name: string) => canvas.getByRole('meter', { name });

    const redEmerald = meter('Red / emerald');
    await expect(zonesOf(redEmerald)).toEqual([
      ['red', '50%'],
      ['emerald', '50%'],
    ]);
    await expect(redEmerald).toHaveAttribute('aria-valuemin', '0');
    await expect(redEmerald).toHaveAttribute('aria-valuemax', '100');
    await expect(redEmerald).toHaveAttribute('aria-valuenow', '80');
    await expect(redEmerald).not.toHaveAttribute('aria-valuetext');
    await expect(markerOf(redEmerald)?.style.left).toBe('80%');
    await expect(outOfScaleOf(redEmerald)).toBeNull();

    await expect(zonesOf(meter('Emerald / amber (lower is better)'))).toEqual([
      ['emerald', '63%'],
      ['amber', '37%'],
    ]);

    const threeZones = meter('Red / grey / emerald');
    await expect(zonesOf(threeZones)).toEqual([
      ['red', '30%'],
      ['grey', '20%'],
      ['emerald', '50%'],
    ]);
    await expect(markerOf(threeZones)?.style.left).toBe('75%');

    // A value out of scale sits at the edge, flagged by a triangle and its real value
    const outOfScale = meter('Value out of scale (150 on 0–100)');
    await expect(outOfScale).toHaveAttribute('aria-valuenow', '100');
    await expect(outOfScale).toHaveAttribute('aria-valuetext', '150, above the scale');
    await expect(markerOf(outOfScale)?.style.left).toBe('100%');
    await expect(outOfScaleOf(outOfScale)?.style.left).toBe('100%');

    const belowScale = meter('Value below scale (-20 on 0–100)');
    await expect(belowScale).toHaveAttribute('aria-valuenow', '0');
    await expect(belowScale).toHaveAttribute('aria-valuetext', '-20, below the scale');
    await expect(markerOf(belowScale)?.style.left).toBe('0%');
    await expect(outOfScaleOf(belowScale)?.style.left).toBe('0%');

    // Without a value, the bar is a labelled image: a meter requires a value
    const noValue = canvas.getByRole('img', { name: 'No value: no value' });
    await expect(noValue).not.toHaveAttribute('aria-valuenow');
    await expect(markerOf(noValue)).toBeNull();
    await expect(noValue).toHaveClass('opacity-50');

    await expect(zonesOf(meter('Unsorted and incomplete zones'))).toEqual([
      ['red', '20%'],
      ['emerald', '50%'],
      ['grey', '30%'],
    ]);

    // The scale is off by default, and hidden from screen readers when shown
    await expect(redEmerald.querySelector('[data-slot="threshold-bar-scale"]')).toBeNull();

    const minMax = meter('Min and max').querySelector<HTMLElement>('[data-slot="threshold-bar-scale"]')!;
    await expect(minMax).toHaveAttribute('aria-hidden', 'true');
    await expect(minMax).toHaveTextContent(/^0100$/);

    const withTicks = meter('Ticks at the thresholds, in %');
    const ticks = Array.from(withTicks.querySelectorAll<HTMLElement>('[data-slot="threshold-bar-tick"]'));
    await expect(ticks.map(tick => [tick.textContent, tick.style.left])).toEqual([
      ['30 %', '30%'],
      ['50 %', '50%'],
    ]);
    await expect(withTicks.querySelector('[data-slot="threshold-bar-scale"]')).toHaveTextContent(/^0 %.*100 %$/);

    const everyTwentyFive = meter('Ticks every 25');
    const everyTwentyFiveTicks = everyTwentyFive.querySelectorAll<HTMLElement>('[data-slot="threshold-bar-tick"]');
    await expect(Array.from(everyTwentyFiveTicks).map(tick => [tick.textContent, tick.style.left])).toEqual([
      ['25', '25%'],
      ['50', '50%'],
      ['75', '75%'],
    ]);

    // The value is off by default; shown, it is centered on the marker, even at the edges
    await expect(valueOf(redEmerald)).toBeNull();

    const normalValue = valueOf(meter('Normal value'))!;
    await expect(normalValue).toHaveTextContent('72');
    await expect(normalValue.style.left).toBe('72%');
    await expect(normalValue).toHaveClass('-translate-x-1/2');
    await expect(normalValue.parentElement).toHaveAttribute('aria-hidden', 'true');

    const aboveScale = meter('Value above the scale');
    const aboveScaleValue = valueOf(aboveScale)!;
    await expect(aboveScaleValue).toHaveTextContent('150');
    await expect(aboveScaleValue.style.left).toBe('100%');
    await expect(aboveScaleValue).toHaveClass('-translate-x-1/2');
    await expect(outOfScaleOf(aboveScale)?.style.left).toBe('100%');

    const valueWithScale = meter('Value with scale');
    await expect(valueOf(valueWithScale)).toHaveTextContent('75 %');
    await expect(valueOf(valueWithScale)?.style.left).toBe('75%');
    await expect(valueWithScale.querySelector('[data-slot="threshold-bar-scale"]')).toHaveTextContent(/^0 %.*100 %$/);

    // A rendered value replaces the formatted text, still centered on the marker
    const customValue = valueOf(meter('Custom value'))!;
    await expect(customValue).toHaveTextContent('40 %');
    await expect(customValue.style.left).toBe('40%');
    await expect(customValue.querySelector('svg')).not.toBeNull();
  },
};
