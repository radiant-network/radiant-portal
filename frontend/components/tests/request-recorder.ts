import { http, HttpResponse, type JsonBodyType } from 'msw';

import { worker } from './setup-browser';

type RecordedRequest<TBody> = { url: URL; body: TBody };

type RecorderResponse<TBody> =
  | JsonBodyType
  | ((request: RecordedRequest<TBody>) => JsonBodyType | Response | Promise<Response>);

/**
 * Answers `method path` with `response` (a JSON body, or a function returning one or a `Response`, e.g. a mock of
 * `components/stories/api/`) and records the URL and JSON body of each request it receives.
 * Read the last one with `expect.poll(recorder.lastBody)`.
 */
export function recordRequests<TBody = unknown>(
  method: 'get' | 'post',
  path: string,
  response: RecorderResponse<TBody>,
) {
  const requests: RecordedRequest<TBody>[] = [];

  worker.use(
    http[method](path, async ({ request }) => {
      const body = (method === 'post' ? await request.json() : undefined) as TBody;
      const recorded = { url: new URL(request.url), body };
      requests.push(recorded);
      const result = typeof response === 'function' ? await response(recorded) : response;
      return result instanceof Response ? result : HttpResponse.json(result);
    }),
  );

  return {
    requests,
    lastBody: () => requests.at(-1)?.body,
    lastUrl: () => requests.at(-1)?.url,
  };
}
