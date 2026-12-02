import { BrowserRouter } from 'react-router';
import type { Meta, StoryObj } from '@storybook/react-vite';

import ConditionalField from '@/components/base/information/conditional-field';

import { StoryLabel, StorySection } from '../story-section';

const meta = {
  title: 'Features/Informations/Conditional Field',
  component: ConditionalField,
  args: {},
  decorators: [
    Story => (
      <BrowserRouter>
        <Story />
      </BrowserRouter>
    ),
  ],
} satisfies Meta<typeof ConditionalField>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    condition: true,
    children: <>This Condition is True</>,
  },
  render: args => (
    <StorySection
      title="Conditional field"
      description="Renders its children only when the condition is true; otherwise it shows a placeholder dash."
    >
      <div className="flex gap-4">
        <StoryLabel>condition = {String(args.condition)}</StoryLabel>
        <ConditionalField condition={args.condition}>{args.children}</ConditionalField>
      </div>

      <div className="flex  gap-4">
        <StoryLabel>condition = false</StoryLabel>
        <ConditionalField condition={false}>{args.children}</ConditionalField>
      </div>
    </StorySection>
  ),
};
