import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { VariantOverview } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import { renderWithProviders } from '@/components/tests/render-with-providers';

import AssociatedConditionsCard from './associated-conditions-card';

const OVERVIEW = {
  omim_conditions: [{ panel: 'Febrile seizures, familial, 4', omim_phenotype_id: '604352', inheritance_code: ['AD'] }],
} as VariantOverview;

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('Associated conditions card', () => {
  it('links each OMIM condition to its entry', async () => {
    const screen = await renderWithProviders(<AssociatedConditionsCard data={OVERVIEW} />);

    await expect
      .element(screen.getByRole('link', { name: 'Febrile seizures, familial, 4' }))
      .toHaveAttribute('href', 'https://www.omim.org/entry/604352');
  });

  it.each([
    ['en', 'Autosomal Dominant'],
    ['fr', 'Dominant Autosomique'],
  ])('shows the inheritance in an outline badge with its name in a tooltip (%s)', async (language, name) => {
    await i18n.changeLanguage(language);
    const screen = await renderWithProviders(<AssociatedConditionsCard data={OVERVIEW} />);
    const badge = screen.getByText('AD', { exact: true });

    await expect.element(badge).toHaveClass('border');
    await userEvent.hover(badge);
    await expect.element(page.getByRole('tooltip')).toHaveTextContent(name);
  });

  it('says when the variant has no OMIM condition', async () => {
    const screen = await renderWithProviders(<AssociatedConditionsCard data={{} as VariantOverview} />);

    await expect.element(screen.getByText('No data for this variant.', { exact: true })).toBeInTheDocument();
  });
});
