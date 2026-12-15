/// <reference types="cypress"/>
import { data } from 'pom/shared/Data';

describe('Sequencing - Details - Content', () => {
  it('Sequencer and protocol', () => {
    const Auth = Cypress.expose('globalData').Authorization;

    cy.apiCall('GET', `sequencing/${data.case.seq.seq_id}/details`, '', Auth.token).then(res => {
      expect(res.status).to.eq(200);
      expect(res.body.sequencer_id).to.eq(data.case.seq.sequencer_id);
      expect(res.body.protocol).to.eq(data.case.seq.protocol);
    });
  });
});
