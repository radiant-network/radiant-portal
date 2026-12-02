import { BrowserRouter } from 'react-router';
import type { Meta, StoryObj } from '@storybook/react-vite';

import InformationField from '@/components/base/information/information-field';

import { StorySection, StoryShowcase } from '../story-section';

const meta = {
  title: 'Features/Informations/Information Field',
  component: InformationField,
  args: {},
  decorators: [
    Story => (
      <BrowserRouter>
        <Story />
      </BrowserRouter>
    ),
  ],
} satisfies Meta<typeof InformationField>;

export default meta;

type Story = StoryObj<typeof meta>;

export const AllVariants: Story = {
  args: { label: 'Label' },
  render: () => (
    <StoryShowcase>
      <StorySection title="Default">
        <InformationField label="Label">InformationField</InformationField>
      </StorySection>

      <StorySection title="With label tooltip">
        <InformationField label="Label" labelTooltipText="Label Tooltip">
          InformationField
        </InformationField>
      </StorySection>

      <StorySection title="With tooltip text">
        <InformationField label="Label" tooltipText="Tooltip Text">
          InformationField
        </InformationField>
      </StorySection>

      <StorySection title="With label & tooltip text">
        <InformationField label="Label" labelTooltipText="Label Tooltip" tooltipText="Tooltip Text">
          InformationField
        </InformationField>
      </StorySection>

      <StorySection title="Empty">
        <InformationField label="Label">{undefined}</InformationField>
      </StorySection>
    </StoryShowcase>
  ),
};
