import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import i18n from '@/components/.storybook/i18n';
import { renderWithProviders } from '@/components/tests/render-with-providers';

import TransmissionModeCell from './transmission-mode-cell';

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('Transmission mode cell', () => {
  it.each([
    ['en', 'inherited_maternal', 'MAT', 'Maternally Inherited'],
    ['en', 'recessive_lowconf', 'REC?', 'Recessive (Low Confidence)'],
    ['fr', 'denovo_suspect', 'DNV?', 'De novo suspecté'],
    ['en', 'x_linked_recessive', 'XLR', 'X Linked Recessive'],
  ])('shows the abbreviation and its label in a tooltip (%s, %s)', async (language, value, abbreviation, label) => {
    await i18n.changeLanguage(language);
    const screen = await renderWithProviders(<TransmissionModeCell value={value} />);

    const badge = screen.getByText(abbreviation, { exact: true });
    await expect.element(badge).toBeInTheDocument();
    await userEvent.hover(badge);
    await expect.element(page.getByRole('tooltip')).toHaveTextContent(label);
  });

  it('shows the empty-value marker when the CNV has no transmission mode', async () => {
    const screen = await renderWithProviders(<TransmissionModeCell />);

    await expect.element(screen.getByText('-', { exact: true })).toBeInTheDocument();
  });
});
