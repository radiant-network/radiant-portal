import { describe, expect, it } from 'vitest';

import { FavoritesProvider } from '@/components/base/query-builder/facets/favorite/hooks/use-favorites';
import { FacetConfigContext } from '@/components/base/query-builder/facets/hooks/use-facet-config';
import { Accordion } from '@/components/base/shadcn/accordion';
import {
  type Aggregation as AggregationConfig,
  ApplicationId,
  FilterTypes,
  type PortalConfig,
} from '@/components/cores/applications-config';
import { renderWithProviders } from '@/components/tests/render-with-providers';

import { FacetContainer } from './facet-container';

function renderFacet(field: AggregationConfig) {
  return renderWithProviders(
    <FavoritesProvider appId={ApplicationId.germline_snv_occurrence}>
      <FacetConfigContext
        value={{
          appId: ApplicationId.germline_snv_occurrence,
          builderFetcher: () => ({ data: [], isLoading: false }),
          statisticFetcher: () => undefined,
        }}
      >
        <Accordion type="multiple">
          <FacetContainer field={field} isOpen={false} />
        </Accordion>
      </FacetConfigContext>
    </FavoritesProvider>,
    { config: {} as PortalConfig },
  );
}

const header = (key: string) => document.querySelector<HTMLElement>(`[data-cy="facet-header-${key}"]`);
const description = (key: string) => {
  const id = header(key)?.getAttribute('aria-describedby');
  return id ? document.getElementById(id)?.textContent : null;
};

describe('FacetContainer', () => {
  it('shows the sequencing type badge of the facet', async () => {
    await renderFacet({
      key: 'germline_pf_wgs',
      translation_key: 'germline_pf_wgs',
      type: FilterTypes.MULTIPLE,
      badge: 'wgs',
    });

    await expect.poll(() => document.querySelector('[data-cy="facet-badge-germline_pf_wgs"]')?.textContent).toBe('WGS');
  });

  it('has no badge when the facet has no sequencing type', async () => {
    await renderFacet({ key: 'chromosome', translation_key: 'chromosome', type: FilterTypes.MULTIPLE });
    await expect.poll(() => header('chromosome')).not.toBeNull();

    expect(document.querySelector('[data-cy="facet-badge-chromosome"]')).toBeNull();
  });

  it('describes the facet with its tooltip translation', async () => {
    await renderFacet({ key: 'vep_impact', translation_key: 'vep_impact', type: FilterTypes.MULTIPLE });

    await expect.poll(() => description('vep_impact')).toBe('Ensembl Variant Effect Predictor');
  });

  it('has no tooltip when the facet has no tooltip translation', async () => {
    await renderFacet({ key: 'chromosome', translation_key: 'chromosome', type: FilterTypes.MULTIPLE });
    await expect.poll(() => header('chromosome')).not.toBeNull();

    expect(header('chromosome')!.hasAttribute('aria-describedby')).toBe(false);
  });
});
