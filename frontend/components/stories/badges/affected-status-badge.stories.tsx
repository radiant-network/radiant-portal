import { BrowserRouter } from 'react-router';
import type { Meta, StoryObj } from '@storybook/react-vite';

import AffectedStatusBadge, { type AffectedStatusProps } from '@/components/base/badges/affected-status-badge';

import { StorySection } from '../story-section';

const meta = {
  title: 'Components/Badges/Affected Status Badge',
  component: AffectedStatusBadge,
  args: { status: 'affected' },
  decorators: [
    Story => (
      <BrowserRouter>
        <Story />
      </BrowserRouter>
    ),
  ],
} satisfies Meta<typeof AffectedStatusBadge>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <StorySection title="Default">
      <div className="flex gap-2">
        {['affected', 'non_affected', 'unknown'].map(status => (
          <AffectedStatusBadge key={status} status={status as AffectedStatusProps} />
        ))}
      </div>
    </StorySection>
  ),
};
