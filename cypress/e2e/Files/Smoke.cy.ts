/// <reference types="cypress"/>
import 'support/commands';
import { CommonSelectors } from 'pom/shared/Selectors';

describe('Files - Smoke', () => {
  beforeEach(() => {
    cy.login();
  });

  it('Files', () => {
    cy.visitFilesPage();
    cy.get(CommonSelectors.tableRow()).should('have.length.gte', 1);
  });
});
