import { BrowserRouter } from 'react-router';
import type { Meta, StoryObj } from '@storybook/react-vite';

import PriorityIndicator, { type PriorityIndicatorCode } from '@/components/base/indicators/priority-indicator';

import { StorySection } from '../story-section';

const meta = {
  title: 'Features/Indicators/Priority Indicator',
  component: PriorityIndicator,
  args: {},
  decorators: [
    Story => (
      <BrowserRouter>
        <Story />
      </BrowserRouter>
    ),
  ],
} satisfies Meta<typeof PriorityIndicator>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    code: 'asap',
  },
  render: () => (
    <StorySection title="Priority indicator">
      <div className="flex flex-col gap-2">
        {['asap', 'routine', 'stat', 'urgent'].map(code => (
          <div key={code}>
            <PriorityIndicator code={code as PriorityIndicatorCode} />
            <PriorityIndicator code={code as PriorityIndicatorCode} size="sm" />
          </div>
        ))}
      </div>
    </StorySection>
  ),
};
