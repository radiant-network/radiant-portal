import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { Badge } from '@/components/base/shadcn/badge';
import TruncatedTextTooltip from '@/components/base/tooltips/truncated-text-tooltip';

import { StorySection, StoryShowcase } from '../story-section';

const TEXT = 'c.1521_1523delCTT';
const BADGE_TEXT = 'Alignment and variant calling';

const meta = {
  title: 'Components/Tooltips/Truncated Text Tooltip',
  component: TruncatedTextTooltip,
  tags: ['vitest'],
  args: {
    text: TEXT,
    className: 'font-mono',
    contentClassName: 'font-mono break-all',
  },
} satisfies Meta<typeof TruncatedTextTooltip>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: args => (
    <StoryShowcase>
      <StorySection title="Text" description="The tooltip shows only when the text is truncated.">
        <TruncatedTextTooltip {...args} data-testid="text-full" />
        <div className="w-24">
          <TruncatedTextTooltip {...args} data-testid="text-truncated" />
        </div>
      </StorySection>
      <StorySection title="In a badge">
        <Badge variant="secondary" className="max-w-full">
          <TruncatedTextTooltip text={BADGE_TEXT} />
        </Badge>
        <div className="w-32">
          <Badge variant="secondary" className="max-w-full">
            <TruncatedTextTooltip text={BADGE_TEXT} data-testid="badge-truncated" />
          </Badge>
        </div>
      </StorySection>
    </StoryShowcase>
  ),
  play: async ({ canvas }) => {
    const full = canvas.getByTestId('text-full');
    const truncated = canvas.getByTestId('text-truncated');
    const badgeTruncated = canvas.getByTestId('badge-truncated');
    await expect(full.scrollWidth).toBeLessThanOrEqual(full.clientWidth);
    await expect(truncated.scrollWidth).toBeGreaterThan(truncated.clientWidth);
    await expect(badgeTruncated.scrollWidth).toBeGreaterThan(badgeTruncated.clientWidth);

    await userEvent.hover(full);
    // The trigger opens after the tooltip delay; only then can the missing content be asserted
    await waitFor(() => expect(full).toHaveAttribute('data-state', 'delayed-open'));
    await expect(within(document.body).queryByRole('tooltip')).toBeNull();

    await userEvent.hover(badgeTruncated);
    await expect(await within(document.body).findByRole('tooltip')).toHaveTextContent(BADGE_TEXT);

    await userEvent.unhover(badgeTruncated);
    await waitFor(() => expect(within(document.body).queryByRole('tooltip')).toBeNull());
  },
};
