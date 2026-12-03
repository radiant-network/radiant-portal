import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';

import ThresholdBar, { type ThresholdBarZone } from '@/components/base/threshold-bar/threshold-bar';

import { StoryLabel, StorySection, StoryShowcase } from '../story-section';

type Example = { id: string; label: string; value?: number; zones: ThresholdBarZone[] };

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

function renderExamples(examples: Example[]) {
  return (
    <div className="flex w-56 flex-col gap-4">
      {examples.map(({ id, label, value, zones }) => (
        <div key={id} className="flex flex-col gap-1">
          <StoryLabel>{label}</StoryLabel>
          <ThresholdBar label={label} value={value} zones={zones} />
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

export const Default: Story = {
  render: () => (
    <StoryShowcase direction="row">
      <StorySection title="Threshold bar" description="Zones split by thresholds, and a marker at the measured value.">
        {renderExamples(EXAMPLES.slice(0, EDGE_CASES_START))}
      </StorySection>
      <StorySection title="Edge cases" description="Out of scale, no value, imperfect zones.">
        {renderExamples(EXAMPLES.slice(EDGE_CASES_START))}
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
  },
};
