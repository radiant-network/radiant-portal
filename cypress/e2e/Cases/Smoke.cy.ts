/// <reference types="cypress"/>
import 'support/commands';
import { data } from 'pom/shared/Data';
import { CommonSelectors } from 'pom/shared/Selectors';
import { CaseEntity_Details } from 'pom/pages/CaseEntity_Details';

describe('Cases - Smoke', () => {
  beforeEach(() => {
    cy.login();
  });

  it('Cases', () => {
    cy.visitCasesPage();
    cy.get(CommonSelectors.tableRow()).should('have.length.gte', 1);
  });

  it('Case details', () => {
    cy.visitAndIntercept(`/case/entity/${data.case.case}?tab=details`, 'GET', `**/cases/${data.case.case}`, 1);
    CaseEntity_Details.sequencingCard.validations.shouldShowRows();
  });

  it('Case files', () => {
    cy.visitCaseFilesPage(data.case.case);
    cy.get(CommonSelectors.tableRow()).should('have.length.gte', 1);
  });
});
