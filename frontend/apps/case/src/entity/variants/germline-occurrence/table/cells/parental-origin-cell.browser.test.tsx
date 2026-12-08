import { afterEach, describe, expect, it } from 'vitest';

import i18n from '@/components/.storybook/i18n';
import { renderWithProviders } from '@/components/tests/render-with-providers';

import ParentalOriginCell from './parental-origin-cell';

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('Parental origin cell', () => {
  it.each([
    ['en', 'MOTHER', 'Mother'],
    ['en', 'POSSIBLE_DENOVO', 'Possible De Novo'],
    ['fr', 'FATHER', 'Père'],
  ])('shows the translated label in %s for %s', async (language, value, label) => {
    await i18n.changeLanguage(language);
    const screen = await renderWithProviders(<ParentalOriginCell value={value} />);

    await expect.element(screen.getByText(label, { exact: true })).toBeInTheDocument();
  });

  it('shows the raw value when it has no label', async () => {
    const screen = await renderWithProviders(<ParentalOriginCell value="NEW_VALUE" />);

    await expect.element(screen.getByText('NEW_VALUE', { exact: true })).toBeInTheDocument();
  });

  it('shows the empty-value marker when the CNV has no parental origin', async () => {
    const screen = await renderWithProviders(<ParentalOriginCell />);

    await expect.element(screen.getByText('-', { exact: true })).toBeInTheDocument();
  });
});
