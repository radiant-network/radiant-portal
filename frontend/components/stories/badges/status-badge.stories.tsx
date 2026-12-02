import { BrowserRouter } from 'react-router';
import type { Meta, StoryObj } from '@storybook/react-vite';

import { CaseStatus } from '@/api/api';
import StatusBadge from '@/components/base/badges/status-badge';

import { StorySection } from '../story-section';

const meta = {
  title: 'Components/Badges/Status Badge',
  component: StatusBadge,
  args: {
    status: 'submitted',
  },
  decorators: [
    Story => (
      <BrowserRouter>
        <Story />
      </BrowserRouter>
    ),
  ],
} satisfies Meta<typeof StatusBadge>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {},
  render: _args => (
    <StorySection title="Default">
      <div className="flex gap-2">
        {Object.values(CaseStatus).map(status => (
          <StatusBadge key={status} status={status} />
        ))}
      </div>
    </StorySection>
  ),
};
