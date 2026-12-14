import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { ClinvarRCV } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import { cellOf, renderTableRows } from '@/components/tests/table-row';

import { getPathogenicEvidenceColumns } from './table-settings';

const COLUMNS = [
  'date_last_evaluated',
  'traits',
  'clinical_significance',
  'submission_count',
  'review_status_stars',
  'origins',
  'accession',
];

const RCV = {
  clinvar_id: '906693',
  locus_id: '-7757831234369093632',
  accession: 'RCV001156035',
  version: 4,
  date_last_evaluated: '2018-01-13',
  traits: ['Usher syndrome type 2C'],
  clinical_significance: ['Uncertain significance'],
  submission_count: 1,
  review_status_stars: 1,
  review_status: 'criteria provided, single submitter',
  origins: ['inherited'],
} as ClinvarRCV;

const EMPTY_RCV = { clinvar_id: '1', locus_id: '1', review_status_stars: 0 } as ClinvarRCV;

function renderRows(language = 'en') {
  return renderTableRows(getPathogenicEvidenceColumns(i18n.getFixedT(language)), [RCV, EMPTY_RCV], COLUMNS);
}

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('ClinVar evidence table row', () => {
  it.each([
    ['date_last_evaluated', '2018-01-13'],
    ['traits', 'Usher syndrome type 2C'],
    ['submission_count', '1'],
  ])('shows the value of %s', async (id, text) => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, id).getByText(text, { exact: true })).toBeInTheDocument();
  });

  it('shows the classification in a yellow badge', async () => {
    const screen = await renderRows();

    await expect
      .element(cellOf(screen, 'clinical_significance').getByText('VUS', { exact: true }))
      .toHaveClass('bg-badge-yellow');
  });

  it('fills as many stars as the review status has, with the status in a tooltip', async () => {
    const screen = await renderRows();
    const cell = cellOf(screen, 'review_status_stars');

    await expect.element(cell).toBeInTheDocument();
    expect(cell.element().querySelectorAll('.lucide-star.fill-bookmark-amber')).toHaveLength(1);
    expect(cell.element().querySelectorAll('.lucide-star:not(.fill-bookmark-amber)')).toHaveLength(3);
    await userEvent.hover(cell.element().querySelector('.lucide-star')!);
    await expect.element(page.getByRole('tooltip')).toHaveTextContent('criteria provided, single submitter');
  });

  it.each([
    ['en', 'Inherited'],
    ['fr', 'Héréditaire'],
  ])('shows the origin in an outline badge (%s)', async (language, label) => {
    await i18n.changeLanguage(language);
    const screen = await renderRows(language);

    await expect.element(cellOf(screen, 'origins').getByText(label, { exact: true })).toHaveClass('border');
  });

  it('links the RCV to ClinVar', async () => {
    const screen = await renderRows();

    await expect
      .element(cellOf(screen, 'accession').getByRole('link', { name: /RCV001156035/ }))
      .toHaveAttribute('href', 'https://www.ncbi.nlm.nih.gov/clinvar/RCV001156035.4');
  });

  it.each(['date_last_evaluated', 'clinical_significance', 'submission_count'])(
    'shows the empty-value marker in %s when the RCV has no value',
    async id => {
      const screen = await renderRows();

      await expect.element(cellOf(screen, id, 1).getByText('-', { exact: true })).toBeInTheDocument();
    },
  );

  it('shows no filled star when the review status has none', async () => {
    const screen = await renderRows();
    const cell = cellOf(screen, 'review_status_stars', 1);

    await expect.element(cell).toBeInTheDocument();
    expect(cell.element().querySelectorAll('.lucide-star.fill-bookmark-amber')).toHaveLength(0);
  });
});
