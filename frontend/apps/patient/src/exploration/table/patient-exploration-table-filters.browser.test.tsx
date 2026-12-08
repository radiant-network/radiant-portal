import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { PatientFilters, SearchCriterion } from '@/api/api';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { worker } from '@/components/tests/setup-browser';

import FiltersGroupForm from './patient-exploration-table-filters';

const PATIENT_FILTERS: PatientFilters = {
  vital_status: [],
  organization_code: [],
  cns_integrated_diagnosis: [{ key: 'Medulloblastoma, SHH-activated', label: 'Medulloblastoma, SHH-activated' }],
  cns_diagnosis_category: [
    { key: 'Medulloblastoma', label: 'Medulloblastoma' },
    { key: 'Atypical teratoid/rhabdoid tumor', label: 'Atypical teratoid/rhabdoid tumor' },
    { key: 'Ependymoma', label: 'Ependymoma' },
  ],
  age_at_initial_dx_group: [],
  chemotherapy_agents: [],
  got_radiation_ever: [],
  diagnosis_type_cohort: [],
} as unknown as PatientFilters;

function getFilterKeys(container: HTMLElement) {
  return Array.from(container.querySelectorAll('[data-cy^="filter-button-"]')).map(button =>
    button.getAttribute('data-cy')?.replace('filter-button-', ''),
  );
}

async function renderFilters() {
  worker.use(http.get('*/api/:tenant/patients/filters', () => HttpResponse.json(PATIENT_FILTERS)));
  const setSearchCriteria = vi.fn<(searchCriteria: SearchCriterion[]) => void>();
  const screen = await renderWithProviders(<FiltersGroupForm loading={false} setSearchCriteria={setSearchCriteria} />);
  return { screen, setSearchCriteria };
}

describe('Patient exploration filters', () => {
  it('shows the default filters in order, the others under More', async () => {
    const { screen } = await renderFilters();
    await expect.element(screen.getByRole('button', { name: 'Diagnosis category' })).toBeVisible();

    expect(getFilterKeys(screen.container)).toEqual([
      'organization_code',
      'cns_diagnosis_category',
      'cns_integrated_diagnosis',
      'age_at_initial_dx_group',
      'vital_status',
      'more',
    ]);

    await userEvent.click(screen.getByRole('button', { name: 'More' }));
    const moreOptions = screen
      .getByRole('option')
      .elements()
      .map(option => option.textContent?.trim());
    expect(moreOptions).toEqual(['Chemotherapy agents', 'Radiation', 'Cohort']);
  });

  it('keeps a filter added from More in the filter row', async () => {
    const { screen } = await renderFilters();
    await userEvent.click(screen.getByRole('button', { name: 'More' }));
    await userEvent.click(screen.getByRole('option', { name: 'Radiation' }));

    await expect.poll(() => getFilterKeys(screen.container)).toContain('got_radiation_ever');
  });

  it('keeps a filter added from More with no value after leaving the page', async () => {
    const { screen } = await renderFilters();
    await userEvent.click(screen.getByRole('button', { name: 'More' }));
    await userEvent.click(screen.getByRole('option', { name: 'Radiation' }));
    await expect.poll(() => getFilterKeys(screen.container)).toContain('got_radiation_ever');

    await screen.unmount();
    const { screen: returned } = await renderFilters();

    await expect.poll(() => getFilterKeys(returned.container)).toContain('got_radiation_ever');
  });

  it('keeps a filter from More with a saved value after the default filters', async () => {
    localStorage.setItem('patient-exploration-filters', JSON.stringify({ chemotherapy_agents: ['Cisplatin'] }));
    const { screen } = await renderFilters();
    await expect.element(screen.getByRole('button', { name: 'Diagnosis category' })).toBeVisible();

    expect(getFilterKeys(screen.container)).toEqual([
      'organization_code',
      'cns_diagnosis_category',
      'cns_integrated_diagnosis',
      'age_at_initial_dx_group',
      'vital_status',
      'chemotherapy_agents',
      'more',
    ]);
  });

  it('lists the categories in alphabetical order and filters on the selected one', async () => {
    const { screen, setSearchCriteria } = await renderFilters();
    await userEvent.click(screen.getByRole('button', { name: 'Diagnosis category' }));

    const options = screen
      .getByRole('option')
      .elements()
      .map(option => option.textContent?.trim());
    expect(options).toEqual(['Atypical teratoid/rhabdoid tumor', 'Ependymoma', 'Medulloblastoma']);

    await userEvent.hover(screen.getByText('Ependymoma'));
    await expect.element(page.getByRole('tooltip')).toHaveTextContent('Ependymoma');

    await userEvent.click(screen.getByRole('option', { name: 'Medulloblastoma' }));

    await expect
      .poll(() => setSearchCriteria.mock.lastCall?.[0])
      .toContainEqual({ field: 'cns_diagnosis_category', value: ['Medulloblastoma'] });
  });
});
