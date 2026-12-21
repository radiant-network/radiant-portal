import { useEffect, useState } from 'react';
import { isRouteErrorResponse, Links, Meta, Outlet, Scripts, ScrollRestoration, useLoaderData } from 'react-router';

import { AlertDialogProvider } from '@/components/base/dialog/alert-dialog-provider';
import { Toaster } from '@/components/base/shadcn/sonner';
import { TooltipProvider } from '@/components/base/shadcn/tooltip';
import ThemeProvider from '@/components/base/theme-toggle/theme-provider';
import { ConfigProvider, type PortalConfig } from '@/components/cores/applications-config';
import { BetaFeatureProvider } from '@/components/hooks/beta-feature-provider';
import { detectLanguageFromRequest } from '@/components/hooks/i18n.server';
import { I18nProvider } from '@/components/hooks/I18nProvider';
import { isEdgeSessionExpired, redirectToLogout, reloadForEdgeReauth } from '@/utils/auth-redirect';

import type { Route } from './+types/root';
import stylesheet from './app.css?url';
import { featureDefinitions } from './beta-features';

declare const __PROJECT__: PortalConfig;

const CASE_VARIANTS_REPORT_ENV_SUFFIX = '_CASE_VARIANTS_REPORT_ENABLED';
const CASE_QC_ENV_SUFFIX = '_CASE_QC_ENABLED';

function getEnabledTenants(envSuffix: string): string[] {
  return Object.entries(process.env)
    .filter(([key, value]) => key.endsWith(envSuffix) && value === 'true')
    .map(([key]) => key.slice(0, -envSuffix.length).toLowerCase());
}

export async function loader({ request }: Route.LoaderArgs) {
  // Just detect and return the language for consistent server/client behavior
  return {
    language: detectLanguageFromRequest(request),
    features: {
      caseVariantsReportTenants: getEnabledTenants(CASE_VARIANTS_REPORT_ENV_SUFFIX),
      caseQcTenants: getEnabledTenants(CASE_QC_ENV_SUFFIX),
    },
    // Public-safe runtime config; never put secrets here — the loader data is serialized to the client.
    runtimeConfig: {
      librechatDavidUrl: process.env.APPS_LIBRECHAT_DAVID_URL ?? '',
    },
  };
}

export const links: Route.LinksFunction = () => [
  { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
  {
    rel: 'preconnect',
    href: 'https://fonts.gstatic.com',
    crossOrigin: 'anonymous',
  },
  {
    rel: 'stylesheet',
    href: 'https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&display=swap',
  },
  { rel: 'stylesheet', href: stylesheet },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const loaderData = useLoaderData<{ language: string }>();
  return (
    <html lang={loaderData?.language || 'en'}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{__PROJECT__.portal.name}</title>
        <meta property="og:title" content={__PROJECT__.portal.name} />
        <meta property="og:description" content="" />
        <meta name="theme-color" content="#FFFFFF" />
        <meta name="application-name" content={__PROJECT__.portal.name} />
        <Meta />
        <Links />
        <link rel="icon" type="image/x-icon" href={`/${import.meta.env.THEME}/favicon.ico`} />
        <link rel="icon" type="image/png" href={`/${import.meta.env.THEME}/favicon-16x16.png`} sizes="16x16" />
        <link rel="icon" type="image/png" href={`/${import.meta.env.THEME}/favicon-32x32.png`} sizes="32x32" />
        <link rel="icon" type="image/png" href={`/${import.meta.env.THEME}/favicon-96x96.png`} sizes="96x96" />
        <link rel="icon" type="image/png" href={`/${import.meta.env.THEME}/favicon-128x128.png`} sizes="128x128" />
        <link rel="icon" type="image/png" href={`/${import.meta.env.THEME}/favicon-196x196.png`} sizes="196x196" />
        <link rel="manifest" href={`/${import.meta.env.THEME}/site.webmanifest`} />
      </head>
      <body>
        <I18nProvider initialLanguage={loaderData?.language}>
          <ConfigProvider config={__PROJECT__}>
            <ThemeProvider>
              <TooltipProvider>
                <AlertDialogProvider>
                  <BetaFeatureProvider
                    definitions={featureDefinitions}
                    storageKey={`betaFeatures:${import.meta.env.THEME}`}
                  >
                    {children}
                  </BetaFeatureProvider>
                </AlertDialogProvider>
              </TooltipProvider>
              <Toaster position="top-right" />
            </ThemeProvider>
          </ConfigProvider>
        </I18nProvider>
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}

function isUnauthorizedError(error: unknown): boolean {
  if (isRouteErrorResponse(error) && error.status === 401) return true;
  const status =
    (error as { status?: number; response?: { status?: number } })?.status ??
    (error as { response?: { status?: number } })?.response?.status;
  return status === 401;
}

// Fires during HTML parse so a 401 reaching the SSR ErrorBoundary never lingers as a blank page
// before hydration. No-ops on the client once hydration renders the ErrorBoundary — React does not
// re-execute inline scripts inserted through dangerouslySetInnerHTML.
const SSR_REDIRECT_SCRIPT = `(function(){try{var r=window.location.pathname+window.location.search;window.location.href='/auth/logout?returnTo='+encodeURIComponent(r)}catch(e){}})()`;

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const unauthorized = isUnauthorizedError(error);
  const [redirecting, setRedirecting] = useState(unauthorized);

  // A failed client-side data request (e.g. an expired Verified Access session) surfaces as a raw
  // fetch TypeError. Server-rendered errors never match, so hydration stays consistent.
  const maybeEdgeExpired = !unauthorized && typeof window !== 'undefined' && error instanceof TypeError;
  const [edgeCheckPending, setEdgeCheckPending] = useState(maybeEdgeExpired);

  useEffect(() => {
    if (unauthorized) setRedirecting(redirectToLogout());
  }, [unauthorized]);

  useEffect(() => {
    if (!maybeEdgeExpired) return;
    let cancelled = false;
    isEdgeSessionExpired().then(expired => {
      if (!cancelled) setEdgeCheckPending(expired && reloadForEdgeReauth());
    });
    return () => {
      cancelled = true;
    };
  }, [maybeEdgeExpired]);

  if (unauthorized && redirecting) {
    return (
      <main className="pt-16 p-4 container mx-auto">
        <script dangerouslySetInnerHTML={{ __html: SSR_REDIRECT_SCRIPT }} />
      </main>
    );
  }

  if (edgeCheckPending) return <main className="pt-16 p-4 container mx-auto" />;

  let message = 'Oops!';
  let details = 'An unexpected error occurred.';
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? '404' : 'Error';
    details = error.status === 404 ? 'The requested page could not be found.' : error.statusText || details;
  } else if (import.meta.env.DEV && error && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <main className="pt-16 p-4 container mx-auto">
      <h1>{message}</h1>
      <p>{details}</p>
      {stack && (
        <pre className="w-full p-4 overflow-x-auto">
          <code>{stack}</code>
        </pre>
      )}
    </main>
  );
}
