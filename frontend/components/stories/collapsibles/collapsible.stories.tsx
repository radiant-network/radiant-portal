import { BrowserRouter } from 'react-router';
import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button } from '@/components/base/shadcn/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/base/shadcn/collapsible';

import { StorySection } from '../story-section';

const meta = {
  title: 'Components/Collapsibles/Collapsible',
  component: Collapsible,
  args: {},
  decorators: [
    Story => (
      <BrowserRouter>
        <Story />
      </BrowserRouter>
    ),
  ],
} satisfies Meta<typeof Collapsible>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {},
  render: args => (
    <StorySection title="Default">
      <Collapsible {...args}>
        <CollapsibleTrigger asChild>
          <Button variant="outline">Trigger</Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="flex flex-col gap-2">Content</CollapsibleContent>
      </Collapsible>
    </StorySection>
  ),
};
