import { BrowserRouter } from 'react-router';
import type { Meta, StoryObj } from '@storybook/react-vite';

import RelationshipToProbandField from '@/components/base/information/relationship-to-proband-field';

import { StorySection } from '../story-section';

const meta = {
  title: 'Features/Informations/Relationship To Proband Field',
  component: RelationshipToProbandField,
  args: { relationship: 'proband' },
  decorators: [
    Story => (
      <BrowserRouter>
        <Story />
      </BrowserRouter>
    ),
  ],
} satisfies Meta<typeof RelationshipToProbandField>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <StorySection title="Relationship to proband">
      <div className="flex flex-col gap-6">
        {['proband', 'mother', 'father', 'sister', 'brother', 'sibling'].map(relationship => (
          <RelationshipToProbandField key={relationship} relationship={relationship} />
        ))}
      </div>
    </StorySection>
  ),
};
