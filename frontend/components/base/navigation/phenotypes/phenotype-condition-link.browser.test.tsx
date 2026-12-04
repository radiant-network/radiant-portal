import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import i18n from '@/components/.storybook/i18n';
import type { PortalConfig } from '@/components/cores/applications-config';
import { renderWithProviders } from '@/components/tests/render-with-providers';

import PhenotypeConditionLink from './phenotype-condition-link';

const config = { portal: { name: '', default_language: 'en', navigation: {} } } as unknown as PortalConfig;

function renderLink(onsetCode: string) {
  return renderWithProviders(<PhenotypeConditionLink code="HP:0000717" name="Autism" onsetCode={onsetCode} />, {
    config,
  });
}

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('Phenotype onset badge', () => {
  it.each([
    ['en', 'Young Adult', 'Young Adult (≥ 16 years and < 40 years)'],
    ['fr', 'Jeune adulte', 'Jeune adulte (≥ 16 ans et < 40 ans)'],
  ])('shows the %s onset without its age range, and the full label on hover', async (language, badge, full) => {
    await i18n.changeLanguage(language);
    const screen = await renderLink('young_adult');

    const trigger = screen.getByRole('button', { name: badge, exact: true });
    await expect.element(trigger).toBeVisible();
    await userEvent.hover(trigger);
    await expect.element(page.getByRole('tooltip')).toHaveTextContent(full);
  });

  it('shows the same label in the badge and the tooltip when it has no age range', async () => {
    await i18n.changeLanguage('fr');
    const screen = await renderLink('congenital');

    const trigger = screen.getByRole('button', { name: 'Congénital', exact: true });
    await userEvent.hover(trigger);
    await expect.element(page.getByRole('tooltip')).toHaveTextContent('Congénital');
  });

  it('shows the code of an onset without a key', async () => {
    const screen = await renderLink('not_a_code');

    await expect.element(screen.getByRole('button', { name: 'not_a_code', exact: true })).toBeVisible();
  });
});
