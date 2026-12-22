/// <reference types="cypress"/>
import { data } from 'pom/shared/Data';

describe('HPO - Tree', () => {
  const ROOT_ID = 'HP:0000118';
  // The HPO holds about 19,000 phenotypic abnormalities: fewer means a partial import
  const MIN_TERM_COUNT = 15000;
  const hpoId = data.variantGermline.hpo.hpo_id;
  let response: any;

  before(() => {
    const Auth = Cypress.expose('globalData').Authorization;

    cy.apiCall('GET', 'hpo/tree', '', Auth.token).then(res => {
      response = res;
    });
  });

  it('Request status', () => {
    expect(response.status).to.eq(200);
  });

  it('Return content', () => {
    const termOf = (id: string) => response.body.find((term: any) => term.id === id);

    expect(response.body.length).to.be.greaterThan(MIN_TERM_COUNT);
    expect(termOf(ROOT_ID).parents).to.deep.eq([]);
    expect(termOf(hpoId).name).to.eq(data.variantGermline.hpo.condition);
    expect(termOf(hpoId).parents).to.not.be.empty;
  });
});
