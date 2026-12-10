import { afterEach, describe, expect, it } from 'vitest';

import type { VariantOverview } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import { renderWithProviders } from '@/components/tests/render-with-providers';

import PredictionScoresCard from './prediction-scores-card';

const card = () => document.querySelector('[data-cy="prediction-scores-card"]')!;
const rows = () =>
  Array.from(card().querySelectorAll('.text-sm > div')).map(row => row.textContent?.replace(/\s+/g, ' ').trim());

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('Prediction scores card', () => {
  it('shows the first four scores, the filled ones first', async () => {
    const screen = await renderWithProviders(
      <PredictionScoresCard
        data={
          {
            revel_score: 0.731,
            fathmm_pred: 'D',
            fathmm_score: -1.74,
            cadd_score: 0.71699,
            gnomad_pli: 0.0000123,
          } as VariantOverview
        }
      />,
    );

    await expect.element(screen.getByRole('button', { name: 'View all' })).toBeInTheDocument();
    expect(rows()).toEqual(['REVEL:0.731', 'FATHMM:Damaging (-1.74)', 'CADD (Raw):0.71699', 'pLI:1.23e-5']);
  });

  it('shows the empty-value marker for a score without value', async () => {
    const screen = await renderWithProviders(<PredictionScoresCard data={{ revel_score: 0.731 } as VariantOverview} />);

    await expect.element(screen.getByRole('button', { name: 'View all' })).toBeInTheDocument();
    expect(rows()).toEqual(['REVEL:0.731', 'SIFT:-', 'LOEUF:-', 'SpliceAI:-']);
  });

  it('says when the variant has no prediction score', async () => {
    const screen = await renderWithProviders(<PredictionScoresCard data={{} as VariantOverview} />);

    await expect.element(screen.getByText('No data for this variant.', { exact: true })).toBeInTheDocument();
  });
});
