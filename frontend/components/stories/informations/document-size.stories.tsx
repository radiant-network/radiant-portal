import { BrowserRouter } from 'react-router';
import type { Meta, StoryObj } from '@storybook/react-vite';

import DocumentSize from '@/components/base/information/document-size';

import { StorySection } from '../story-section';

const meta = {
  title: 'Features/Informations/Document Size Field',
  component: DocumentSize,
  args: {},
  decorators: [
    Story => (
      <BrowserRouter>
        <Story />
      </BrowserRouter>
    ),
  ],
} satisfies Meta<typeof DocumentSize>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <StorySection title="Document size">
      <div>
        {[1, 10, 1000000, 10000000, 1000000000, 10000000000, 1000000000000, 10000000000000].map(value => (
          <DocumentSize key={value} value={value} />
        ))}
        <DocumentSize value={undefined} />
      </div>
    </StorySection>
  ),
};
