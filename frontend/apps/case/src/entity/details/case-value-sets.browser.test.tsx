import { afterEach, describe, expect, it } from 'vitest';

import type { CaseEntity } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import { ApplicationId, type PortalConfig } from '@/components/cores/applications-config';
import { renderWithProviders } from '@/components/tests/render-with-providers';

import CaseOverviewCard from './case-overview-card';
import ClinicalCard from './clinical-card';
import PatientInformationCard from './patient-information-card';

const config = {
  variant_entity: { app_id: ApplicationId.variant_entity },
  portal: { name: '', default_language: 'en', navigation: {} },
} as unknown as PortalConfig;

function caseWithCodes(codes: { sex: string; lifeStatus: string; consanguinity: string; category: string }) {
  return {
    case_id: 1,
    case_type: 'germline',
    case_category_code: codes.category,
    case_category_name: 'Postnatal',
    status_code: 'in_progress',
    priority_code: 'routine',
    created_on: '2021-09-12T13:08:00Z',
    updated_on: '2021-09-12T13:08:00Z',
    sequencing_experiments: [],
    tasks: [],
    members: [
      {
        relationship_to_proband: 'proband',
        affected_status_code: 'affected',
        patient_id: 3,
        first_name: 'Antoine',
        last_name: 'Lambert',
        sex_code: codes.sex,
        life_status_code: codes.lifeStatus,
        consanguinity: { code: codes.consanguinity, name: 'Consanguinity in family' },
        submitter_patient_id: 'MRN-283775',
        organization_code: 'CHUSJ',
        organization_name: 'Centre hospitalier universitaire Sainte-Justine',
      },
    ],
  } as unknown as CaseEntity;
}

function renderCards(data: CaseEntity) {
  return renderWithProviders(
    <>
      <CaseOverviewCard data={data} />
      <PatientInformationCard data={data} />
      <ClinicalCard data={data} />
    </>,
    { config },
  );
}

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('Case page value sets', () => {
  it.each([
    ['en', ['Prenatal', 'Unknown', 'Deceased', 'Consanguinity in family']],
    ['fr', ['Prénatal', 'Inconnu', 'Décédé', 'Consanguinité dans la famille']],
  ])('shows the case category, sex, life status and consanguinity in %s', async (language, labels) => {
    await i18n.changeLanguage(language);
    const screen = await renderCards(
      caseWithCodes({ sex: 'unknown', lifeStatus: 'deceased', consanguinity: 'consanguinity', category: 'prenatal' }),
    );

    for (const label of labels) {
      await expect.element(screen.getByText(label, { exact: true })).toBeVisible();
    }
  });

  it('shows the code of a value without a key', async () => {
    await i18n.changeLanguage('fr');
    const screen = await renderCards(
      caseWithCodes({ sex: 'sex_x', lifeStatus: 'status_x', consanguinity: 'consanguinity_x', category: 'category_x' }),
    );

    for (const code of ['category_x', 'sex_x', 'status_x', 'consanguinity_x']) {
      await expect.element(screen.getByText(code, { exact: true })).toBeVisible();
    }
  });
});
