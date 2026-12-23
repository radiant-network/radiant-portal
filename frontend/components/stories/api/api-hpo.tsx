import { http, HttpResponse } from 'msw';

import { HPO_EXCERPT } from './hpo-excerpt';

export const hpoTreeApi = 'api/:tenant/hpo/tree';

/** The names follow the language of the request, like the API. */
export const hpoTreeHandler = http.get(`*/${hpoTreeApi}`, ({ request }) => {
  const isFrench = request.headers.get('Accept-Language')?.startsWith('fr');
  return HttpResponse.json(HPO_EXCERPT.map(({ id, en, fr, parents }) => ({ id, name: isFrench ? fr : en, parents })));
});
