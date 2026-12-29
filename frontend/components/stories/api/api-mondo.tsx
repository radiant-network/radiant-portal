import { http, HttpResponse } from 'msw';

import { MONDO_EXCERPT } from './mondo-excerpt';

export const mondoTreeApi = 'api/:tenant/mondo/tree';

export const mondoTreeHandler = http.get(`*/${mondoTreeApi}`, () => HttpResponse.json(MONDO_EXCERPT));
