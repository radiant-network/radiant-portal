import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';

import GenotypeQualityIndicator, {
  GQ_HIGH_THRESHOLD,
  GQ_LOW_THRESHOLD,
} from '@/components/base/indicators/genotype-quality-indicator';

import { StoryLabel, StorySection, StoryShowcase } from '../story-section';

const EXAMPLES = [
  { level: 'High', range: `≥ ${GQ_HIGH_THRESHOLD}`, value: 99 },
  { level: 'Moderate', range: `${GQ_LOW_THRESHOLD}–${GQ_HIGH_THRESHOLD - 1}`, value: 35 },
  { level: 'Low', range: `< ${GQ_LOW_THRESHOLD}`, value: 12 },
];

const VARIANTS = [
  { variant: 'table', title: 'Table', description: 'The value alone, e.g. in a table cell.' },
  { variant: 'inline', title: 'Inline', description: 'With its label in muted text, e.g. after a sample id.' },
] as const;

const triggersOf = (canvasElement: HTMLElement) =>
  Array.from(canvasElement.querySelectorAll<HTMLElement>('[data-slot="tooltip-trigger"]'));

const expectTooltip = async (trigger: HTMLElement, text: string) => {
  await userEvent.hover(trigger);
  await expect(await within(document.body).findByRole('tooltip')).toHaveTextContent(text);
  await userEvent.unhover(trigger);
};

const meta = {
  title: 'Features/Indicators/Genotype Quality Indicator',
  component: GenotypeQualityIndicator,
  tags: ['vitest'],
  args: { value: 99 },
} satisfies Meta<typeof GenotypeQualityIndicator>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <StoryShowcase>
      {VARIANTS.map(({ variant, title, description }) => (
        <StorySection key={variant} title={title} description={description}>
          <div className="flex gap-8">
            {EXAMPLES.map(({ level, range, value }) => (
              <div key={level} className="flex flex-col gap-1">
                <StoryLabel>{level}</StoryLabel>
                <span className="text-xs text-muted-foreground">{range}</span>
                <GenotypeQualityIndicator value={value} variant={variant} />
              </div>
            ))}
          </div>
        </StorySection>
      ))}
      <StorySection title="Rounded" description="A whole number, with no decimals.">
        <GenotypeQualityIndicator value={92.6} />
      </StorySection>
    </StoryShowcase>
  ),
  play: async ({ canvasElement }) => {
    const [high, moderate, low, inlineHigh, inlineModerate, inlineLow, rounded] = triggersOf(canvasElement);

    // High has no triangle; Moderate and Low point down
    await expect(high).toHaveAttribute('data-level', 'high');
    await expect(high.querySelector('svg')).toBeNull();
    await expect(moderate).toHaveAttribute('data-level', 'moderate');
    await expect(moderate.querySelector('svg')).toHaveClass('text-indicator-grey');
    await expect(low).toHaveAttribute('data-level', 'low');
    await expect(low.querySelector('svg')).toHaveClass('text-indicator-red');
    await expect(low).toHaveClass('text-destructive');

    // Inline adds the label, muted except for Low
    await expect(inlineHigh).toHaveTextContent(/^GQ 99/);
    await expect(inlineHigh).toHaveClass('text-muted-foreground');
    await expect(inlineModerate).toHaveClass('text-muted-foreground');
    await expect(inlineLow).toHaveClass('text-destructive');

    await expect(rounded).toHaveTextContent(/^93/);

    await expectTooltip(high, 'Genotype Quality: high');
    await expectTooltip(low, 'Genotype Quality: low');
  },
};

export const French: Story = {
  ...Default,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    const [, moderate, , inlineHigh] = triggersOf(canvasElement);

    await expect(inlineHigh).toHaveTextContent(/^QG 99/);
    await expectTooltip(moderate, 'Qualité du génotype : modérée');
  },
};
