import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';

import type { SearchCriterion, VariantCasesFilters } from '@/api/api';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { worker } from '@/components/tests/setup-browser';
import { clickDataCy, selectFilterOption } from '@/components/tests/table-filters';

import UninterpretedCasesTableFilters from './uninterpreted-cases-table-filters';

const CASES_FILTERS: VariantCasesFilters = {
  analysis_catalog_code: [{ key: 'WGA', label: 'Whole Genome Analysis' }],
  classification: [],
  diagnosis_lab_code: [
    { key: 'LDM-CHUSJ', label: 'LDM CHU Sainte-Justine' },
    { key: 'LDM-CHOP', label: 'LDM CHOP' },
  ],
  sex_code: [{ key: 'female', label: 'female' }],
  transmission_mode: [],
  zygosity: [],
};

async function renderFilters() {
  worker.use(http.get('*/api/:tenant/variants/germline/cases/filters', () => HttpResponse.json(CASES_FILTERS)));
  const setSearchCriteria = vi.fn<(criteria: SearchCriterion[]) => void>();
  const screen = await renderWithProviders(
    <UninterpretedCasesTableFilters loading={false} searchCriteria={[]} setSearchCriteria={setSearchCriteria} />,
  );
  await expect.poll(() => getFilterKeys(screen.container)).toContain('more');
  return { screen, lastCriteria: () => setSearchCriteria.mock.lastCall?.[0] };
}

function getFilterKeys(container: HTMLElement) {
  return Array.from(container.querySelectorAll('[data-cy^="filter-button-"]')).map(button =>
    button.getAttribute('data-cy')?.replace('filter-button-', ''),
  );
}

const optionKeys = (key: string) =>
  Array.from(document.querySelectorAll(`[data-cy^="filter-option-${key}-"]`)).map(option =>
    option.getAttribute('data-cy')?.replace(`filter-option-${key}-`, ''),
  );

describe('Uninterpreted cases filters', () => {
  it('keeps a filter added from More with no value after leaving the page', async () => {
    const { screen } = await renderFilters();
    await userEvent.click(screen.getByRole('button', { name: 'More' }));
    await userEvent.click(screen.getByRole('option', { name: 'Sex' }));
    await expect.poll(() => getFilterKeys(screen.container)).toContain('sex_code');

    await screen.unmount();
    const { screen: returned } = await renderFilters();

    await expect.poll(() => getFilterKeys(returned.container)).toContain('sex_code');
  });

  it('shows the default filters in order, then More', async () => {
    const { screen } = await renderFilters();

    expect(getFilterKeys(screen.container)).toEqual([
      'diagnosis_lab_code',
      'filter_is_pass',
      'zygosity',
      'transmission_mode',
      'more',
    ]);
  });

  it('renders one option per bucket of the filters response', async () => {
    await renderFilters();

    await clickDataCy('filter-button-diagnosis_lab_code');

    await expect
      .poll(() => optionKeys('diagnosis_lab_code').sort())
      .toEqual(CASES_FILTERS.diagnosis_lab_code.map(({ key }) => key).sort());
  });

  it('renders the Pass and Fail options of the boolean filter', async () => {
    await renderFilters();

    await clickDataCy('filter-button-filter_is_pass');

    await expect.poll(() => optionKeys('filter_is_pass').sort()).toEqual(['false', 'true']);
  });

  it('sends the selected boolean filter', async () => {
    const { lastCriteria } = await renderFilters();

    await selectFilterOption('filter_is_pass', 'true');

    await expect.poll(lastCriteria).toEqual([{ field: 'filter_is_pass', value: ['true'] }]);
  });

  it('sends the typed phenotype as a contains criterion', async () => {
    const { lastCriteria } = await renderFilters();

    await userEvent.fill(document.querySelector<HTMLElement>('[data-cy="phenotype-cases-filter"]')!, 'seizure');

    await expect
      .poll(lastCriteria, { timeout: 3000 })
      .toEqual([{ field: 'phenotypes_term', operator: 'contains', value: ['seizure'] }]);
  });
});
