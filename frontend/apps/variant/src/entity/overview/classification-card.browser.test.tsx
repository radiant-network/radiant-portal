import { afterEach, describe, expect, it } from 'vitest';

import type { VariantOverview } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import { renderWithProviders } from '@/components/tests/render-with-providers';

import ClassificationCard from './classification-card';

function renderCard(counts?: Record<string, number>) {
  return renderWithProviders(
    <ClassificationCard data={{ exomiser_acmg_classification_counts: counts } as VariantOverview} />,
  );
}

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('Classification card', () => {
  it.each([
    ['en', 'VUS'],
    ['fr', 'VUS'],
  ])('shows the Exomiser classification in its colored badge (%s)', async (language, label) => {
    await i18n.changeLanguage(language);
    const screen = await renderCard({ Uncertain_significance: 1 });

    await expect.element(screen.getByText(label, { exact: true })).toHaveClass('bg-badge-yellow');
  });

  it.each([
    ['en', 'This variant does not have an Exomiser score.'],
    ['fr', "Ce variant n'a pas de score Exomiser."],
  ])('says when the variant has no Exomiser score (%s)', async (language, text) => {
    await i18n.changeLanguage(language);
    const screen = await renderCard();

    await expect.element(screen.getByText(text, { exact: true })).toBeInTheDocument();
  });
});
