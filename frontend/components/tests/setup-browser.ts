import { http, HttpResponse } from 'msw';
import { setupWorker } from 'msw/browser';
import { afterAll, afterEach, beforeAll, beforeEach, expect } from 'vitest';
import { cleanup } from 'vitest-browser-react';

import '@styles/theme.css';
import '@styles/tailwind.css';

// Initial handlers survive resetHandlers(). A DataTable reloads its preferences when it unmounts, and that request
// can resolve after the per-test handlers are reset.
export const worker = setupWorker(
  http.get('*/api/users/preferences/:key', () => new HttpResponse(null, { status: 404 })),
  http.post('*/api/users/preferences/:key', () => HttpResponse.json({})),
);

const unmockedApiRequests: string[] = [];
// A request still in flight when a test ends resolves after its handlers reset: it must not fail the next test.
let testRunning = false;

beforeAll(async () => {
  await worker.start({
    quiet: true,
    onUnhandledRequest: ({ method, url }) => {
      if (testRunning && new URL(url).pathname.includes('/api/')) unmockedApiRequests.push(`${method} ${url}`);
    },
  });
});

beforeEach(() => {
  testRunning = true;
});

afterEach(async () => {
  // Unmounts while the test's handlers still answer; otherwise the tree lives on into the next test.
  await cleanup();
  testRunning = false;
  worker.resetHandlers();
  sessionStorage.clear();
  localStorage.clear();
  // SWR swallows a failed request, so an unmocked API call would not fail the test by itself.
  expect(unmockedApiRequests.splice(0), 'API requests without an MSW handler').toEqual([]);
});

// Saves debounced by the components (the query builder preference waits 350 ms) still reach the default handlers.
const DEBOUNCED_SAVES_MS = 500;

afterAll(async () => {
  await new Promise(resolve => setTimeout(resolve, DEBOUNCED_SAVES_MS));
  worker.stop();
});
