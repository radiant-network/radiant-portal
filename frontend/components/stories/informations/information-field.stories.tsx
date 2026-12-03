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

      <StorySection title="Value aligned right">
        <div className="flex w-80 flex-col gap-2">
          <InformationField label="A label long enough to need the space" valueAlign="right">
            247.5M
          </InformationField>
          <InformationField label="Short label" valueAlign="right">
            0.4%
          </InformationField>
        </div>
      </StorySection>

      <StorySection title="With divider" description="A line under each field, except the last one.">
        <div className="flex w-80 flex-col gap-2">
          <InformationField label="First label" valueAlign="right" divider>
            162x
          </InformationField>
          <InformationField label="Second label" valueAlign="right" divider>
            0.99
          </InformationField>
          <InformationField label="Last label" valueAlign="right" divider>
            98.9%
          </InformationField>
        </div>
      </StorySection>
    </StoryShowcase>
  ),
};
