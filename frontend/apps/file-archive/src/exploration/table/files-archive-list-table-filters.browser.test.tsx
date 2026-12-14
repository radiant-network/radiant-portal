import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import type { DocumentFilters, SearchCriterion } from '@/api/api';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { worker } from '@/components/tests/setup-browser';
import { clickDataCy, selectFilterOption } from '@/components/tests/table-filters';

import FilesTableFilters from './files-archive-list-table-filters';

const bucket = (key: string, label = key) => ({ key, label, count: 1 });

const DOCUMENT_FILTERS: DocumentFilters = {
  data_type_code: [bucket('alignment')],
  format_code: [bucket('cram'), bucket('vcf'), bucket('tsv')],
  relationship_to_proband_code: [bucket('proband')],
  diagnosis_lab_code: [bucket('LDM-CHUSJ', 'LDM CHU Sainte-Justine'), bucket('LDM-CHOP', 'LDM CHOP')],
  project_code: [bucket('N1', 'NeuroDev Phase I')],
};

const DEFAULT_FILTERS = [
  'project_code',
  'diagnosis_lab_code',
  'relationship_to_proband_code',
  'format_code',
  'data_type_code',
];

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
  worker.use(http.get('*/api/:tenant/documents/filters', () => HttpResponse.json(DOCUMENT_FILTERS)));
  const setSearchCriteria = vi.fn<(criteria: SearchCriterion[]) => void>();
  await renderWithProviders(<FilesTableFilters setSearchCriteria={setSearchCriteria} />);
  await expect.poll(filterKeys).toHaveLength(DEFAULT_FILTERS.length);
  return { lastCriteria: () => setSearchCriteria.mock.lastCall?.[0] };
}

describe('FilesArchiveListTableFilters', () => {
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

  it('renders the diagnostic lab options as key - label', async () => {
    await renderFilters();

    await clickDataCy('filter-button-diagnosis_lab_code');

    for (const { key, label } of DOCUMENT_FILTERS.diagnosis_lab_code!) {
      await expect
        .poll(
          () =>
            document.querySelector(`[data-cy="filter-option-diagnosis_lab_code-${key}"]`)?.closest('[cmdk-item]')
              ?.textContent,
        )
        .toContain(`${key} - ${label}`);
    }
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
    await selectFilterOption('diagnosis_lab_code', 'LDM-CHUSJ');
    await expect.poll(() => lastCriteria()?.length).toBe(2);
    await clickDataCy('table-filters-clear');

    await expect.poll(lastCriteria).toEqual([]);
    expect(badge('format_code')).toBeNull();
    expect(badge('diagnosis_lab_code')).toBeNull();
  });
});
