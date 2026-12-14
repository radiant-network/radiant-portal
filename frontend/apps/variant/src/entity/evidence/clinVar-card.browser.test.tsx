import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';

import type { ClinvarRCV } from '@/api/api';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { worker } from '@/components/tests/setup-browser';
import { columnTexts, sortBy as sortTableBy } from '@/components/tests/table-sort';

import ClinVarCard from './clinVar-card';

const rcv = (values: Partial<ClinvarRCV>) => ({ clinvar_id: '1', locus_id: '1', ...values }) as ClinvarRCV;

const CONDITIONS = [
  rcv({
    accession: 'RCV1',
    traits: ['Bbb'],
    clinical_significance: ['Uncertain significance'],
    submission_count: 3,
    review_status_stars: 2,
  }),
  rcv({
    accession: 'RCV2',
    traits: ['Aaa'],
    clinical_significance: ['Benign'],
    submission_count: 5,
    review_status_stars: 2,
  }),
  rcv({
    accession: 'RCV3',
    traits: ['Ccc'],
    clinical_significance: ['Pathogenic'],
    submission_count: 1,
    review_status_stars: 1,
  }),
];

const TABLE = '#pathogenic-evidence';
const conditions = () => columnTexts(TABLE, 1);
const sortBy = (label: string) => sortTableBy(TABLE, label);

beforeEach(() => {
  worker.use(
    http.get('*/api/:tenant/variants/germline/:locusId/conditions/clinvar', () =>
      HttpResponse.json({ clinvar_id: '906693', conditions: CONDITIONS }),
    ),
    http.get('*/api/users/preferences/:key', () => new HttpResponse(null, { status: 404 })),
    http.post('*/api/users/preferences/:key', () => HttpResponse.json({})),
  );
});

async function renderCard() {
  const screen = await renderWithProviders(<ClinVarCard />, {
    path: '/variants/entity/:locusId',
    initialEntry: '/variants/entity/-7757831234369093632',
  });
  await expect.element(page.getByText('Ccc', { exact: true })).toBeInTheDocument();
  return screen;
}

describe('ClinVar card sort', () => {
  it.each([
    ['Condition', ['Aaa', 'Bbb', 'Ccc'], ['Ccc', 'Bbb', 'Aaa']],
    ['Classification', ['Aaa', 'Ccc', 'Bbb'], ['Bbb', 'Ccc', 'Aaa']],
  ])('sorts the rows by %s, ascending then descending', async (label, ascending, descending) => {
    await renderCard();

    await sortBy(label);
    await expect.poll(conditions).toEqual(ascending);
    await sortBy(label);
    await expect.poll(conditions).toEqual(descending);
  });

  it.each([
    ['Submissions', ['Aaa', 'Bbb', 'Ccc'], ['Ccc', 'Bbb', 'Aaa']],
    ['Status', ['Bbb', 'Aaa', 'Ccc'], ['Ccc', 'Bbb', 'Aaa']],
  ])('sorts the rows by %s, descending then ascending', async (label, descending, ascending) => {
    await renderCard();

    await sortBy(label);
    await expect.poll(conditions).toEqual(descending);
    await sortBy(label);
    await expect.poll(conditions).toEqual(ascending);
  });

  it('sorts on a second column within the ties of the first', async () => {
    await renderCard();

    await sortBy('Status');
    await sortBy('Condition');

    await expect.poll(conditions).toEqual(['Aaa', 'Bbb', 'Ccc']);
  });
});
