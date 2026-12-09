# CLAUDE.md — Cypress Tests

This file provides guidance to Claude Code when working in the `cypress/` directory.

## Overview

End-to-end (E2E) and API test suite for the Radiant Portal. Tests run against a live QA environment using Cypress with a Page Object Model (POM) pattern.

Base URLs (portal, API, Keycloak) and tenant/realm/client identifiers are **not hardcoded here** — they live in the `expose`/`baseUrl` blocks of `cypress.config.ts` and are overridable through `.env` (see [Environment](#environment) below). Check those sources for the current values rather than trusting any URL pasted into docs.

## Directory Structure

Top-level layout (browse the actual folders for the current feature/resource breakdown — the per-feature subfolders evolve and aren't enumerated here):

| Folder | Role |
|---|---|
| `api/` | API tests, organized by resource (one subfolder per resource, nested by operation: search, count, batch, …) |
| `e2e/` | E2E UI tests, organized by feature/page (one subfolder per page or entity tab) |
| `pom/pages/` | Page Object Model — one file per page/component |
| `pom/shared/` | Cross-page POM utilities: `Selectors.ts`, `Data.ts`, `Utils.ts`, `Texts.ts` |
| `support/` | Custom commands (`commands.ts` UI, `apiCommands.ts` API), global setup (`e2e.js`), runtime shared data (`globalData.js`), and TS command defs (`index.d.ts`) |
| `fixtures/` | JSON request/response templates |
| `plugins/` | Cypress plugin setup (env var loading) |

Config lives at repo root: `cypress.config.ts`.

## Running Tests

Core Cypress invocation patterns (the `--spec` glob targets any folder/file under `cypress/`):

```bash
npx cypress open                                          # interactive UI
npx cypress run                                           # all tests headless
npx cypress run --spec "cypress/e2e/Cases/Columns.cy.ts"  # a single spec
npx cypress run --spec "cypress/api/**/*.cy.ts"           # a subtree (e.g. API only)
```

Cypress-related npm scripts (formatting, type-checking, CI runs) are defined in the repo-root `package.json` — run `npm run` to list the current ones rather than relying on a copy here.

## Environment

Config and env wiring: `cypress.config.ts` (defaults in `expose`/`baseUrl`) and `cypress/plugins/index.ts` (reads env vars with fallbacks). Environment variables are loaded from `.env` at repo root. Sensitive values required:
- `CYPRESS_USER_USERNAME`, `CYPRESS_USER_PASSWORD` — test user credentials
- `KEYCLOAK_CLIENT_SECRET` — OAuth client secret

Non-sensitive values (URLs, tenant, realm, client) are fixed in the `expose` block of `cypress.config.ts` — env vars no longer override them; only `CYPRESS_BASE_URL` selects the target portal (QA, a Ferlease, a local portal). Every target uses the `radiant-local` client (excluded from secret rotation): `keycloak_redirect_uri` decouples the `cy.login()` redirect from `baseUrl`, so its single whitelisted URI covers them all.

## Page Object Model (POM) Pattern

Each page object in `pom/pages/` exports an object with:

- **`tableColumns[]`** — Column metadata (id, name, apiField, sortable, pinnable, tooltip, position)
- **`actions`** — Methods that perform user interactions
- **`validations`** — Methods that assert expected state

```typescript
// Example: pom/pages/CasesTable.ts
export default {
  tableColumns: [
    { id: 'case_id', name: 'Case ID', sortable: true, pinnable: true, ... },
  ],
  actions: {
    clickRow(caseId: string) { ... },
  },
  validations: {
    shouldShowColumnContent(columnId, expected) { ... },
  },
};
```

Shared POM utilities in `pom/shared/`:
- **`Selectors.ts`** — 60+ reusable CSS/data-cy selectors (`CommonSelectors`)
- **`Data.ts`** — Test data constants (case IDs, patient info, expected values)
- **`Utils.ts`** — Helpers: `buildBilingualRegExp()`, `getColumnPosition()`, `getDateTime()`, etc.
- **`Texts.ts`** — Bilingual EN/FR text constants for validation

## Custom Cypress Commands

### UI Commands (`support/commands.ts`)

| Command | Purpose |
|---|---|
| `cy.login()` | OAuth login via Keycloak (with session caching) |
| `cy.logout()` | Logout |
| `cy.visitCasesPage()`, `cy.visitFilesPage()`, etc. | Navigate to specific pages |
| `cy.visitAndIntercept(url, method, routeAlias)` | Navigate and set up API intercept. `url` is an app path without the tenant prefix (e.g. `/case`); the `api_tenant` segment is prepended automatically |
| `cy.clickAndWait(selector)` | Click then wait for load spinner to disappear |
| `cy.waitWhileLoad(ms)` | Poll for `.animate-pulse` disappearance |
| `cy.sortTableAndIntercept(column, routeAlias)` | Click column header + wait for API |
| `cy.pinColumn()` / `cy.unpinColumn()` | Pin/unpin table columns |
| `cy.resetColumns()` | Reset column visibility and order |
| `cy.hideColumn()` / `cy.showColumn()` | Toggle column visibility |
| `cy.setLang('EN'\|'FR')` | Switch UI language |
| `cy.validateTableFirstRowContent(colIdx, expected)` | Assert cell text content |
| `cy.shouldBePinned(position)` | Assert a column's pin state |

### API Commands (`support/apiCommands.ts`)

| Command | Purpose |
|---|---|
| `cy.getToken()` | Password grant → returns access_token |
| `cy.apiCall(method, path, body, token)` | Authenticated request with auto-retry on 500. `path` is tenant-scoped without the tenant prefix (e.g. `cases/search`); the tenant segment (`api_tenant`) is prepended automatically |
| `cy.apiCallInTenant(tenant, method, path, body, token)` | Same as `apiCall`, against an explicit tenant. Only for data that does not exist in `api_tenant` (assignment candidates need cases in two diagnostic labs, which only `radiant` has) |
| `cy.validateAcceptedBatchResponse(resp, type)` | Assert batch creation response structure |
| `cy.validateSuccessBatchProcessed(resp)` | Assert completed batch (status=SUCCESS) |
| `cy.validateReport(resp, level, code, msg, path)` | Assert error/warning/info in report |
| `cy.validateSummary(resp, created, updated, ...)` | Assert batch summary counts |
| `cy.mockUiPreferences()` | Runs before every test (`support/e2e.js`): the query builder, saved filter selection and data table preferences stay in memory for the test and never reach the shared account, so no spec resets or cleans them up. A page reads only what the test saved before it loaded (`cy.reload()` to read it back) |

## Authentication

Two distinct auth flows:

1. **E2E tests** — OAuth code flow via `cy.login()`. Uses `cy.origin()` for cross-origin Keycloak. Sessions are cached to avoid re-login per test.
2. **API tests** — Password grant via `cy.getToken()`. Returns bearer token passed to `cy.apiCall()`.

Token and global data are cached in `.cached-data.json` between runs (managed by `support/e2e.js`).

## Common Test Patterns

### E2E test structure

```typescript
describe('Feature', () => {
  beforeEach(() => {
    cy.login();
    cy.visitCasesPage();
    cy.setLang('EN');
    cy.resetColumns();
  });

  it('should display column data', () => {
    cy.validateTableFirstRowContent(colIdx, expectedData);
  });

  it('should sort by column', () => {
    cy.sortTableAndIntercept('column_id', 'routeAlias');
    cy.wait('@routeAlias');
    // assert order
  });
});
```

### API test structure

```typescript
it('should create a batch', () => {
  cy.getToken().then((token) => {
    cy.apiCall('POST', 'patients/batch?dry_run=true', body, token).then((resp) => {
      cy.validateAcceptedBatchResponse(resp, 'patient');
    });
  });
});
```

### Waiting for page load

Avoid using hardcoded `cy.wait(ms)`. Use `cy.waitWhileLoad()` which polls for the `.animate-pulse` spinner to disappear, or use intercept + `cy.wait('@alias')` to wait for specific API calls.

## Writing New Tests

1. **New page/feature** — Create a page object in `pom/pages/`, add selectors to `pom/shared/Selectors.ts` if reusable, add test data to `pom/shared/Data.ts`.
2. **New E2E spec** — Place in the appropriate `e2e/{Feature}/` folder. Follow the `beforeEach` login + navigate.
3. **New API spec** — Place in `api/{Resource}/`. Use `cy.getToken()` + `cy.apiCall()`.
4. **New custom command** — Add to `support/commands.ts` (UI) or `support/apiCommands.ts` (API), and update type definitions in `support/index.d.ts`.

## Entity Page Validation Tests

Pattern for tests that validate an entity-detail page (one tab = one set of cards/sections, e.g. `VariantEntity/Overview`). Reference implementation: `e2e/VariantEntity/Overview/` + `pom/pages/VariantEntity_Overview.ts`.

### Folder & file naming

```
e2e/<Entity>/<Tab>/
├── <Card>_InformationDisplayed.cy.ts   # text/value content per field
├── <Card>_Hyperlinks.cy.ts              # href assertions
└── …                                    # one spec file per (Card × Concern)
```

- One `describe` per file, one `it` per field/link.
- `setupTest()` local helper does `cy.login()` + visit. Each `it` calls `setupTest()` (clean state per test).

### POM organisation

One file per tab: `pom/pages/<Entity>_<Tab>.ts`. Top-level shape:

```ts
const selectors = {
  tab: '[data-cy="<tab>-tab"]',
  <card>: {
    card: '[data-cy="<card>-card"]',
    // …card-specific function selectors (badge(key), row(id), …)
  },
};

export const <Entity>_<Tab> = {
  validations: { shouldHaveActiveTab, shouldHaveTitle },
  <card>: {
    actions:     { … },                  // user-triggered behaviours (clicks, dialog opens)
    validations: { shouldShowField, shouldHaveLink, … },
  },
};
```

`shouldShowField(fieldId, dataVariant)` pattern:

```ts
shouldShowField(fieldId: string, dataVariant: any) {
  if (isEmpty(dataVariant[fieldId])) {
    cy.get(`${selectors.<card>.card} ${CommonSelectors.datacy(fieldId)}`).should('not.exist');
  } else {
    switch (fieldId) {
      case '<special>': … break;        // e.g. list of badges, value with extra indicator
      default:
        cy.get(`${selectors.<card>.card} ${CommonSelectors.datacy(fieldId)}`).should('contain', dataVariant[fieldId]);
        break;
    }
  }
},
```

`shouldHaveLink(fieldId, dataVariant)` follows the same switch pattern and reads the URL from `getUrlLink(fieldId, dataVariant)`.

### Selectors

- Source code: add `data-cy` in **kebab-case** to each labelled field/link (e.g. `data-cy="gene-symbol"`, `data-cy="aa-change"`).
- POM lookups: use `CommonSelectors.datacy(fieldId)` — the helper converts the snake_case `fieldId` from `Data.ts`/API to kebab-case automatically, so the same key drives the data, the selector, and the test name.
- Compound queries: `${card} ${CommonSelectors.datacy(fieldId)}` (scoping to the card avoids accidental matches elsewhere on the page).

### Test data (`pom/shared/Data.ts`)

- **Reuse top-level fields first.** Add new fields directly under `variantGermline` (or the relevant entity object) when they map to API/variant data, not under a tab-specific sub-object.
- Only create `<entity>.overview = { … }` (or similar) for values that are **genuinely page-specific** and don't exist elsewhere (e.g. aggregated classification counts).
- **`null` means hidden.** A field set to `null` (or `[]`/`{}`) signals the helper that the DOM element should not exist. The convention is enforced symmetrically:
  - `shouldShowField` short-circuits to `should('not.exist')` when `isEmpty(value)` is true.
  - `validateTableFirstRowContent(null, …)` converts `null` to `'-'` to match the `EmptyField` fallback in tables.
- Type the new sub-objects (`as Type` or `satisfies Type`) so empty placeholders (`null`, `[]`) don't bake narrow types and break user-filled values later.

### Hyperlinks

- External link URLs built by the frontend are unit-tested in `frontend/components/lib/external-links.test.ts`; Cypress only keeps internal links (click and land on the page) and URLs that come from the API (e.g. CMC).
- Build hrefs via `getUrlLink(fieldId, data)` in `pom/shared/Utils.ts` rather than hardcoding URLs in the POM. Add a new `case` to `getUrlLink` for any new link source — keep all variant-URL construction in one switch.
- Same `fieldId` convention as `shouldShowField`: snake_case key that matches the data field.
- Internal app routes (e.g. `/variants/entity/{locus_id}?tab=…`) are valid `getUrlLink` cases too — keeps everything URL-related in one place. Prefix them with `/${Cypress.expose('api_tenant')}`: every protected route carries a tenant segment, so the rendered `href` is `/<api_tenant>/variants/entity/…`.

### Source code instrumentation

When the existing components don't expose enough `data-cy` to target every field/link reliably, add them in the source as part of the test PR. Keep them kebab-case and aligned with the data key (e.g. data field `aa_change` → `data-cy="aa-change"`). For nested shared components (e.g. `ClassificationSection`), expose an optional `dataCy` prop and let the parent pass it.

**Never introduce new DOM (no wrapper `<span>` / `<div>`) just to host a `data-cy`.** Always attach the attribute to an element that's already in the tree:

1. The existing labelled element (`<div>`, `<a>`, `<Link>`, `<Button>`, …) — preferred.
2. The custom component that already renders the target DOM node. Shared components that spread `...props` to their root element (e.g. anything extending `React.HTMLAttributes<HTMLDivElement>` like `TranscriptIdLink`, `ConsequenceIndicator`) accept `data-cy` directly: `<TranscriptIdLink data-cy="transcript-id" … />`.
3. If the existing element is rendered unconditionally but the test expects `not.exist` when empty, gate the attribute with the same condition: `data-cy={value ? 'aa-change' : undefined}` (React omits `undefined` attributes). Do **not** wrap the children in a span just to make the attribute disappear.

Wrapping with an extra `<span>` (or any layout-irrelevant element) pollutes the DOM, can break flex/grid layouts, and makes the snapshot harder to read.

## Conventions

- **File naming**: PascalCase for page objects (`CasesTable.ts`), PascalCase for specs (`Columns.cy.ts`)
- **Selectors**: Prefer `data-cy` attributes. `data-cy` values must be kebab-case (e.g. `data-cy="case-id-cell"`). Centralize reusable selectors in `CommonSelectors`.
- **Component test-hook prop naming**: when a custom component needs an *explicit* prop to receive its test hook (i.e. it does not transparently spread `...props` onto a single root DOM node — see Source code instrumentation §2), name that prop `dataCy` (camelCase) and apply it internally on the DOM as `data-cy={dataCy}`. Never declare a literal `'data-cy'` prop on a component. Reference pattern: `components/base/data-table/display-table.tsx`. For a prop bag that is spread onto a DOM-bound component (e.g. `alertDialog` `actionProps`/`cancelProps`), type it with `dataCy` and destructure it out to apply `data-cy` at the boundary — do not spread a `dataCy` key onto the DOM. Apply this convention consistently across all components.
- **Bilingual tests**: Use `buildBilingualRegExp()` from Utils when validating text that could be EN or FR.
- **Column testing**: Define column metadata in the POM (`tableColumns[]`), use `getColumnPosition()` to find columns dynamically rather than hardcoding indices.
- **Column settings**: default visibility, order, pinnable and pinned-by-default columns, sortable columns, labels and tooltips are tested in the `*-table-settings.browser.test.tsx` next to each table's settings in `frontend/apps/` (helper `frontend/components/tests/column-headers.tsx`). Cypress only keeps the "Hide and show column" and "Pin and unpin column" interactions.
- **Information displayed**: what each cell shows (text, badge, color, external link, empty value) is tested in the `*-table-row.browser.test.tsx` next to each table's settings in `frontend/apps/` (helper `frontend/components/tests/table-row.tsx`).
- **Sort**: clicking a header and checking the order against QA is not tested. In Vitest: a server-sorted table (`serverOptions.onSortingChange`) checks the sort request with MSW; a client-sorted table checks the row order of each sortable column (helper `frontend/components/tests/table-sort.ts`).
- **Smoke tests**: one `Smoke.cy.ts` per domain (e.g. `e2e/CaseEntity/Variants/Smoke.cy.ts`), one `it` per page: open the page against QA and check that at least one real row shows. Keep them fast: open the page by its URL, tab included (`?tab=files`), and assert once. No click, no `setLang`, no `showAllColumns`; the only interaction allowed is opening a modal that has no URL.
- **API retries**: `cy.apiCall()` auto-retries 500 errors (3 attempts). For async batch operations, poll until processed.
