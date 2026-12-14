import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { Toaster } from '@/components/base/shadcn/sonner';
import { FilterTypes, type PortalConfig } from '@/components/cores/applications-config';
import { TEST_PORTAL_CONFIG } from '@/components/tests/portal-config';
import { mockFacets, openSidebarGroup } from '@/components/tests/query-builder';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { recordRequests } from '@/components/tests/request-recorder';
import { worker } from '@/components/tests/setup-browser';
import { clickDataCy } from '@/components/tests/table-filters';

import CNVTab from './cnv-tab';
import SNVTab from './snv-tab';

const SNV_API = '*/api/:tenant/occurrences/germline/snv/:caseId/:seqId/:taskId';
const CNV_API = '*/api/:tenant/occurrences/germline/cnv/:caseId/:seqId/:taskId';
const VARIANT_CLASS = 'variant_class';
const CONSEQUENCE = 'consequence';

const CONFIG: PortalConfig = {
  ...TEST_PORTAL_CONFIG,
  germline_snv_occurrence: {
    ...TEST_PORTAL_CONFIG.germline_snv_occurrence,
    aggregations: {
      variant: {
        items: [
          { key: VARIANT_CLASS, translation_key: VARIANT_CLASS, type: FilterTypes.MULTIPLE },
          { key: CONSEQUENCE, translation_key: CONSEQUENCE, type: FilterTypes.MULTIPLE },
        ],
      },
    },
  },
  germline_cnv_occurrence: {
    ...TEST_PORTAL_CONFIG.germline_cnv_occurrence,
    aggregations: {
      variant: { items: [{ key: 'type', translation_key: 'type', type: FilterTypes.MULTIPLE }] },
    },
  },
};

type StoredFavorites = string[] | 404 | 500;

/** Answers the favorites preference of each app (404: none stored yet), and returns the favorites saved, in order. */
function mockFavorites(byApp: Record<string, StoredFavorites>, saveStatus = 200) {
  worker.use(
    http.get('*/api/users/preferences/:key', ({ params }) => {
      const key = params.key as string;
      const stored = byApp[key.replace('favorites-', '')] ?? 404;
      if (typeof stored === 'number') return new HttpResponse(null, { status: stored });
      return HttpResponse.json({ key, content: { favorites: stored } });
    }),
  );
  const saves = recordRequests<{ content: { favorites: string[] } }>(
    'post',
    '*/api/users/preferences/:key',
    ({ url, body }) =>
      saveStatus === 200 || !url.pathname.includes('/favorites-')
        ? HttpResponse.json(body)
        : new HttpResponse(null, { status: saveStatus }),
  );
  return () =>
    saves.requests.filter(({ url }) => url.pathname.includes('/favorites-')).map(({ body }) => body.content.favorites);
}

beforeEach(() => {
  for (const api of [SNV_API, CNV_API]) {
    mockFacets(api, {});
    worker.use(
      http.post(`${api}/list`, () => HttpResponse.json([{ locus_id: '1', cnv_id: '1' }])),
      http.post(`${api}/count`, () => HttpResponse.json({ count: 1 })),
    );
  }
  worker.use(http.get('*/api/users/saved_filters', () => HttpResponse.json([])));
});

afterEach(() => {
  vi.useRealTimers();
});

async function renderTab(Tab: typeof SNVTab = SNVTab) {
  await renderWithProviders(
    <>
      <Tab seqId={1} />
      <Toaster />
    </>,
    { config: CONFIG, path: '/case/entity/:caseId', initialEntry: '/case/entity/1225?seq_id=1044&task_id=10' },
  );
  await expect.element(page.getByRole('table')).toBeInTheDocument();
}

const find = (selector: string) => document.querySelector<HTMLElement>(selector);
const inPanel = (key: string) => find(`[data-cy="favorites-populated"] [data-cy="facet-star-${key}"]`);
/** Clicks the star of a facet in a regular section, shown once its header is hovered. */
async function clickStar(key: string) {
  await userEvent.hover(find(`[data-cy="facet-header-${key}"]`)!);
  await clickDataCy(`facet-star-${key}`);
}

/** Waits up to 2 s for a save while the fake timers stand still: `expect.poll` would advance them. */
async function savesWithoutTimers(saves: ReturnType<typeof mockFavorites>) {
  const start = performance.now();
  while (saves().length === 0 && performance.now() - start < 2000) {
    await new Promise(resolve => requestAnimationFrame(resolve));
  }
  return saves();
}

describe('Favorite facets', () => {
  it('lands on the Favorites panel when favorites are stored', async () => {
    mockFavorites({ germline_snv_occurrence: [VARIANT_CLASS] });
    await renderTab();

    await expect.poll(() => inPanel(VARIANT_CLASS)).not.toBeNull();
    expect(inPanel(CONSEQUENCE)).toBeNull();
  });

  it('shows the empty state when no favorites are stored', async () => {
    mockFavorites({});
    await renderTab();

    await clickDataCy('sidebar-favorites');

    await expect.element(page.getByText('Your favorites will appear here')).toBeVisible();
  });

  it('adds a facet to Favorites from its star in a regular section', async () => {
    const saves = mockFavorites({ germline_snv_occurrence: [] });
    await renderTab();

    await openSidebarGroup('Variant');
    await clickStar(VARIANT_CLASS);

    await expect.poll(saves).toEqual([[VARIANT_CLASS]]);
    await clickDataCy('sidebar-favorites');
    await expect.poll(() => inPanel(VARIANT_CLASS)).not.toBeNull();
  });

  it('removes a facet at once from its star in a regular section', async () => {
    const saves = mockFavorites({ germline_snv_occurrence: [VARIANT_CLASS, CONSEQUENCE] });
    await renderTab();
    await expect.poll(() => inPanel(VARIANT_CLASS)).not.toBeNull();

    await openSidebarGroup('Variant');
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await clickStar(VARIANT_CLASS);

    expect(await savesWithoutTimers(saves)).toEqual([[CONSEQUENCE]]);
    vi.useRealTimers();
    await clickDataCy('sidebar-favorites');
    await expect.poll(() => inPanel(CONSEQUENCE)).not.toBeNull();
    expect(inPanel(VARIANT_CLASS)).toBeNull();
  });

  it('puts the facet back and shows an error toast when the save fails', async () => {
    mockFavorites({ germline_snv_occurrence: [] }, 500);
    await renderTab();

    await openSidebarGroup('Variant');
    await clickStar(VARIANT_CLASS);

    await expect.element(page.getByText('Unable to add to favorites. Please try again.')).toBeVisible();
    await clickDataCy('sidebar-favorites');
    await expect.element(page.getByText('Your favorites will appear here')).toBeVisible();
  });

  it('keeps a facet in the panel when its star is clicked again within the undo window', async () => {
    const saves = mockFavorites({ germline_snv_occurrence: [VARIANT_CLASS, CONSEQUENCE] });
    await renderTab();
    await expect.poll(() => inPanel(CONSEQUENCE)).not.toBeNull();

    await userEvent.click(inPanel(VARIANT_CLASS)!);
    await userEvent.keyboard('{Enter}');
    // The removal of a second favorite, started later, tells when the first one's window is over.
    await userEvent.click(inPanel(CONSEQUENCE)!);

    await expect.poll(saves, { timeout: 3000 }).toEqual([[VARIANT_CLASS]]);
    expect(inPanel(VARIANT_CLASS)).not.toBeNull();
  });

  it('removes a facet from the panel and saves once the undo window is over', async () => {
    const saves = mockFavorites({ germline_snv_occurrence: [VARIANT_CLASS] });
    await renderTab();
    await expect.poll(() => inPanel(VARIANT_CLASS)).not.toBeNull();

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await userEvent.click(inPanel(VARIANT_CLASS)!);
    await vi.advanceTimersByTimeAsync(400);
    expect(saves()).toEqual([]);
    await vi.advanceTimersByTimeAsync(400);

    await expect.poll(saves).toEqual([[]]);
    await expect.element(page.getByText('Your favorites will appear here')).toBeVisible();
  });

  it('shows an error state when favorites fail to load, and the favorites once Retry succeeds', async () => {
    mockFavorites({ germline_snv_occurrence: 500 });
    await renderTab();

    await clickDataCy('sidebar-favorites');
    await expect.element(page.getByText('Unable to load favorites')).toBeVisible();
    mockFavorites({ germline_snv_occurrence: [VARIANT_CLASS] });
    await clickDataCy('favorites-retry');

    await expect.poll(() => inPanel(VARIANT_CLASS)).not.toBeNull();
  });

  it('lists only the CNV favorites on the CNV tab', async () => {
    mockFavorites({ germline_snv_occurrence: [VARIANT_CLASS], germline_cnv_occurrence: ['type'] });
    await renderTab(CNVTab);

    await expect.poll(() => inPanel('type')).not.toBeNull();
    expect(inPanel(VARIANT_CLASS)).toBeNull();
  });
});
