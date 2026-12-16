import type { ReactElement } from 'react';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { SWRConfig } from 'swr';
import { render } from 'vitest-browser-react';

import { TooltipProvider } from '@/components/base/shadcn/tooltip';
import { ConfigProvider, type PortalConfig } from '@/components/cores/applications-config';
import { BetaFeatureProvider } from '@/components/hooks/beta-feature-provider';
import { TenantContext } from '@/components/hooks/use-tenant';

import i18n from '../.storybook/i18n';

import { TEST_PORTAL_CONFIG } from './portal-config';

export const TEST_TENANT = 'radiant';

export type RenderOptions = {
  config?: PortalConfig;
  /** Route id whose loader data the component reads with `useRouteLoaderData`. */
  routeId?: string;
  loaderData?: unknown;
  /** Route path, for a component that reads route params (e.g. `/case/:caseId`). */
  path?: string;
  /** URL the router starts on, matching `path`. */
  initialEntry?: string;
};

/** Also returns the `router`: an action that navigates is checked on `router.state.location`. */
export async function renderWithProviders(
  ui: ReactElement,
  { config = TEST_PORTAL_CONFIG, routeId = 'root', loaderData = null, path = '/', initialEntry }: RenderOptions = {},
) {
  // The `*` route lets an action navigate away; its marker shows in the DOM dump when `initialEntry` misses `path`.
  const router = createMemoryRouter(
    [
      { id: routeId, path, loader: () => loaderData, element: ui },
      { path: '*', element: <div data-testid="navigated-away" /> },
    ],
    { initialEntries: [initialEntry ?? path] },
  );

  const screen = await render(
    <I18nextProvider i18n={i18n}>
      <TenantContext.Provider
        value={{ tenant: TEST_TENANT, tenants: [], setTenant: async () => {}, refreshPermissions: async () => {} }}
      >
        <ConfigProvider config={config}>
          <BetaFeatureProvider>
            <TooltipProvider>
              {/* A cache per render: a revalidation of data cached by a previous test would land after its handlers reset */}
              <SWRConfig value={{ provider: () => new Map() }}>
                <RouterProvider router={router} />
              </SWRConfig>
            </TooltipProvider>
          </BetaFeatureProvider>
        </ConfigProvider>
      </TenantContext.Provider>
    </I18nextProvider>,
  );
  return Object.assign(screen, { router });
}
