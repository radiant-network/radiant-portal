import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { VariantOverview } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import { renderWithProviders } from '@/components/tests/render-with-providers';

import PredictionScoresCard from './prediction-scores-card';

const card = () => document.querySelector('[data-cy="prediction-scores-card"]')!;
const rows = (container: Element = card()) =>
  Array.from(container.querySelectorAll('.text-sm > div')).map(row => row.textContent?.replace(/\s+/g, ' ').trim());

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

  it.each([
    {
      language: 'en',
      viewAll: 'View all',
      title: 'Prediction Scores',
      damaging: 'Damaging',
      deleterious: 'Deleterious',
      possiblyDamaging: 'Possibly Damaging',
    },
    {
      language: 'fr',
      viewAll: 'Voir tout',
      title: 'Scores de prédiction',
      damaging: 'Délétère',
      deleterious: 'Délétère',
      possiblyDamaging: 'Potentiellement délétère',
    },
  ])(
    'lists every score with its label and formatted value in View all ($language)',
    async ({ language, viewAll, title, damaging, deleterious, possiblyDamaging }) => {
      await i18n.changeLanguage(language);
      const screen = await renderWithProviders(
        <PredictionScoresCard
          data={
            {
              revel_score: 0.731,
              sift_pred: 'D',
              sift_score: 0.004,
              gnomad_loeuf: 0.657,
              spliceai_ds: 0.5,
              spliceai_type: ['AG'],
              fathmm_pred: 'D',
              fathmm_score: -1.74,
              cadd_score: 0.717,
              cadd_phred: 25.8,
              dann_score: 0.978,
              lrt_pred: 'D',
              lrt_score: 0.000006,
              polyphen2_hvar_pred: 'P',
              polyphen2_hvar_score: 0.845,
              phyloP17way_primate: 1.2,
              gnomad_pli: 0.952,
            } as VariantOverview
          }
        />,
      );

      await userEvent.click(screen.getByRole('button', { name: viewAll }));

      const dialog = page.getByRole('dialog', { name: title });
      await expect.element(dialog).toBeVisible();
      expect(rows(dialog.element())).toEqual([
        'REVEL:0.731',
        `SIFT:${damaging} (0.004)`,
        'LOEUF:0.657',
        'SpliceAI:AG',
        `FATHMM:${damaging} (-1.74)`,
        'CADD (Raw):0.717',
        'CADD (Phred):25.8',
        'DANN:0.978',
        `LRT:${deleterious} (0.000006)`,
        `PolyPhen-2 HVAR:${possiblyDamaging} 0.845`,
        'PhyloP17Way:1.2',
        'pLI:9.52e-1',
      ]);
    },
  );

  it('says when the variant has no prediction score', async () => {
    const screen = await renderWithProviders(<PredictionScoresCard data={{} as VariantOverview} />);

    await expect.element(screen.getByText('No data for this variant.', { exact: true })).toBeInTheDocument();
  });
});
