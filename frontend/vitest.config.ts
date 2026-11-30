import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
import path from 'node:path';
import { searchForWorkspaceRoot } from 'vite';
import { configDefaults, defineConfig, mergeConfig } from 'vitest/config';

import viteConfig from './components/vite.config.mts';

// Set by scripts/test-docker.sh so screenshots come from the Playwright image, not the host browser.
const wsEndpoint = process.env.PW_WS_ENDPOINT;

const BROWSER_TEST = '**/*.browser.test.tsx';
const TEST_RESULTS = path.resolve(import.meta.dirname, '../test-results');
// Absolute: the Storybook plugin roots its project in components/ and must find its own setup file there.
const STORYBOOK_DIR = path.resolve(import.meta.dirname, 'components/.storybook');

// A factory: Vitest mutates the instances it receives, so projects must not share them.
const browser = () => ({
  enabled: true,
  headless: true,
  // The browser runs in Docker: '<loopback>' tunnels its requests to localhost back to the Vite server on the host.
  provider: playwright(wsEndpoint ? { connectOptions: { wsEndpoint, exposeNetwork: '<loopback>' } } : {}),
  instances: [{ browser: 'chromium' as const }],
  viewport: { width: 1280, height: 720 },
  expect: {
    // The Playwright Linux image renders every capture whatever the host OS, so names carry no platform.
    toMatchScreenshot: {
      resolveScreenshotPath: ({ root, testFileDirectory, screenshotDirectory, testFileName, arg, browserName, ext }) =>
        path.resolve(root, testFileDirectory, screenshotDirectory, testFileName, `${arg}-${browserName}${ext}`),
      resolveDiffPath: ({ root, attachmentsDir, testFileDirectory, testFileName, arg, browserName, ext }) =>
        path.resolve(root, attachmentsDir, testFileDirectory, testFileName, `${arg}-${browserName}${ext}`),
    },
  },
});

export default mergeConfig(
  viteConfig,
  defineConfig({
    resolve: { tsconfigPaths: true },
    // The browser writes the failure captures there, outside the npm workspace that Vite allows by default.
    server: { fs: { allow: [searchForWorkspaceRoot(import.meta.dirname), TEST_RESULTS] } },
    test: {
      attachmentsDir: path.join(TEST_RESULTS, 'vitest/attachments'),
      projects: [
        {
          extends: true,
          test: {
            name: 'unit',
            environment: 'node',
            include: ['**/*.test.{ts,tsx}'],
            exclude: [...configDefaults.exclude, BROWSER_TEST],
          },
        },
        {
          extends: true,
          plugins: [storybookTest({ configDir: STORYBOOK_DIR, tags: { include: ['vitest'] } })],
          test: {
            name: 'storybook',
            setupFiles: [path.join(STORYBOOK_DIR, 'vitest.setup.ts')],
            browser: browser(),
          },
        },
        {
          extends: true,
          publicDir: 'components/stories/public',
          test: {
            name: 'browser',
            include: [BROWSER_TEST],
            setupFiles: ['components/tests/setup-browser.ts'],
            browser: browser(),
          },
        },
      ],
    },
  }),
);
