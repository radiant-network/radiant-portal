import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';

import { TenantContext } from '@/components/hooks/use-tenant';
import { renderWithProviders, TEST_TENANT } from '@/components/tests/render-with-providers';
import { worker } from '@/components/tests/setup-browser';

import GenePanelsRoute from './gene-panels';

beforeEach(() => {
  worker.use(
    http.get('*/api/:tenant/gene_panels/list', () => HttpResponse.json([])),
    http.get('*/api/:tenant/gene_panels/hgnc_changes', () => HttpResponse.json([])),
  );
});

function renderRoute(actions: string[]) {
  const membership = { code: TEST_TENANT, name: 'Test', tenant_actions: actions, orgs_by_action: {} };
  return renderWithProviders(
    <TenantContext.Provider
      value={{
        tenant: TEST_TENANT,
        tenants: [membership],
        setTenant: async () => {},
        refreshPermissions: async () => {},
      }}
    >
      <GenePanelsRoute />
    </TenantContext.Provider>,
    { path: '/:tenant/gene-panels', initialEntry: `/${TEST_TENANT}/gene-panels` },
  );
}

describe('GenePanelsRoute', () => {
  it('shows the panels without any write action to who can only view them', async () => {
    await renderRoute(['can_view_kb']);

    await expect.element(page.getByText(/^The gene panels of the network, with/)).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Add panel' })).not.toBeInTheDocument();
  });

  it.each([
    ['who manages the panels', ['can_view_kb', 'can_manage_analysis_catalog']],
    ['who has no access to the panels', []],
  ])('sends %s to the admin', async (_who, actions) => {
    const { router } = await renderRoute(actions);

    await expect.poll(() => router.state.location.pathname).toBe(`/${TEST_TENANT}/admin`);
    expect(router.state.location.search).toBe('?section=gene_panels');
  });
});
