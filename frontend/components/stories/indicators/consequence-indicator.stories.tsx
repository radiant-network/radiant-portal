import { BrowserRouter } from 'react-router';
import type { Meta, StoryObj } from '@storybook/react-vite';

import { VepImpact } from '@/api/api';
import ConsequenceIndicator from '@/components/base/indicators/consequence-indicator';

import { StorySection } from '../story-section';

const meta = {
  title: 'Features/Indicators/Consequence Indicator',
  component: ConsequenceIndicator,
  args: { consequence: 'missense_variant', vepImpact: VepImpact.MODERATE },
  decorators: [
    Story => (
      <BrowserRouter>
        <Story />
      </BrowserRouter>
    ),
  ],
} satisfies Meta<typeof ConsequenceIndicator>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <StorySection title="Consequence indicator">
      <div className="flex flex-col gap-2">
        {Object.keys(VepImpact).map(impact => (
          <div key={impact}>
            <ConsequenceIndicator size="sm" vepImpact={impact as VepImpact} consequence={`consequence-${impact}`} />
            <ConsequenceIndicator size="lg" vepImpact={impact as VepImpact} consequence={`consequence-${impact}`} />
          </div>
        ))}
      </div>
    </StorySection>
  ),
};
