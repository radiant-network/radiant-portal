/// <reference types="cypress"/>
import { data } from 'pom/shared/Data';

describe('Patients - Lookup - Not found', () => {
  let response: any;

  before(() => {
    const Auth = Cypress.expose('globalData').Authorization;

    cy.apiCall('GET', `cases/${data.case.case}`, '', Auth.token)
      .then((caseRes: any) => {
        const proband = caseRes.body.members.find((member: any) => member.relationship_to_proband === 'proband');
        const query = `organization_code=${encodeURIComponent(proband.organization_code)}&submitter_patient_id=${encodeURIComponent(data.patientLookup.unknown_identifier)}`;
        return cy.apiCall('GET', `patients/lookup?${query}`, '', Auth.token);
      })
      .then((res: any) => {
        response = res;
      });
  });

  it('Request status', () => {
    expect(response.status).to.eq(200);
  });

  it('Return no patient', () => {
    expect(response.body).to.eq(null);
  });
});
