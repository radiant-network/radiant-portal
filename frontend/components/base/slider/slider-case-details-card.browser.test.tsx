import { afterEach, describe, expect, it } from 'vitest';

import type { CaseEntity } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import type { PortalConfig } from '@/components/cores/applications-config';
import { renderWithProviders } from '@/components/tests/render-with-providers';

import SliderCaseDetailsCard from './slider-case-details-card';

const config = { portal: { name: '', default_language: 'en', navigation: {} } } as unknown as PortalConfig;

function caseWithSex(sexCode: string) {
  return {
    case_id: 1,
    case_type: 'germline',
    sequencing_experiments: [],
    members: [
      {
        relationship_to_proband: 'proband',
        affected_status_code: 'affected',
        patient_id: 3,
        sex_code: sexCode,
        date_of_birth: '2012-02-03T00:00:00Z',
      },
    ],
  } as unknown as CaseEntity;
}

function renderPreview(sexCode: string) {
  return renderWithProviders(<SliderCaseDetailsCard caseEntity={caseWithSex(sexCode)} />, { config });
}

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('Case preview sex', () => {
  it.each([
    ['en', 'Unknown'],
    ['fr', 'Inconnu'],
  ])('shows the %s label of the unknown sex', async (language, label) => {
    await i18n.changeLanguage(language);
    const screen = await renderPreview('unknown');

    await expect.element(screen.getByText(label, { exact: true })).toBeVisible();
  });

  it('shows the code of a sex without a key', async () => {
    await i18n.changeLanguage('fr');
    const screen = await renderPreview('sex_x');

    await expect.element(screen.getByText('sex_x', { exact: true })).toBeVisible();
  });
});
