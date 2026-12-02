import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';

import ThresholdBar, { type ThresholdBarZone } from '@/components/base/threshold-bar/threshold-bar';

import { StoryLabel, StorySection } from '../story-section';

type Example = { id: string; label: string; value?: number; zones: ThresholdBarZone[] };

const EXAMPLES: Example[] = [
  {
    id: 'red-green',
    label: 'Red / green',
    value: 80,
    zones: [
      { to: 50, variant: 'red' },
      { to: 100, variant: 'green' },
    ],
  },
  {
    id: 'yellow-green',
    label: 'Yellow / green',
    value: 60,
    zones: [
      { to: 50, variant: 'yellow' },
      { to: 100, variant: 'green' },
    ],
  },
  {
    id: 'green-yellow',
    label: 'Green / yellow (lower is better)',
    value: 25,
    zones: [
      { to: 63, variant: 'green' },
      { to: 100, variant: 'yellow' },
    ],
  },
  {
    id: 'red-neutral-green',
    label: 'Red / neutral / green',
    value: 75,
    zones: [
      { to: 30, variant: 'red' },
      { to: 50, variant: 'neutral' },
      { to: 100, variant: 'green' },
    ],
  },
  {
    id: 'out-of-scale',
    label: 'Value out of scale (150 on 0–100)',
    value: 150,
    zones: [
      { to: 50, variant: 'red' },
      { to: 100, variant: 'green' },
    ],
  },
  {
    id: 'no-value',
    label: 'No value',
    zones: [
      { to: 50, variant: 'red' },
      { to: 100, variant: 'green' },
    ],
  },
  {
    id: 'unsorted-incomplete',
    label: 'Unsorted and incomplete zones',
    value: 40,
    zones: [
      { to: 70, variant: 'green' },
      { to: 20, variant: 'red' },
    ],
  },
];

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

export const Default: Story = {
  render: () => (
    <StorySection title="Threshold bar" description="Zones split by thresholds, and a marker at the measured value.">
      <div className="flex w-56 flex-col gap-4">
        {EXAMPLES.map(({ id, label, value, zones }) => (
          <div key={id} className="flex flex-col gap-1">
            <StoryLabel>{label}</StoryLabel>
            <ThresholdBar label={label} value={value} zones={zones} />
          </div>
        ))}
      </div>
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const meter = (name: string) => canvas.getByRole('meter', { name });

    const redGreen = meter('Red / green');
    await expect(zonesOf(redGreen)).toEqual([
      ['red', '50%'],
      ['green', '50%'],
    ]);
    await expect(redGreen).toHaveAttribute('aria-valuemin', '0');
    await expect(redGreen).toHaveAttribute('aria-valuemax', '100');
    await expect(redGreen).toHaveAttribute('aria-valuenow', '80');
    await expect(markerOf(redGreen)?.style.left).toBe('80%');

    await expect(zonesOf(meter('Green / yellow (lower is better)'))).toEqual([
      ['green', '63%'],
      ['yellow', '37%'],
    ]);

    const threeZones = meter('Red / neutral / green');
    await expect(zonesOf(threeZones)).toEqual([
      ['red', '30%'],
      ['neutral', '20%'],
      ['green', '50%'],
    ]);
    await expect(markerOf(threeZones)?.style.left).toBe('75%');

    // A value out of scale sits at the edge
    const outOfScale = meter('Value out of scale (150 on 0–100)');
    await expect(outOfScale).toHaveAttribute('aria-valuenow', '100');
    await expect(markerOf(outOfScale)?.style.left).toBe('100%');

    // Without a value, the bar is a labelled image: a meter requires a value
    const noValue = canvas.getByRole('img', { name: 'No value: no value' });
    await expect(noValue).not.toHaveAttribute('aria-valuenow');
    await expect(markerOf(noValue)).toBeNull();
    await expect(noValue).toHaveClass('opacity-50');

    await expect(zonesOf(meter('Unsorted and incomplete zones'))).toEqual([
      ['red', '20%'],
      ['green', '50%'],
      ['neutral', '30%'],
    ]);
  },
};
