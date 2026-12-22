/// <reference types="cypress"/>
import { apiMessages } from '@/apiMessages';
import { data } from 'pom/shared/Data';

describe('Patients - Lookup - Organization without PHI access', () => {
  let response: any;

  before(() => {
    const Auth = Cypress.expose('globalData').Authorization;

    const query = `organization_code=${encodeURIComponent(data.patientLookup.organization_without_pii)}&submitter_patient_id=${encodeURIComponent(data.case.mrn)}`;
    cy.apiCall('GET', `patients/lookup?${query}`, '', Auth.token).then(res => {
      response = res;
    });
  });

  it('Request status', () => {
    expect(response.status).to.eq(403);
  });

  it('Return content', () => {
    expect(response.body).to.have.all.keys('status', 'message');
    expect(response.body).to.include({
      message: apiMessages.Forbidden,
    });
  });
});
