import { afterEach, describe, expect, it } from 'vitest';

import type { VariantOverview } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import { renderWithProviders } from '@/components/tests/render-with-providers';

import InterpretationCard from './interpretation-card';

const LOCUS_ID = '-7757831234369093632';

function renderCard(counts?: Record<string, number>) {
  return renderWithProviders(
    <InterpretationCard data={{ interpretation_classification_counts: counts } as VariantOverview} />,
    { path: '/variants/entity/:locusId', initialEntry: `/variants/entity/${LOCUS_ID}` },
  );
}

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('Interpretation card', () => {
  it.each([
    ['en', 'Likely Patho.', 'Benign'],
    ['fr', 'Probablement pathogénique', 'Bénigne'],
  ])(
    'shows each network classification in its colored badge, with its count (%s)',
    async (language, likely, benign) => {
      await i18n.changeLanguage(language);
      const screen = await renderCard({ Likely_pathogenic: 3, Benign: 1 });

      const badge = (code: string) => screen.container.querySelector(`[data-cy="${code}"]`);

      await expect.element(screen.getByText(new RegExp(benign))).toBeInTheDocument();
      expect(badge('Likely_pathogenic')).toHaveTextContent(`${likely}3`);
      expect(badge('Likely_pathogenic')).toHaveClass('bg-badge-orange');
      expect(badge('Benign')).toHaveTextContent(benign);
      expect(badge('Benign')).toHaveClass('bg-badge-green');
    },
  );

  it('links My Network to the cases tab', async () => {
    const screen = await renderCard({ Benign: 1 });

    await expect
      .element(screen.getByRole('link'))
      .toHaveAttribute('href', `/radiant/variants/entity/${LOCUS_ID}?tab=patients`);
  });

  it('says when the network has not interpreted the variant', async () => {
    const screen = await renderCard();

    await expect
      .element(screen.getByText('This variant has not been interpreted within your network.', { exact: true }))
      .toBeInTheDocument();
  });
});
