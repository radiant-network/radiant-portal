/// <reference types="cypress"/>
import { data } from 'pom/shared/Data';

describe('Patients - Lookup - Found', () => {
  let proband: any;
  let response: any;

  before(() => {
    const Auth = Cypress.expose('globalData').Authorization;

    cy.apiCall('GET', `cases/${data.case.case}`, '', Auth.token)
      .then((caseRes: any) => {
        proband = caseRes.body.members.find((member: any) => member.relationship_to_proband === 'proband');
        const query = `organization_code=${encodeURIComponent(proband.organization_code)}&submitter_patient_id=${encodeURIComponent(proband.submitter_patient_id)}`;
        return cy.apiCall('GET', `patients/lookup?${query}`, '', Auth.token);
      })
      .then((res: any) => {
        response = res;
      });
  });

  it('Request status', () => {
    expect(response.status).to.eq(200);
  });

  it('Return the patient of the case', () => {
    expect(response.body.id).to.eq(proband.patient_id);
    ['organization_code', 'submitter_patient_id', 'first_name', 'last_name', 'sex_code', 'jhn', 'life_status_code'].forEach(field => {
      expect(response.body[field], field).to.eq(proband[field]);
    });
    expect(response.body.date_of_birth, 'date_of_birth').to.eq(proband.date_of_birth?.slice(0, 10));
  });
});
