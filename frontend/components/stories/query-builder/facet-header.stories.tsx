import { useMemo, useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { AccordionContainer } from '@/components/base/query-builder/facets/facet-container';
import {
  FavoritesContext,
  type FavoritesContextValue,
} from '@/components/base/query-builder/facets/favorite/hooks/use-favorites';
import { Accordion } from '@/components/base/shadcn/accordion';
import { TooltipProvider } from '@/components/base/shadcn/tooltip';
import { type Aggregation, FilterTypes } from '@/components/cores/applications-config';

import { StorySection } from '../story-section';

type FacetHeaderStoryArgs = {
  title: string;
  showBadge: boolean;
  badge: string;
  open: boolean;
  favorite: boolean;
  width?: string;
};

const SHORT_TITLE = 'All Patient Freq.';
const LONG_TITLE = 'Non-Affected Patient Frequency Across The Whole Network';

function FacetHeaderStory({ title, showBadge, badge, open, favorite, width = 'w-72' }: FacetHeaderStoryArgs) {
  const [isFavorite, setIsFavorite] = useState(favorite);
  const [openFacets, setOpenFacets] = useState<string[]>(open ? [title] : []);

  const favorites = useMemo<FavoritesContextValue>(
    () => ({
      favorites: new Set(isFavorite ? [title] : []),
      isFavorite: () => isFavorite,
      toggleFavorite: () => setIsFavorite(previous => !previous),
      isLoading: false,
      isError: false,
      retry: () => {},
    }),
    [isFavorite, title],
  );

  const field: Aggregation = {
    key: title,
    translation_key: title,
    type: FilterTypes.NUMERICAL,
    ...(showBadge && badge ? { badge } : {}),
  };

  return (
    <TooltipProvider>
      <FavoritesContext value={favorites}>
        <div className={width}>
          <Accordion type="multiple" value={openFacets} onValueChange={setOpenFacets}>
            <AccordionContainer field={field} isOpen={openFacets.includes(title)}>
              <div className="px-2 text-xs text-muted-foreground">Facet content</div>
            </AccordionContainer>
          </Accordion>
        </div>
      </FavoritesContext>
    </TooltipProvider>
  );
}

const meta = {
  title: 'Features/Query Builder/Facet Header',
  component: FacetHeaderStory,
  args: {
    title: 'All Patient Freq.',
    showBadge: true,
    badge: 'WXS',
    open: false,
    favorite: false,
  },
  argTypes: {
    title: { control: 'text' },
    showBadge: { control: 'boolean' },
    badge: { control: 'text' },
    open: { control: 'boolean' },
    favorite: { control: 'boolean' },
  },
} satisfies Meta<typeof FacetHeaderStory>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: args => (
    <StorySection title="Playground">
      <FacetHeaderStory key={JSON.stringify(args)} {...args} />
    </StorySection>
  ),
};

const titleOf = (title: string) =>
  waitFor(() => {
    const found = document.querySelector<HTMLElement>(`[data-cy="facet-tooltip-trigger-${title}"]`);
    expect(found).not.toBeNull();
    return found!;
  });

export const Variants: Story = {
  tags: ['vitest'],
  render: () => (
    <div className="flex flex-col gap-6">
      <StorySection title="No badge">
        <FacetHeaderStory title={SHORT_TITLE} showBadge={false} badge="" open={false} favorite={false} />
      </StorySection>
      <StorySection title="With badge">
        <FacetHeaderStory title={SHORT_TITLE} showBadge badge="WGS" open={false} favorite={false} />
      </StorySection>
      <StorySection title="Open">
        <FacetHeaderStory title="Affected Patient Freq." showBadge badge="WXS" open favorite={false} />
      </StorySection>
      <StorySection title="Favorite">
        <FacetHeaderStory title="Non-Affected Patient Freq." showBadge badge="WXS" open={false} favorite />
      </StorySection>
      <StorySection title="Long title, badge, open and favorite">
        <FacetHeaderStory title={LONG_TITLE} showBadge badge="WXS" open favorite />
      </StorySection>
    </div>
  ),
  play: async () => {
    const short = await titleOf(SHORT_TITLE);
    const long = await titleOf(LONG_TITLE);

    await expect(short.scrollWidth).toBeLessThanOrEqual(short.clientWidth);
    await waitFor(() => expect(long.scrollWidth).toBeGreaterThan(long.clientWidth));

    await userEvent.hover(short);
    await expect(within(document.body).findByRole('tooltip', undefined, { timeout: 1000 })).rejects.toThrow();
    await userEvent.unhover(short);

    await userEvent.hover(long);
    await expect(await within(document.body).findByRole('tooltip')).toHaveTextContent(LONG_TITLE);

    await userEvent.unhover(long);
    await waitFor(() => expect(within(document.body).queryByRole('tooltip')).toBeNull());
  },
};

const BADGE_MATRIX_ROWS = [false, true].flatMap(showBadge =>
  [false, true].flatMap(favorite => [false, true].map(open => ({ showBadge, favorite, open }))),
);

/**
 * Mirrors the Figma "Facet / Header" component grid (Show Badge × Is Favourite × Collapsed),
 * at the Figma width of 232px. Hover the headers to see the star of non-favorite facets.
 */
export const BadgeMatrix: Story = {
  tags: ['vitest'],
  render: () => (
    <StorySection title="Show badge × favorite × collapsed">
      <div className="grid grid-cols-[auto_232px] items-center gap-x-6 gap-y-3 text-xs">
        {BADGE_MATRIX_ROWS.map(({ showBadge, favorite, open }, index) => (
          <div key={`${showBadge}-${favorite}-${open}`} className="contents">
            <span className="text-muted-foreground">
              Badge: {String(showBadge)} · Favorite: {String(favorite)} · Collapsed: {String(!open)}
            </span>
            <FacetHeaderStory
              // Each open facet is a landmark named by its title: axe requires the names to differ
              title={`Facet Header ${index + 1}`}
              showBadge={showBadge}
              badge="WXS"
              open={open}
              favorite={favorite}
              width="w-58"
            />
          </div>
        ))}
      </div>
    </StorySection>
  ),
};
