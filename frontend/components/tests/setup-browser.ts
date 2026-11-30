import { setupWorker } from 'msw/browser';
import { afterAll, afterEach, beforeAll, expect } from 'vitest';

import '@styles/theme.css';
import '@styles/tailwind.css';

export const worker = setupWorker();

const unmockedApiRequests: string[] = [];

beforeAll(async () => {
  await worker.start({
    quiet: true,
    onUnhandledRequest: ({ method, url }) => {
      if (new URL(url).pathname.includes('/api/')) unmockedApiRequests.push(`${method} ${url}`);
    },
  });
});

afterEach(() => {
  worker.resetHandlers();
  sessionStorage.clear();
  localStorage.clear();
  // SWR swallows a failed request, so an unmocked API call would not fail the test by itself.
  expect(unmockedApiRequests.splice(0), 'API requests without an MSW handler').toEqual([]);
});

afterAll(() => {
  worker.stop();
});
