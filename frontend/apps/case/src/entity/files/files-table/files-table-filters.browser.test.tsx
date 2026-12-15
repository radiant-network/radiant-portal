import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import type { DocumentFilters, SearchCriterion } from '@/api/api';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { worker } from '@/components/tests/setup-browser';
import { clickDataCy, selectFilterOption } from '@/components/tests/table-filters';

import FilesTableFilters from './files-table-filters';

const bucket = (key: string) => ({ key, label: key, count: 1 });

const DOCUMENT_FILTERS: DocumentFilters = {
  relationship_to_proband_code: [bucket('proband')],
  data_type_code: [bucket('alignment')],
  format_code: [bucket('cram'), bucket('vcf'), bucket('tsv')],
};

const DEFAULT_FILTERS = ['format_code', 'data_type_code', 'relationship_to_proband_code'];

const filterKeys = () =>
  Array.from(document.querySelectorAll('[data-cy^="filter-button-"]')).map(button =>
    button.getAttribute('data-cy')?.replace('filter-button-', ''),
  );
const optionKeys = (key: string) =>
  Array.from(document.querySelectorAll(`[data-cy^="filter-option-${key}-"]`)).map(option =>
    option.getAttribute('data-cy')?.replace(`filter-option-${key}-`, ''),
  );
const badge = (key: string) => document.querySelector(`[data-cy="filter-badge-${key}"]`);

async function renderFilters() {
  worker.use(http.get('*/api/:tenant/cases/:caseId/documents/filters', () => HttpResponse.json(DOCUMENT_FILTERS)));
  const setSearchCriteria = vi.fn<(criteria: SearchCriterion[]) => void>();
  await renderWithProviders(<FilesTableFilters caseId={1} setSearchCriteria={setSearchCriteria} />);
  await expect.poll(filterKeys).toHaveLength(DEFAULT_FILTERS.length);
  return { lastCriteria: () => setSearchCriteria.mock.lastCall?.[0] };
}

describe('Case FilesTableFilters', () => {
  it('shows the default filters in order', async () => {
    await renderFilters();

    expect(filterKeys()).toEqual(DEFAULT_FILTERS);
  });

  it('renders one option per bucket of the filters response', async () => {
    await renderFilters();

    await clickDataCy('filter-button-format_code');

    await expect
      .poll(() => optionKeys('format_code').sort())
      .toEqual(DOCUMENT_FILTERS.format_code.map(({ key }) => key).sort());
  });

  it('sends the selected format, then removes it with the Clear of its filter', async () => {
    const { lastCriteria } = await renderFilters();

    await clickDataCy('filter-button-format_code');
    await clickDataCy('filter-option-format_code-cram');
    await expect.poll(lastCriteria).toEqual([{ field: 'format_code', value: ['cram'] }]);
    await clickDataCy('filter-clear-format_code');

    await expect.poll(lastCriteria).toEqual([]);
    expect(badge('format_code')).toBeNull();
  });

  it('removes every filter with Clear', async () => {
    const { lastCriteria } = await renderFilters();

    await selectFilterOption('format_code', 'cram');
    await selectFilterOption('data_type_code', 'alignment');
    await expect.poll(() => lastCriteria()?.length).toBe(2);
    await clickDataCy('table-filters-clear');

    await expect.poll(lastCriteria).toEqual([]);
    expect(badge('format_code')).toBeNull();
    expect(badge('data_type_code')).toBeNull();
  });
});
