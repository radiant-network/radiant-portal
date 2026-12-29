/// <reference types="cypress"/>
import { data } from 'pom/shared/Data';

describe('MONDO - Tree', () => {
  const ROOT_ID = 'MONDO:0700096';
  // MONDO holds about 23,000 human diseases: fewer means a partial import
  const MIN_TERM_COUNT = 15000;
  const mondoId = data.case.primary_condition_id;
  let response: any;

  before(() => {
    const Auth = Cypress.expose('globalData').Authorization;

    cy.apiCall('GET', 'mondo/tree', '', Auth.token).then(res => {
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
    expect(termOf(mondoId).name).to.eq(data.case.primary_condition_name);
    expect(termOf(mondoId).parents).to.not.be.empty;
  });
});
