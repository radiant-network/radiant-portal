import { afterEach, describe, expect, it } from 'vitest';

import type { CaseEntity } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import { renderWithProviders } from '@/components/tests/render-with-providers';

import CaseOverviewCard from './case-overview-card';

/** Renders the card and returns the text of the field with this label, label included. */
async function fieldText(data: object, label: string) {
  const screen = await renderWithProviders(
    <CaseOverviewCard data={{ case_id: 1, ...data } as unknown as CaseEntity} />,
  );
  const name = screen.getByText(label, { exact: true });
  await expect.element(name).toBeVisible();
  return name.element().parentElement?.textContent;
}

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('Case overview card', () => {
  it.each([
    ['en', 'Study'],
    ['fr', 'Étude'],
  ])('shows the study code and name (%s)', async (language, label) => {
    await i18n.changeLanguage(language);

    expect(await fieldText({ study_code: 'N1', study_name: 'NeuroDev Phase I' }, label)).toBe(
      `${label}N1 - NeuroDev Phase I`,
    );
  });

  it('shows the empty-value marker in the study when the case has none', async () => {
    expect(await fieldText({}, 'Study')).toBe('Study-');
  });
});
