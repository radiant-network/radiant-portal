/// <reference types="cypress"/>
import 'support/commands';
import { Admin_AnalysisCatalog } from 'pom/pages/Admin_AnalysisCatalog';

// Each account of the pool writes its own analysis, and each test sets it up: runs in parallel never share one.
describe('Admin - Analysis catalog', () => {
  const name = 'Cypress analysis';

  const setupTest = (withAnalysis: boolean) => {
    const token = Cypress.expose('globalData').Authorization.token;
    return cy.getUsername().then(username => {
      const code = `Cypress_${username.replace(/[^a-zA-Z0-9]/g, '_')}`.slice(0, 50);
      Admin_AnalysisCatalog.api.deleteAnalysis(token, code);
      if (withAnalysis) Admin_AnalysisCatalog.api.createAnalysis(token, code, name);
      cy.login();
      cy.visitAdminAnalysisCatalogPage();
      return cy.wrap(code);
    });
  };

  it('Create', () => {
    setupTest(false).then(code => {
      Admin_AnalysisCatalog.actions.createAnalysis(code, name);
      Admin_AnalysisCatalog.validations.shouldShowAnalysis(code, name);
    });
  });

  it('Edit', () => {
    setupTest(true).then(code => {
      Admin_AnalysisCatalog.validations.shouldShowAnalysis(code, name);
      Admin_AnalysisCatalog.actions.editName(code, `${name} edited`);
      Admin_AnalysisCatalog.validations.shouldShowAnalysis(code, `${name} edited`);
    });
  });

  it('Delete', () => {
    setupTest(true).then(code => {
      Admin_AnalysisCatalog.actions.deleteAnalysis(code);
      Admin_AnalysisCatalog.validations.shouldShowAnalysis(code, name, false);
    });
  });
});
