import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';

import type { VariantCasesFilters } from '@/api/api';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { worker } from '@/components/tests/setup-browser';

import UninterpretedCasesTableFilters from './uninterpreted-cases-table-filters';

const CASES_FILTERS: VariantCasesFilters = {
  analysis_catalog_code: [{ key: 'WGA', label: 'Whole Genome Analysis' }],
  classification: [],
  diagnosis_lab_code: [],
  sex_code: [{ key: 'female', label: 'female' }],
  transmission_mode: [],
  zygosity: [],
};

function renderFilters() {
  worker.use(http.get('*/api/:tenant/variants/germline/cases/filters', () => HttpResponse.json(CASES_FILTERS)));
  return renderWithProviders(
    <UninterpretedCasesTableFilters loading={false} searchCriteria={[]} setSearchCriteria={() => {}} />,
  );
}

function getFilterKeys(container: HTMLElement) {
  return Array.from(container.querySelectorAll('[data-cy^="filter-button-"]')).map(button =>
    button.getAttribute('data-cy')?.replace('filter-button-', ''),
  );
}

describe('Uninterpreted cases filters', () => {
  it('keeps a filter added from More with no value after leaving the page', async () => {
    const screen = await renderFilters();
    await userEvent.click(screen.getByRole('button', { name: 'More' }));
    await userEvent.click(screen.getByRole('option', { name: 'Sex' }));
    await expect.poll(() => getFilterKeys(screen.container)).toContain('sex_code');

    await screen.unmount();
    const returned = await renderFilters();

    await expect.poll(() => getFilterKeys(returned.container)).toContain('sex_code');
  });
});
