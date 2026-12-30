import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';

import type { Aggregation } from '@/api/api';
import { FacetConfigContext } from '@/components/base/query-builder/facets/hooks/use-facet-config';
import { ApplicationId, FilterTypes, type PortalConfig } from '@/components/cores/applications-config';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { worker } from '@/components/tests/setup-browser';
import { clickDataCy } from '@/components/tests/table-filters';

import { MultiSelectFacet } from './multiselect-facet';

const FIELD = 'chromosome';
const CHROMOSOMES: Aggregation[] = [
  { key: '1', count: 30 },
  { key: '2', count: 20 },
  { key: 'X', count: 10 },
];

function renderFacet(
  aggregates: Aggregation[] | ((withDictionary: boolean) => Aggregation[]),
  field = { key: FIELD, translation_key: FIELD, type: FilterTypes.MULTIPLE },
) {
  const aggregatesFor = typeof aggregates === 'function' ? aggregates : () => aggregates;
  return renderWithProviders(
    <FacetConfigContext
      value={{
        appId: ApplicationId.germline_snv_occurrence,
        builderFetcher: ({ withDictionary }) => ({ data: aggregatesFor(!!withDictionary), isLoading: false }),
        statisticFetcher: () => undefined,
      }}
    >
      <MultiSelectFacet field={field} />
    </FacetConfigContext>,
    { config: {} as PortalConfig },
  );
}

const checkbox = (key: string) => document.querySelector(`[data-cy="facet-checkbox-${FIELD}-${key}"]`);
const shownKeys = () =>
  Array.from(document.querySelectorAll(`[data-cy^="facet-checkbox-${FIELD}-"]`)).map(item =>
    item.getAttribute('data-cy')!.replace(`facet-checkbox-${FIELD}-`, ''),
  );
const checkedKeys = () =>
  Array.from(document.querySelectorAll(`[data-cy^="facet-checkbox-${FIELD}-"][data-state="checked"]`)).map(item =>
    item.getAttribute('data-cy')!.replace(`facet-checkbox-${FIELD}-`, ''),
  );
const clearButton = () => document.querySelector<HTMLButtonElement>(`[data-cy="facet-clear-button-${FIELD}"]`)!;

describe('MultiSelectFacet', () => {
  it('shows the label the API gives a value', async () => {
    const screen = await renderFacet([{ key: 'EPILEP', count: 3, label: 'Épilepsie' }], {
      key: 'tenant_gene_panel',
      translation_key: 'tenant_gene_panel',
      type: FilterTypes.MULTIPLE,
    });

    await expect.element(screen.getByText('Épilepsie')).toBeVisible();
  });

  it('shows the value itself when the API gives it no label', async () => {
    const screen = await renderFacet([{ key: 'ONCO', count: 1 }], {
      key: 'tenant_gene_panel',
      translation_key: 'tenant_gene_panel',
      type: FilterTypes.MULTIPLE,
    });

    await expect.element(screen.getByText('onco')).toBeVisible();
  });

  it('shows the current version and date of each gene panel of the network', async () => {
    worker.use(
      http.get('*/api/:tenant/gene_panels', () =>
        HttpResponse.json([
          { key: 'EPILEP', label: 'Épilepsie', version: 3, version_date: '2026-11-20T12:00:00Z' },
          { key: 'ONCO', label: 'Cancer' },
        ]),
      ),
    );
    const screen = await renderFacet(
      [
        { key: 'EPILEP', count: 3, label: 'Épilepsie' },
        { key: 'ONCO', count: 1, label: 'Cancer' },
      ],
      { key: 'tenant_gene_panel', translation_key: 'tenant_gene_panel', type: FilterTypes.MULTIPLE, panelCodes: true },
    );

    await expect.element(screen.getByText('v3, 2026-11-20')).toBeVisible();
    expect(screen.getByText(/^v\d/).elements()).toHaveLength(1);
  });

  it('keeps the matching values while searching, and all of them once the search is cleared', async () => {
    await renderFacet(CHROMOSOMES);
    const search = document.querySelector<HTMLElement>(`[data-cy="facet-search-input-${FIELD}"]`)!;

    await userEvent.fill(search, 'x');
    await expect.poll(shownKeys).toEqual(['X']);

    await userEvent.fill(search, 'noMatchValue');
    await expect.poll(shownKeys).toEqual([]);

    await userEvent.clear(search);
    await expect.poll(shownKeys).toEqual(['1', '2', 'X']);
  });

  it('checks every value with All and none with None', async () => {
    await renderFacet(CHROMOSOMES);

    await clickDataCy(`facet-select-all-${FIELD}`);
    await expect.poll(checkedKeys).toEqual(['1', '2', 'X']);

    await clickDataCy(`facet-select-none-${FIELD}`);
    await expect.poll(checkedKeys).toEqual([]);
  });

  it('enables Clear once a value is checked, and unchecks it on Clear', async () => {
    await renderFacet(CHROMOSOMES);
    await expect.poll(() => checkbox('1')).not.toBeNull();
    expect(clearButton().disabled).toBe(true);

    await clickDataCy(`facet-checkbox-${FIELD}-1`);
    await expect.poll(checkedKeys).toEqual(['1']);
    expect(clearButton().disabled).toBe(false);

    await userEvent.click(clearButton());

    await expect.poll(checkedKeys).toEqual([]);
    expect(clearButton().disabled).toBe(true);
  });

  it('shows the dictionary values with no occurrence once the dictionary is on', async () => {
    const withDictionaryValues = [...CHROMOSOMES, { key: 'Y', count: 0 }];
    await renderFacet(withDictionary => (withDictionary ? withDictionaryValues : CHROMOSOMES), {
      key: FIELD,
      translation_key: FIELD,
      type: FilterTypes.MULTIPLE,
      withDictionary: true,
    });
    await expect.poll(shownKeys).toEqual(['1', '2', 'X']);

    await clickDataCy(`facet-dictionary-button-${FIELD}`);

    await expect.poll(shownKeys).toEqual(['1', '2', 'X', 'Y']);
  });

  it('shows every value with Show more, and the first five back with Show less', async () => {
    const keys = ['1', '2', '3', '4', '5', '6', '7'];
    await renderFacet(keys.map((key, index) => ({ key, count: 70 - index })));
    await expect.poll(shownKeys).toEqual(keys.slice(0, 5));

    await clickDataCy(`facet-show-more-${FIELD}`);
    await expect.poll(shownKeys).toEqual(keys);

    await clickDataCy(`facet-show-less-${FIELD}`);
    await expect.poll(shownKeys).toEqual(keys.slice(0, 5));
  });

  it('has no dictionary switch when the facet has no dictionary', async () => {
    await renderFacet(CHROMOSOMES);
    await expect.poll(() => checkbox('1')).not.toBeNull();

    expect(document.querySelector(`[data-cy="facet-dictionary-button-${FIELD}"]`)).toBeNull();
  });
});
