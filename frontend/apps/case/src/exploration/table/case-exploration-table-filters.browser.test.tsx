import { http } from 'msw';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';

import i18n from '@/components/.storybook/i18n';
import { httpCaseAutocompleteResponse, httpCaseFiltersApiResponse } from '@/components/stories/api/api-case';
import { renderWithProviders, TEST_TENANT } from '@/components/tests/render-with-providers';
import { worker } from '@/components/tests/setup-browser';

import { PROTECTED_LAYOUT_ROUTE_ID } from '../../components/case-assignment';

import TableFilters, { ADDED_FILTERS_STORAGE_KEY } from './case-exploration-table-filters';

function getFilterKeys(container: HTMLElement) {
  return Array.from(container.querySelectorAll('[data-cy^="filter-button-"]')).map(button =>
    button.getAttribute('data-cy')?.replace('filter-button-', ''),
  );
}

/** Renders the filters and waits for the filter options to load: the filters only show once they have. */
async function renderFilters() {
  const screen = await renderWithProviders(<TableFilters loading={false} setSearchCriteria={() => {}} />, {
    routeId: PROTECTED_LAYOUT_ROUTE_ID,
    loaderData: { sub: 'test-user' },
  });
  await expect.poll(() => getFilterKeys(screen.container)).toContain('more');
  return screen;
}

describe('CaseExplorationTableFilters', () => {
  it('requests the autocomplete with the typed prefix', async () => {
    const autocompleteRequests: URL[] = [];
    worker.use(
      http.get('*/api/:tenant/cases/filters', httpCaseFiltersApiResponse),
      http.get('*/api/:tenant/cases/autocomplete', ({ request }) => {
        autocompleteRequests.push(new URL(request.url));
        return httpCaseAutocompleteResponse();
      }),
    );

    const screen = await renderWithProviders(<TableFilters loading={false} setSearchCriteria={() => {}} />, {
      routeId: PROTECTED_LAYOUT_ROUTE_ID,
      loaderData: { sub: 'test-user' },
    });
    await userEvent.type(screen.getByPlaceholder('Case, patient, MRN, sample or run'), '283');

    await expect.poll(() => autocompleteRequests.at(-1)?.searchParams.get('prefix')).toBe('283');
    const request = autocompleteRequests.at(-1)!;
    expect(request.pathname).toMatch(new RegExp(`/${TEST_TENANT}/cases/autocomplete$`));
    expect(request.searchParams.get('limit')).toBe('10');
  });

  it('shows the Analysis filter by default, right after Diagnostic lab, with Project still under More', async () => {
    worker.use(http.get('*/api/:tenant/cases/filters', httpCaseFiltersApiResponse));

    const screen = await renderWithProviders(<TableFilters loading={false} setSearchCriteria={() => {}} />, {
      routeId: PROTECTED_LAYOUT_ROUTE_ID,
      loaderData: { sub: 'test-user' },
    });
    await expect.element(screen.getByRole('button', { name: 'Analysis' })).toBeVisible();

    const filterKeys = Array.from(screen.container.querySelectorAll('[data-cy^="filter-button-"]')).map(button =>
      button.getAttribute('data-cy')?.replace('filter-button-', ''),
    );
    expect(filterKeys.indexOf('analysis_catalog_code')).toBe(filterKeys.indexOf('diagnosis_lab_code') + 1);
    expect(filterKeys).not.toContain('project_code');
  });

  it('translates the Pre/Postnatal and Vital Status options', async () => {
    worker.use(http.get('*/api/:tenant/cases/filters', httpCaseFiltersApiResponse));
    localStorage.setItem(
      'case-exploration-filters',
      JSON.stringify({ case_category_code: ['prenatal'], life_status_code: ['alive'] }),
    );
    await i18n.changeLanguage('fr');

    const screen = await renderFilters();
    await userEvent.click(screen.container.querySelector('[data-cy="filter-button-case_category_code"]')!);

    try {
      await expect.element(screen.getByText('Prénatal')).toBeVisible();
      await expect.element(screen.getByText('Postnatal')).toBeVisible();

      await userEvent.keyboard('{Escape}');
      await userEvent.click(screen.container.querySelector('[data-cy="filter-button-life_status_code"]')!);
      await expect.element(screen.getByText('Vivant')).toBeVisible();
      await expect.element(screen.getByText('Décédé')).toBeVisible();
      await expect.element(screen.getByText('Inconnu')).toBeVisible();
    } finally {
      localStorage.removeItem('case-exploration-filters');
      await i18n.changeLanguage('en');
    }
  });

  it('keeps a filter added from More with no value after leaving the page', async () => {
    worker.use(http.get('*/api/:tenant/cases/filters', httpCaseFiltersApiResponse));
    const screen = await renderFilters();
    await userEvent.click(screen.getByRole('button', { name: 'More' }));
    await userEvent.click(screen.getByRole('option', { name: 'Project' }));
    await expect.poll(() => getFilterKeys(screen.container)).toContain('project_code');

    await screen.unmount();
    const returned = await renderFilters();

    await expect.poll(() => getFilterKeys(returned.container)).toContain('project_code');
  });

  it('does not bring back the cleared filters when adding another one', async () => {
    worker.use(http.get('*/api/:tenant/cases/filters', httpCaseFiltersApiResponse));
    localStorage.setItem(ADDED_FILTERS_STORAGE_KEY, JSON.stringify({ keys: ['project_code'] }));
    const screen = await renderFilters();
    await expect.poll(() => getFilterKeys(screen.container)).toContain('project_code');

    await userEvent.click(screen.getByRole('button', { name: 'Clear' }));
    await expect.poll(() => getFilterKeys(screen.container)).not.toContain('project_code');
    await userEvent.click(screen.getByRole('button', { name: 'More' }));
    await userEvent.click(screen.getByRole('option', { name: 'Prescribing Institution' }));
    await expect.poll(() => getFilterKeys(screen.container)).toContain('ordering_organization_code');

    await screen.unmount();
    const returned = await renderFilters();

    await expect.poll(() => getFilterKeys(returned.container)).toContain('ordering_organization_code');
    expect(getFilterKeys(returned.container)).not.toContain('project_code');
  });
});
