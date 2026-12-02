import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';

import PhenotypeConditionLink from '@/components/base/navigation/phenotypes/phenotype-condition-link';

import { StorySection } from '../story-section';

const expectOnset = async (canvasElement: HTMLElement, badge: string, full: string) => {
  const trigger = within(canvasElement).getByRole('button', { name: badge });
  await expect(trigger).toBeVisible();
  await userEvent.hover(trigger);
  await expect(await within(document.body).findByRole('tooltip')).toHaveTextContent(full);
  await userEvent.unhover(trigger);
};

const meta = {
  title: 'Components/Links/Phenotype Condition Link',
  component: PhenotypeConditionLink,
  tags: ['vitest'],
  args: { code: 'HP:0000717', name: 'Autism' },
} satisfies Meta<typeof PhenotypeConditionLink>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: args => (
    <StorySection title="Onset">
      <div className="flex flex-col gap-2">
        <PhenotypeConditionLink {...args} onsetCode="young_adult" />
        <PhenotypeConditionLink code="HP:0001263" name="Global developmental delay" onsetCode="congenital" />
        <PhenotypeConditionLink code="HP:0001250" name="Seizure" />
      </div>
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    await expectOnset(canvasElement, 'Young Adult', 'Young Adult (≥ 16 years and < 40 years)');
    await expectOnset(canvasElement, 'Congenital', 'Congenital');
  },
};

export const French: Story = {
  ...Default,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    await expectOnset(canvasElement, 'Jeune adulte', 'Jeune adulte (≥ 16 ans et < 40 ans)');
    await expectOnset(canvasElement, 'Congénital', 'Congénital');
  },
};
