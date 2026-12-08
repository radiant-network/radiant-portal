import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import i18n from '@/components/.storybook/i18n';
import { renderWithProviders } from '@/components/tests/render-with-providers';

import ExomiserMoiCell from './exomiser-moi-cell';

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('Exomiser mode of inheritance cell', () => {
  it.each([
    ['en', 'XR', 'X-linked recessive'],
    ['fr', 'AD', 'Autosomique dominant'],
  ])('shows the mode as a tag and its meaning in a tooltip in %s', async (language, mode, meaning) => {
    await i18n.changeLanguage(language);
    const screen = await renderWithProviders(<ExomiserMoiCell value={mode} />);

    const tag = screen.getByText(mode, { exact: true });
    await expect.element(tag).toBeInTheDocument();
    await userEvent.hover(tag);
    await expect.element(page.getByRole('tooltip')).toHaveTextContent(meaning);
  });

  it('shows the empty-value marker when Exomiser did not rank the CNV', async () => {
    const screen = await renderWithProviders(<ExomiserMoiCell />);

    await expect.element(screen.getByText('-', { exact: true })).toBeInTheDocument();
  });
});
