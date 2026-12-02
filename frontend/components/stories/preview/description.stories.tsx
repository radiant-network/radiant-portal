import { BrowserRouter } from 'react-router';
import type { Meta, StoryObj } from '@storybook/react-vite';

import { DescriptionSection } from '@/components/base/slider/description';

import { StorySection } from '../story-section';

const meta = {
  title: 'Components/Preview/Description',
  component: DescriptionSection,
  args: {
    title: 'Title',
    children: <span>Children</span>,
  },
  decorators: [
    Story => (
      <BrowserRouter>
        <Story />
      </BrowserRouter>
    ),
  ],
} satisfies Meta<typeof DescriptionSection>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {},
  render: args => (
    <StorySection title="Default">
      <DescriptionSection {...args} />
    </StorySection>
  ),
};

export const Empty: Story = {
  args: {
    values: [],
  },
  render: args => (
    <StorySection title="Empty">
      <DescriptionSection {...args} />
    </StorySection>
  ),
};
