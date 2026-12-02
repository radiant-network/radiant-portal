import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';

import { FacetConfigContext } from '@/components/base/query-builder/facets/hooks/use-facet-config';
import { MultiSelectFacet } from '@/components/base/query-builder/facets/multiselect-facet';
import { type Aggregation, ApplicationId, FilterTypes } from '@/components/cores/applications-config';

import i18n from '../../.storybook/i18n';
import { StorySection } from '../story-section';

const FIELD: Aggregation = { key: 'sift_pred', translation_key: 'sift_pred', type: FilterTypes.MULTIPLE };

// Stable reference, like the SWR data the app passes
const AGGREGATES = {
  data: [
    { key: 'T', count: 1204 },
    { key: 'D', count: 356 },
  ],
  isLoading: false,
};

const FACET_CONFIG = {
  appId: ApplicationId.germline_snv_occurrence,
  builderFetcher: () => AGGREGATES,
  statisticFetcher: () => undefined,
  searchAutoFocus: false,
};

const meta = {
  title: 'Components/Query Builder/Multiselect Facet',
  component: MultiSelectFacet,
  tags: ['vitest'],
  args: { field: FIELD },
  render: args => (
    <StorySection title="Multiselect facet" description="Translated values follow the language, even while open.">
      <div className="w-72">
        <FacetConfigContext.Provider value={FACET_CONFIG}>
          <MultiSelectFacet {...args} />
        </FacetConfigContext.Provider>
      </div>
    </StorySection>
  ),
} satisfies Meta<typeof MultiSelectFacet>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText('Tolerated')).toBeVisible();

    try {
      await i18n.changeLanguage('fr');
      await expect(await canvas.findByText('Toléré')).toBeVisible();
      await expect(canvas.queryByText('Tolerated')).toBeNull();
    } finally {
      await i18n.changeLanguage('en');
    }
    await expect(await canvas.findByText('Tolerated')).toBeVisible();
  },
};
