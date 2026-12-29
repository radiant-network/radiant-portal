import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import type { GenePanelFilterValue } from '@/api/api';
import { TermOperators } from '@/components/base/query-builder/type';
import type { PortalConfig } from '@/components/cores/applications-config';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { worker } from '@/components/tests/setup-browser';

import TenantGenePanelQueryPillValues from './tenant-gene-panel-query-pill-values';

function renderPill(values: string[], panels: GenePanelFilterValue[]) {
  worker.use(http.get('*/api/:tenant/gene_panels', () => HttpResponse.json(panels)));
  return renderWithProviders(
    <TenantGenePanelQueryPillValues
      sqon={{ content: { field: 'tenant_gene_panel', value: values }, op: TermOperators.In }}
    />,
    { config: {} as PortalConfig },
  );
}

describe('TenantGenePanelQueryPillValues', () => {
  it('shows the name of a selected panel code', async () => {
    const screen = await renderPill(['EPILEP'], [{ key: 'EPILEP', label: 'Épilepsie' }]);

    await expect.element(screen.getByText('Épilepsie')).toBeVisible();
  });

  it('shows the value itself when it is not a panel code of the tenant', async () => {
    const screen = await renderPill(['Heart diseases'], [{ key: 'EPILEP', label: 'Épilepsie' }]);

    await expect.element(screen.getByText('heart diseases')).toBeVisible();
  });
});
