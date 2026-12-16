/// <reference types="cypress"/>
import { data } from 'pom/shared/Data';

describe('Variants - Germline - Cases - Uninterpreted', () => {
  let response: any;

  before(() => {
    const Auth = Cypress.expose('globalData').Authorization;
    const body = JSON.stringify({ limit: 20, page_index: 0 });

    cy.apiCall('POST', `variants/germline/${data.variantGermline.locus_id}/cases/uninterpreted`, body, Auth.token).then(res => {
      response = res;
    });
  });

  it('Request status', () => {
    expect(response.status).to.eq(200);
  });

  it('Return content', () => {
    expect(response.body.count).to.be.gte(1);
    expect(
      response.body.list.map((item: { case_id: number }) => String(item.case_id)),
      'cases of the variant'
    ).to.include(data.case.case);
  });
});
