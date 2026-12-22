import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';

import type { CaseFilters, SearchCriterion } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import { httpCaseAutocompleteResponse, httpCaseFiltersApiResponse } from '@/components/stories/api/api-case';
import { renderWithProviders, TEST_TENANT } from '@/components/tests/render-with-providers';
import { worker } from '@/components/tests/setup-browser';
import { clickDataCy, selectFilterOption } from '@/components/tests/table-filters';

import { PROTECTED_LAYOUT_ROUTE_ID } from '../../components/case-assignment';

import TableFilters, { ADDED_FILTERS_STORAGE_KEY } from './case-exploration-table-filters';

function getFilterKeys(container: HTMLElement) {
  return Array.from(container.querySelectorAll('[data-cy^="filter-button-"]')).map(button =>
    button.getAttribute('data-cy')?.replace('filter-button-', ''),
  );
}

const badge = (key: string) => document.querySelector(`[data-cy="filter-badge-${key}"]`);
const optionKeys = (key: string) =>
  Array.from(document.querySelectorAll(`[data-cy^="filter-option-${key}-"]`)).map(option =>
    option.getAttribute('data-cy')?.replace(`filter-option-${key}-`, ''),
  );

const bucket = (key: string, label = key) => ({ key, label, count: 1 });

const CASE_FILTERS: CaseFilters = {
  assignee_id: [
    { user_id: 'test-user', first_name: 'Test', last_name: 'User' },
    { user_id: 'user-2', first_name: 'Jane', last_name: 'Doe' },
  ],
  priority_code: [bucket('asap'), bucket('routine'), bucket('stat'), bucket('urgent')],
  status_code: [bucket('submitted'), bucket('in_progress')],
  case_type: [bucket('germline_family'), bucket('somatic')],
  diagnosis_lab_code: [bucket('LDM-CHUSJ', 'LDM CHU Sainte-Justine')],
  analysis_catalog_code: [bucket('WGA', 'Whole Genome Analysis')],
  study_code: [bucket('N1', 'NeuroDev Phase I'), bucket('N2', 'NeuroDev Phase II')],
  ordering_organization_code: [],
  panel_code: [],
  life_status_code: [],
  case_category_code: [],
};

/** Renders the filters with `CASE_FILTERS` for the user `sub`, once loaded; `lastCriteria` reads the last search sent. */
async function renderCaseFilters(sub = 'test-user') {
  worker.use(http.get('*/api/:tenant/cases/filters', () => HttpResponse.json(CASE_FILTERS)));
  const setSearchCriteria = vi.fn<(criteria: SearchCriterion[]) => void>();
  const screen = await renderWithProviders(<TableFilters loading={false} setSearchCriteria={setSearchCriteria} />, {
    routeId: PROTECTED_LAYOUT_ROUTE_ID,
    loaderData: { sub },
  });
  await expect.poll(() => getFilterKeys(screen.container)).toContain('more');
  return { screen, lastCriteria: () => setSearchCriteria.mock.lastCall?.[0] };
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
    await userEvent.click(screen.getByRole('option', { name: 'Study' }));
    await expect.poll(() => getFilterKeys(screen.container)).toContain('study_code');

    await screen.unmount();
    const returned = await renderFilters();

    await expect.poll(() => getFilterKeys(returned.container)).toContain('study_code');
  });

  it('shows a stored project_code added filter as study_code', async () => {
    worker.use(http.get('*/api/:tenant/cases/filters', httpCaseFiltersApiResponse));
    localStorage.setItem(ADDED_FILTERS_STORAGE_KEY, JSON.stringify({ keys: ['project_code'] }));
    const screen = await renderFilters();

    await expect.poll(() => getFilterKeys(screen.container)).toContain('study_code');
  });

  it('does not bring back the cleared filters when adding another one', async () => {
    worker.use(http.get('*/api/:tenant/cases/filters', httpCaseFiltersApiResponse));
    localStorage.setItem(ADDED_FILTERS_STORAGE_KEY, JSON.stringify({ keys: ['study_code'] }));
    const screen = await renderFilters();
    await expect.poll(() => getFilterKeys(screen.container)).toContain('study_code');

    await userEvent.click(screen.getByRole('button', { name: 'Clear' }));
    await expect.poll(() => getFilterKeys(screen.container)).not.toContain('study_code');
    await userEvent.click(screen.getByRole('button', { name: 'More' }));
    await userEvent.click(screen.getByRole('option', { name: 'Prescribing Institution' }));
    await expect.poll(() => getFilterKeys(screen.container)).toContain('ordering_organization_code');

    await screen.unmount();
    const returned = await renderFilters();

    await expect.poll(() => getFilterKeys(returned.container)).toContain('ordering_organization_code');
    expect(getFilterKeys(returned.container)).not.toContain('study_code');
  });
});

describe('CaseExplorationTableFilters configuration', () => {
  it('shows the default filters in order, then More', async () => {
    const { screen } = await renderCaseFilters();

    expect(getFilterKeys(screen.container)).toEqual([
      'assignee_id',
      'priority_code',
      'status_code',
      'case_type',
      'diagnosis_lab_code',
      'analysis_catalog_code',
      'more',
    ]);
  });

  it('renders one option per bucket of the filters response', async () => {
    await renderCaseFilters();

    await clickDataCy('filter-button-priority_code');

    await expect
      .poll(() => optionKeys('priority_code').sort())
      .toEqual(CASE_FILTERS.priority_code.map(({ key }) => key).sort());
  });

  it('renders the options of a key-label filter as key - label', async () => {
    localStorage.setItem(ADDED_FILTERS_STORAGE_KEY, JSON.stringify({ keys: ['study_code'] }));
    await renderCaseFilters();

    await clickDataCy('filter-button-study_code');

    for (const { key, label } of CASE_FILTERS.study_code) {
      await expect
        .poll(
          () =>
            document.querySelector(`[data-cy="filter-option-study_code-${key}"]`)?.closest('[cmdk-item]')?.textContent,
        )
        .toContain(`${key} - ${label}`);
    }
  });
});

describe('CaseExplorationTableFilters search criteria', () => {
  it('sends the selected status', async () => {
    const { lastCriteria } = await renderCaseFilters();

    await selectFilterOption('status_code', 'submitted');

    await expect.poll(lastCriteria).toEqual([{ field: 'status_code', value: ['submitted'] }]);
  });

  it('removes the status cleared from its filter', async () => {
    const { lastCriteria } = await renderCaseFilters();

    await clickDataCy('filter-button-status_code');
    await clickDataCy('filter-option-status_code-submitted');
    await expect.poll(lastCriteria).toEqual([{ field: 'status_code', value: ['submitted'] }]);
    expect(badge('status_code')).not.toBeNull();
    await clickDataCy('filter-clear-status_code');

    await expect.poll(lastCriteria).toEqual([]);
    expect(badge('status_code')).toBeNull();
  });

  it('removes every filter with Clear', async () => {
    const { lastCriteria } = await renderCaseFilters();

    await selectFilterOption('status_code', 'submitted');
    await expect.poll(lastCriteria).toEqual([{ field: 'status_code', value: ['submitted'] }]);
    expect(badge('status_code')).not.toBeNull();
    await clickDataCy('table-filters-clear');

    await expect.poll(lastCriteria).toEqual([]);
    expect(badge('status_code')).toBeNull();
  });

  it('sends a stored project_code filter as study_code', async () => {
    localStorage.setItem('case-exploration-filters', JSON.stringify({ project_code: ['N1'] }));
    const { lastCriteria } = await renderCaseFilters();

    await expect.poll(lastCriteria).toEqual([{ field: 'study_code', value: ['N1'] }]);
  });

  it('sends the selected case type', async () => {
    const { lastCriteria } = await renderCaseFilters();

    await selectFilterOption('case_type', 'germline_family');

    await expect.poll(lastCriteria).toEqual([{ field: 'case_type', value: ['germline_family'] }]);
  });
});

describe('CaseExplorationTableFilters assignee', () => {
  it('lists Unassigned first', async () => {
    await renderCaseFilters();

    await clickDataCy('filter-button-assignee_id');

    await expect
      .poll(() => document.querySelector('[data-cy^="filter-option-assignee_id-"]')?.getAttribute('data-cy'))
      .toBe('filter-option-assignee_id-not-assign');
  });

  it('sends the selected assignee, then nothing once cleared', async () => {
    const { lastCriteria } = await renderCaseFilters();

    await clickDataCy('filter-button-assignee_id');
    await clickDataCy('filter-option-assignee_id-user-2');
    await expect.poll(lastCriteria).toEqual([{ field: 'assignee_id', value: ['user-2'] }]);
    expect(badge('assignee_id')).not.toBeNull();
    await clickDataCy('filter-clear-assignee_id');

    await expect.poll(lastCriteria).toEqual([]);
    expect(badge('assignee_id')).toBeNull();
  });

  it.each([
    ['shows', 'test-user', true],
    ['hides', 'not-an-assignee', false],
  ])('%s the My cases switch for the user %s', async (_, sub, shown) => {
    await renderCaseFilters(sub);

    expect(!!document.querySelector('[data-cy="filter-switch-my-cases"]')).toBe(shown);
  });
});

describe('CaseExplorationTableFilters autocomplete', () => {
  it('lists each suggestion of the autocomplete response', async () => {
    const suggestions = [
      { type: 'case_id', value: '1225' },
      { type: 'patient_id', value: '1001' },
      { type: 'submitter_patient_id', value: 'MRN-1' },
      { type: 'proband_submitter_sample_ids', value: 'S1' },
      { type: 'run_name', value: 'RUN-1' },
      { type: 'other_field', value: 'OTHER-1' },
    ];
    worker.use(http.get('*/api/:tenant/cases/autocomplete', () => HttpResponse.json(suggestions)));
    const { screen } = await renderCaseFilters();

    await userEvent.type(screen.getByPlaceholder('Case, patient, MRN, sample or run'), '1');

    for (const { type, value } of suggestions) {
      await expect
        .poll(() => document.querySelector(`[data-cy="table-filters-search-item-${value}::${type}"]`))
        .not.toBeNull();
    }
  });
});
