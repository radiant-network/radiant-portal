import { http, HttpResponse } from 'msw';

export const userPreferenceApi = `api/users/preferences/:key`;

/** A user without saved preferences: reads return 404 and saves succeed. */
export const noUserPreferenceHandlers = [
  http.get(`*/${userPreferenceApi}`, () => new HttpResponse(null, { status: 404 })),
  http.post(`*/${userPreferenceApi}`, () => HttpResponse.json({})),
];
