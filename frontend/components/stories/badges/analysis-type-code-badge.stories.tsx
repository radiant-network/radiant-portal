import { BrowserRouter } from 'react-router';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { SavedFilterType } from '@/api/api';
import AnalysisTypeCodeBadge, { type AnalysisTypeCode } from '@/components/base/badges/analysis-type-code-badge';
import { ApplicationId, ConfigProvider, type PortalConfig } from '@/components/cores/applications-config';

import { StoryLabel, StorySection } from '../story-section';

const CODES: AnalysisTypeCode[] = ['somatic', 'germline_family', 'germline'];
const ICON_CLASSES: Record<AnalysisTypeCode, string> = {
  somatic: 'lucide-biohazard',
  germline_family: 'lucide-users',
  germline: 'lucide-user',
};

const getRowIcons = (canvasElement: HTMLElement, rowLabel: string) => {
  const row = within(canvasElement).getByText(rowLabel).parentElement!;
  return Array.from(row.querySelectorAll('svg'));
};

const expectBadges = async (canvasElement: HTMLElement, labels: string[]) => {
  const iconOnly = getRowIcons(canvasElement, 'iconOnly: true');
  const full = getRowIcons(canvasElement, 'iconOnly: false');
  await expect(iconOnly).toHaveLength(CODES.length);
  await expect(full).toHaveLength(CODES.length);

  for (const [index, code] of CODES.entries()) {
    const label = labels[index];

    const iconOnlyBadge = iconOnly[index].parentElement!;
    await expect(iconOnly[index]).toHaveClass(ICON_CLASSES[code]);
    await expect(iconOnlyBadge.querySelector('.sr-only')).toHaveTextContent(label);
    await expect(iconOnlyBadge).toHaveTextContent(label, { normalizeWhitespace: true });
    await expect(iconOnlyBadge.querySelector('[title]')).toBeNull();

    const fullBadge = full[index].parentElement!;
    await expect(full[index]).toHaveClass(ICON_CLASSES[code]);
    const text = within(fullBadge).getByText(label);
    await expect(text).toBeVisible();
    await expect(fullBadge.querySelector('[title]')).toBeNull();
  }
};

const config: PortalConfig = {
  variant_entity: {
    app_id: ApplicationId.variant_entity,
  },
  germline_snv_occurrence: {
    app_id: ApplicationId.germline_snv_occurrence,
    aggregations: [] as any,
    saved_filter_type: SavedFilterType.GERMLINE_SNV_OCCURRENCE,
  },
  germline_cnv_occurrence: {
    app_id: ApplicationId.germline_cnv_occurrence,
    aggregations: [] as any,
    saved_filter_type: SavedFilterType.GERMLINE_CNV_OCCURRENCE,
  },
  somatic_snv_to_occurrence: {
    app_id: ApplicationId.somatic_snv_to_occurrence,
    aggregations: [] as any,
    saved_filter_type: SavedFilterType.SOMATIC_SNV_OCCURRENCE,
  },
  somatic_snv_tn_occurrence: {
    app_id: ApplicationId.somatic_snv_tn_occurrence,
    aggregations: [] as any,
    saved_filter_type: SavedFilterType.SOMATIC_SNV_OCCURRENCE,
  },
  somatic_cnv_to_occurrence: {
    app_id: ApplicationId.somatic_cnv_to_occurrence,
    aggregations: [] as any,
    saved_filter_type: SavedFilterType.SOMATIC_CNV_OCCURRENCE,
  },
  admin: {
    admin_code: 'admin',
    app_id: ApplicationId.admin,
  },
  portal: {
    name: '',
    default_language: 'en',
    navigation: {},
  },
};

const meta = {
  title: 'Components/Badges/Analysis Type Code Badge',
  component: AnalysisTypeCodeBadge,
  tags: ['vitest'],
  args: {},
  parameters: {
    design: {
      type: 'figma',
      url: 'https://www.figma.com/design/M3a1OAyS6U9dcPIIRROOqN/Cases-List?node-id=546-98256',
    },
  },
  decorators: [
    Story => (
      <BrowserRouter>
        <ConfigProvider config={config}>
          <Story />
        </ConfigProvider>
      </BrowserRouter>
    ),
  ],
} satisfies Meta<typeof AnalysisTypeCodeBadge>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { code: 'somatic' as AnalysisTypeCode },
  render: _args => (
    <StorySection title="Default">
      <div className="space-y-2">
        <StoryLabel>iconOnly: true</StoryLabel>
        <div className="flex gap-2">
          {CODES.map(code => (
            <AnalysisTypeCodeBadge key={code} code={code} iconOnly />
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <StoryLabel>iconOnly: false</StoryLabel>
        <div className="flex gap-2">
          {CODES.map(code => (
            <AnalysisTypeCodeBadge key={code} code={code} />
          ))}
        </div>
      </div>
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    await expectBadges(canvasElement, ['Somatic', 'Germline family', 'Germline solo']);
  },
};

export const French: Story = {
  ...Default,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    await expectBadges(canvasElement, ['Somatique', 'Germinal familial', 'Germinal solo']);
  },
};

export const IconOnlyTooltip: Story = {
  args: { code: 'germline_family', iconOnly: true },
  parameters: { screenshot: false },
  render: args => (
    <StorySection title="Icon only tooltip">
      <AnalysisTypeCodeBadge {...args} />
    </StorySection>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.hover(canvasElement.querySelector('svg')!.parentElement!);
    await expect(await within(document.body).findByRole('tooltip')).toHaveTextContent('Germline family');
  },
};

export const Truncated: Story = {
  args: { code: 'germline_family' },
  render: args => (
    <StorySection title="Truncated">
      <div className="w-20">
        <AnalysisTypeCodeBadge {...args} />
      </div>
    </StorySection>
  ),
  play: async ({ canvas }) => {
    const text = await canvas.findByText('Germline family');
    await expect(text.scrollWidth).toBeGreaterThan(text.clientWidth);
  },
};

export const FullLabelNoTooltip: Story = {
  args: { code: 'germline_family' },
  parameters: { screenshot: false },
  render: args => (
    <StorySection title="Full label, no tooltip">
      <AnalysisTypeCodeBadge {...args} />
    </StorySection>
  ),
  play: async ({ canvas }) => {
    const text = await canvas.findByText('Germline family');
    await expect(text.scrollWidth).toBeLessThanOrEqual(text.clientWidth);

    await userEvent.hover(text);
    // The trigger opens after the tooltip delay; only then can the missing content be asserted
    await waitFor(() => expect(text).toHaveAttribute('data-state', 'delayed-open'));
    await expect(within(document.body).queryByRole('tooltip')).toBeNull();
  },
};

export const TruncatedTooltip: Story = {
  ...Truncated,
  parameters: { screenshot: false },
  play: async ({ canvas }) => {
    await userEvent.hover(await canvas.findByText('Germline family'));
    await expect(await within(document.body).findByRole('tooltip')).toHaveTextContent('Germline family');
  },
};

export const IconOnlyTooltipFrench: Story = {
  ...IconOnlyTooltip,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    await userEvent.hover(canvasElement.querySelector('svg')!.parentElement!);
    const tooltip = await within(document.body).findByRole('tooltip');
    await waitFor(() => expect(tooltip).toHaveTextContent('Germinal familial'));
  },
};

export const TruncatedFrench: Story = {
  ...Truncated,
  globals: { locale: 'fr' },
  play: async ({ canvas }) => {
    const text = await canvas.findByText('Germinal familial');
    await expect(text.scrollWidth).toBeGreaterThan(text.clientWidth);
  },
};

export const TruncatedTooltipFrench: Story = {
  ...TruncatedTooltip,
  globals: { locale: 'fr' },
  play: async ({ canvas }) => {
    await userEvent.hover(await canvas.findByText('Germinal familial'));
    const tooltip = await within(document.body).findByRole('tooltip');
    await waitFor(() => expect(tooltip).toHaveTextContent('Germinal familial'));
  },
};
