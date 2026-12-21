import { http, HttpResponse } from 'msw';
import { expect } from 'vitest';
import { userEvent } from 'vitest/browser';

import type { ISyntheticSqon } from '@/components/base/query-builder/type';

import { worker } from './setup-browser';
import { clickDataCy } from './table-filters';

const find = (selector: string) => document.querySelector<HTMLElement>(selector);

/** Answers the query builder preference of `appId` with `sqons`, the first one active, as a returning user. */
export function mockQueryBuilderQueries(appId: string, sqons: ISyntheticSqon[]) {
  worker.use(
    http.get(`*/api/users/preferences/query-builder-${appId}`, () =>
      HttpResponse.json({
        key: `query-builder-${appId}`,
        content: { sqons, activeQueryId: sqons[0].id, settings: { labelsEnabled: true, combinedQueries: {} } },
      }),
    ),
  );
}

/**
 * Answers the facet requests of an occurrence API (`*\/api/:tenant/occurrences/...`): `/aggregate` with the buckets of
 * the requested field, `/statistics` with a 0 to 100 integer range.
 */
export function mockFacets(occurrencesApi: string, buckets: Record<string, { key: string; count: number }[]>) {
  worker.use(
    http.post(`${occurrencesApi}/aggregate`, async ({ request }) => {
      const { field } = (await request.json()) as { field: string };
      return HttpResponse.json(buckets[field] ?? []);
    }),
    http.post(`${occurrencesApi}/statistics`, () => HttpResponse.json({ min: 0, max: 100, type: 'integer' })),
  );
}

/** Opens the sidebar group `group` (e.g. "Variant"). */
export async function openSidebarGroup(group: string) {
  const groupItem = Array.from(document.querySelectorAll<HTMLElement>('[data-sidebar="menu-button"]')).find(
    item => item.textContent?.trim() === group,
  );
  if (!groupItem) throw new Error(`No "${group}" sidebar group`);
  // A userEvent click would rebuild a text selector, which also matches the "Variant" column once the table loads.
  groupItem.click();
}

/** Opens the sidebar group `group` (e.g. "Variant"), then its facet `field`. */
export async function openFacet(group: string, field: string) {
  await openSidebarGroup(group);
  await clickDataCy(`facet-header-${field}`);
}

/** Checks the first value of the multiselect facet `field`, once its values are loaded. */
export async function checkFirstFacetValue(field: string) {
  const selector = `[data-cy^="facet-checkbox-${field}-"]`;
  await expect.poll(() => find(selector), `${selector} not found`).not.toBeNull();
  await userEvent.click(find(selector)!);
}

/** Opens the menu ("More actions") next to the main button `dataCy` of a split button. */
export async function openMoreActions(dataCy: string) {
  const mainButton = find(`[data-cy="${dataCy}"]`);
  if (!mainButton) throw new Error(`No [data-cy="${dataCy}"] button`);
  await userEvent.click(mainButton.parentElement!.querySelector<HTMLElement>('button[aria-label="More actions"]')!);
}
