---
name: frontend-tests
description: Decide where a frontend test belongs and write it there — Vitest node test, Storybook story with a play function, co-located *.browser.test.tsx with MSW, or Cypress e2e. Use when writing, adding or moving a frontend test, porting a Cypress spec out of Cypress, or asking "where should this test go".
---

# Frontend tests: pick the target, then write it

Before writing any frontend test, walk the decision tree below **in order** and stop at the first match. State the chosen target and the reason in one line before writing code.

## Decision tree

| #   | The test checks…                                                                                                                                                                                                                                | Target                                                                  | Location                                                                           |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| 1   | A **page smoke check**: one visit per page, its main components are there (table rows, query builder, cards), not how they behave                                                                                                               | **Cypress e2e**                                                         | `cypress/e2e/<Domain>/Smoke.cy.ts` — see Smoke tests in `cypress/CLAUDE.md`        |
| 2   | What only the **real stack** does: Keycloak login and logout, permissions, persisted state (saved filters), real files (IGV tracks). Keep it short: anything MSW can replay goes to case 6                                                      | **Cypress e2e**                                                         | `cypress/e2e/<Page>/…cy.ts`, POM in `cypress/pom/pages/` — see `cypress/CLAUDE.md` |
| 3   | A **value of the real data**: test dataset, ETL output, a URL the API returns as is (e.g. `cmc_mutation_url`)                                                                                                                                   | **Cypress API**                                                         | `cypress/api/<Resource>/…cy.ts`                                                    |
| 4   | **Pure logic, no DOM**: column definitions and default settings (`*-table-settings.tsx`), URL builders, filter defaults (`FILTER_DEFAULTS`), formatters, utils                                                                                  | **Vitest node**                                                         | `<file>.test.ts` next to the file                                                  |
| 5   | The **rendered contract of a reusable primitive** in `components/base/` (labels, variants, icons, a11y name, look)                                                                                                                              | **Storybook story** with tag `vitest` + `play` (+ automatic screenshot) | `frontend/components/stories/<area>/<name>.stories.tsx`                            |
| 6   | The **behaviour of a component** — the request it sends (checked with MSW), router/loader data, app state, user typing/clicking inside one component — or any component that must not appear in the published Storybook (everything in `apps/`) | **Vitest browser test**                                                 | `<component>.browser.test.tsx` next to the component                               |

### Signals to detect the case

- **The file lives in `frontend/apps/` or `frontend/portals/`** → never a story (rule in `.claude/rules/universal.md`); it is case 4, 6 or 1 to 3.
- **The assertion is on an outgoing request** (sort, page, search, SQON, autocomplete) → case 6, even if the test types or clicks: the action stays inside one component and MSW checks the request. Example: `apps/case/src/exploration/table/case-exploration-table-filters.browser.test.tsx`.
- **A click whose effect stays in the app** (sort, collapse a panel, toggle labels, hide or pin a column, open a drawer, follow an internal link) is never Cypress, except a smoke check that opens a modal with no URL: case 5 or 6, the link by its `href`, a navigation without `href` (a menu item) by `screen.router.state.location`. An action used **only to reach a state** (show all columns, open a section) is not tested at all: render that state directly.
- **The component already has a story** in `components/stories/` → add the `vitest` tag and a `play` to that story rather than writing a separate test.
- **Only data in, value out** (no React needed) → case 4. A reducer test starts from the action, so it does not prove the UI sends it: when the action carries a value the control must supply (a query id, an operator), one case 6 test clicks that control.

## Writing each target

### 4. Vitest node

Plain `describe/it` with `expect`, no DOM. Runs with `npm run test:unit`, without Docker.

**External links** (OMIM, dbSNP, gnomAD, ClinVar, ClinGen, Ensembl, Franklin, Mondo/HPO…) are built only by the functions of `components/lib/external-links.ts` and tested in `components/lib/external-links.test.ts`. Never write an external URL template in JSX: add or reuse a function there, call it from the component, and add its case to the test with the expected URL spelled out in full. A link whose URL comes from the API as is (e.g. `cmc_mutation_url`) is backend data: it is not tested here.

### 5. Story with `play`

Reference: `components/stories/badges/badge.stories.tsx`, `components/stories/badges/analysis-type-code-badge.stories.tsx`.

```tsx
import { expect, userEvent, within } from 'storybook/test';

const meta = {
  title: 'Components/Badges/Badge',
  component: Badge,
  tags: ['vitest'], // opt in to the Vitest run
  parameters: { design: { type: 'figma', url: '<figma link of the component>' } },
} satisfies Meta<typeof Badge>;

export const Variants: Story = {
  render: () => /* … */,
  play: async ({ canvas, canvasElement, args }) => {
    await expect(canvas.getByText('default')).toBeVisible();
  },
};

export const French: Story = { ...Default, globals: { locale: 'fr' }, play: /* French labels */ };
```

- The preview wraps every story in `ConfigProvider` with `TEST_PORTAL_CONFIG`. A story declares a config only for the values it needs, spread over it (`{ ...TEST_PORTAL_CONFIG, … }`, as in `query-builder.stories.tsx`).
- Every story with the `vitest` tag gets a screenshot after its `play` (`.storybook/vitest.setup.ts`), framed on the component, in the light theme and again in the dark theme (`dark` class on `<html>`, reference `…-dark`). Every capture has its dark twin, including each viewport.
- Every story with the `vitest` tag must pass axe: the test run sets `a11y.test: 'error'` with the `color-contrast` rule off (theme palette, not fixable per component); names, roles and keyboard rules still apply. Fix a violation in the component (see `frontend/docs/accessibility.md`), never by weakening the test. `parameters: { a11y: { test: 'todo' } }` on a story is a last resort, with a one-line `TODO:` giving the reason.
- Every story whose assertions read translated text gets a `…French` twin (spread the English story, add `globals: { locale: 'fr' }`) asserting the French text, as in `analysis-type-code-badge.stories.tsx`. Text set by a `useEffect` after the locale switch needs `findBy…` or `waitFor`. Browser tests that only check a request stay in one language.
- When a translation changes on purpose, update the tests that assert the old text in the same PR (`grep` the old text in `components/stories` and `apps`), and re-run the screenshot update if it is visible in a capture.
- `parameters.screenshot`: `false` (no screenshot, e.g. a story that toggles fullscreen), `{ fullWidth: true }` (tables, layouts), `{ portals: true }` (frames on `<body>` to capture a tooltip left open at the end of the `play`; a modal menu left open fails axe), `{ viewports: { mobile: [375, 667], desktop: [1280, 800] } }` (one screenshot per size, only when the layout changes with width).
- Content rendered in a portal (tooltip, popover, dialog): `within(document.body).findByRole('tooltip')`.
- **A new shared table cell** (`components/base/data-table/cells/`) comes with its own story, `components/stories/table/cells/<cell>-cell.stories.tsx`, whose cases (value, empty, edge values) sit in a `CellCasesTable` (case description, rendered cell), e.g. `cmc-cell.stories.tsx`; a cell with behaviour gets a `<cell>-cell.browser.test.tsx` next to it instead. Format in `frontend/docs/storybook.md` (Table cell stories).

### 6. Browser test with MSW

Reference: `apps/case/src/exploration/table/case-exploration-table-filters.browser.test.tsx`.

```tsx
import { http } from "msw";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";

import {
  renderWithProviders,
  TEST_TENANT,
} from "@/components/tests/render-with-providers";
import { worker } from "@/components/tests/setup-browser";

it("requests the autocomplete with the typed prefix", async () => {
  const requests: URL[] = [];
  worker.use(
    http.get("*/api/:tenant/cases/autocomplete", ({ request }) => {
      requests.push(new URL(request.url));
      return httpCaseAutocompleteResponse(); // reuse responses from components/stories/api/
    }),
  );

  const screen = await renderWithProviders(
    <TableFilters loading={false} setSearchCriteria={() => {}} />,
    {
      routeId: PROTECTED_LAYOUT_ROUTE_ID, // when the component calls useRouteLoaderData
      loaderData: { sub: "test-user" },
    },
  );
  await userEvent.type(
    screen.getByPlaceholder("Case, patient, MRN, sample or run"),
    "283",
  );

  await expect
    .poll(() => requests.at(-1)?.searchParams.get("prefix"))
    .toBe("283");
  expect(requests.at(-1)!.searchParams.get("limit")).toBe("10");
});
```

- MSW paths start with `*/api/:tenant/…`: the test page is not served from `/`, so the relative paths of `stories/api/*` do not match.
- `renderWithProviders` (`components/tests/render-with-providers.tsx`) brings i18n, the `radiant` tenant, `ConfigProvider` with `TEST_PORTAL_CONFIG` (`components/tests/portal-config.ts`), `BetaFeatureProvider`, `TooltipProvider`, an SWR cache of its own (no data left over from a previous test) and a data router, returned as `screen.router` (e.g. `cases-exploration-table-row.browser.test.tsx`), whose `*` route (`navigated-away` test id) lets an action navigate away. Extend it there instead of re-wrapping providers in a test.
- `components/tests/setup-browser.ts` starts MSW once and resets handlers and storage after each test.
- **Table cells** (what a column shows for a row): `renderTableRows(columns, rows, ids)` and `cellOf(screen, id, rowIndex)` from `components/tests/table-row.tsx` render the real cells of the listed columns. Leave out the columns that call the API (interpretation, row actions that fetch); a menu that only navigates is tested there. A cell that reads route params needs `{ path, initialEntry }`, e.g. `germline-cnv-occurrence-table-row.browser.test.tsx`.
- **Table sort**: a server-sorted table (`serverOptions.onSortingChange`) checks the sort request with MSW on one column: the table settings test checks which columns sort, and the Go tests the sorting itself. A client-sorted table renders the real component and checks the row order of **each sortable column**, plus one sort on two columns, so that a column that loses its sort fails a test. `sortBy(tableSelector, label)` and `columnTexts(tableSelector)` from `components/tests/table-sort.ts` trigger the sort button (hidden until hover or focus: focus + Enter) and read the order. Numeric columns sort descending first, text and date columns ascending first. Example: `apps/case/src/entity/details/sequencing-informations-card.browser.test.tsx`.

## Commands (from `frontend/`)

| Command               | Runs                                                                                         |
| --------------------- | -------------------------------------------------------------------------------------------- |
| `npm test`            | The `unit`, `storybook` and `browser` projects, Chromium from the Playwright Docker image     |
| `npm run test:unit`   | The `unit` project only, in Node, without Docker                                             |
| `npm run test:update` | Same as `npm test`, and (re)writes the reference screenshots                                 |

`npm test` takes Vitest arguments: `npm test -- --project browser`, `npm test -- <file name part>`. The JUnit report and the failure captures go to `test-results/vitest/` at the portal root. Reference screenshots, light and dark, come only from the Docker image, so that a capture never depends on the host OS.

## Known pitfalls

- A new folder of test helpers must be in the `include` of `components/tsconfig.json`, otherwise the `@/…` aliases do not resolve and Vite fails with "Failed to fetch dynamically imported module".
- The story locale resets to `en` through `initialGlobals`; anything set in a `useEffect` (locale, data) needs `findBy…`, not `getBy…`.
- Do not assert an attribute that CSS overrides (e.g. an icon `width` under `[&_svg]:size-3`): the test passes while the screen does not change.
- Vitest mutates the browser config it receives: each project gets its own `browser()` object in `frontend/vitest.config.ts`.
- `vi.useFakeTimers` did not seem to reach the component's `setTimeout` in a browser test (the favorites undo window ran in real time). Mark the end of a delay with an observable event instead (a second action started after the first, as in `favorite-facets.browser.test.tsx`), or prove the fakes apply with a counter-check that shortens the delay.
- Going back to a state already fetched (an operator toggled back, a filter removed) is served from the SWR cache: no new request leaves, so `expect.poll(lastBody)` keeps the previous one. Assert the request on the way out and what is shown on the way back.
- An `initialEntry` that does not match `path` renders the `navigated-away` marker of `renderWithProviders` instead of the component: the test then fails on a missing element, far from the cause.
- A config given to `renderWithProviders` mirrors the portal config of the same entry (e.g. a numerical aggregation with its `defaults`): a field the components read without a guard crashes the render, and the test fails far from the cause.
- A mocked row or response gives every field a request is built from (`seq_id`, `task_id`…): the generated client throws on a missing required parameter before sending, SWR swallows the error, and the test only sees that no request left.
- A confirmation reopened during its closing animation puts its button under the overlay, and the click times out now and then. After Cancel, wait for the confirmation's own role to leave the document: `alertdialog` for the shared `AlertDialog` (`alert-dialog-provider.tsx`, e.g. Clear all), `dialog` for a `Popover` (e.g. a query's delete). Waiting on the wrong role passes at once.
- A control shown only on hover (`pointer-events-none` until `group-hover`) is clicked after hovering its container, or reached by keyboard (`Enter` on the focused button). A tooltip stays open, and reopens after `Escape`, while the pointer rests on its trigger: hover a neutral element (a label) before the next hover.

## Before calling the test done

1. Run it and see it pass.
2. **Both languages**: if an assertion reads translated text, the `…French` twin exists and passes, with the French text spelled out (not read from `t()`).
3. **Accessibility**: the stories pass axe in `error` mode with no `a11y: { test: 'todo' }` added; any new interactive element has an accessible name translated under `a11y.<component>.<action>` in both `en.json` and `fr.json`.
4. **Counter-check**: break the code under test (a label, an icon, a request parameter, an `aria-label`) and see the test fail, then revert. Set up a state where the behaviours you tell apart give different results (two filters for Clear all, the pill of a non-active query): a test where both give the same result proves nothing.
5. **When the test replaces a Cypress check**: before deleting a spec, map each of its `it`, and each thing it asserts (request, state, what is shown), to the test that now covers it, or to the reason it stays in Cypress; an assertion left without either is a gap, even when the spec as a whole looks migrated. Then delete the replaced `it`, delete the POM method nobody calls any more, and remove the spec from the shard lists if it is now empty. Give the mapping in the PR description.
