import { describe, expect, it } from 'vitest';

import type { Aggregation } from '@/api/api';
import { FacetConfigContext } from '@/components/base/query-builder/facets/hooks/use-facet-config';
import { ApplicationId, FilterTypes, type PortalConfig } from '@/components/cores/applications-config';
import { renderWithProviders } from '@/components/tests/render-with-providers';

import { MultiSelectFacet } from './multiselect-facet';

function renderFacet(aggregates: Aggregation[]) {
  return renderWithProviders(
    <FacetConfigContext
      value={{
        appId: ApplicationId.germline_snv_occurrence,
        builderFetcher: () => ({ data: aggregates, isLoading: false }),
        statisticFetcher: () => undefined,
      }}
    >
      <MultiSelectFacet
        field={{ key: 'tenant_gene_panel', translation_key: 'tenant_gene_panel', type: FilterTypes.MULTIPLE }}
      />
    </FacetConfigContext>,
    { config: {} as PortalConfig },
  );
}

describe('MultiSelectFacet', () => {
  it('shows the label the API gives a value', async () => {
    const screen = await renderFacet([{ key: 'EPILEP', count: 3, label: 'Épilepsie' }]);

    await expect.element(screen.getByText('Épilepsie')).toBeVisible();
  });

  it('shows the value itself when the API gives it no label', async () => {
    const screen = await renderFacet([{ key: 'ONCO', count: 1 }]);

    await expect.element(screen.getByText('onco')).toBeVisible();
  });
});
