/// <reference types="cypress"/>
import { CommonSelectors } from 'pom/shared/Selectors';

const sheet = '[role="dialog"]';
const codeCell = (code: string) => cy.contains(`${CommonSelectors.tableRow()} span`, new RegExp(`^${code}$`));
const row = (code: string) => codeCell(code).closest(CommonSelectors.tableRow());

const openRowAction = (code: string, action: string) => {
  row(code).find(CommonSelectors.actionButton).click({ force: true });
  cy.get(`[role="menuitem"]:contains("${action}")`).click({ force: true });
};

const submitSheet = (method: string) => {
  cy.intercept(method, '**/analysis_catalog{,/**}').as('saveAnalysis');
  cy.get(`${sheet} ${CommonSelectors.submitTypeButton}`).click({ force: true });
  cy.wait('@saveAnalysis');
};

export const Admin_AnalysisCatalog = {
  api: {
    /**
     * Creates the analysis with the first diagnostic lab of the tenant.
     * @param token The Bearer authentication token.
     * @param code The analysis code.
     * @param name The English and French name.
     */
    createAnalysis(token: string, code: string, name: string) {
      cy.apiCall('GET', 'organizations', '', token).then(res => {
        const lab = res.body.find((organization: { category_code: string }) => organization.category_code === 'diagnostic_laboratory');
        const body = { code, name_en: name, name_fr: name, case_type_code: 'germline', diagnosis_lab_codes: [lab.code] };
        cy.apiCall('POST', 'analysis_catalog', JSON.stringify(body), token).its('status').should('eq', 201);
      });
    },
    /**
     * Deletes the analysis when it exists.
     * @param token The Bearer authentication token.
     * @param code The analysis code.
     */
    deleteAnalysis(token: string, code: string) {
      cy.apiCall('DELETE', `analysis_catalog/${code}`, '', token).its('status').should('be.oneOf', [204, 404]);
    },
  },

  actions: {
    /**
     * Creates an analysis through the form, with the first diagnostic lab offered.
     * @param code The analysis code.
     * @param name The English and French name.
     */
    createAnalysis(code: string, name: string) {
      cy.get('button:contains("Add analysis")').click({ force: true });
      cy.get(`${sheet} input[name="code"]`).type(code);
      cy.get(`${sheet} input[name="name_en"]`).type(name);
      cy.get(`${sheet} input[name="name_fr"]`).type(name);
      cy.get(CommonSelectors.datacy('case-type-select')).click({ force: true });
      cy.get('[role="option"]:contains("Germline")').click({ force: true });
      // The closing select takes the focus back, which would close the lab list.
      cy.get(CommonSelectors.datacy('case-type-select')).should('have.focus');
      cy.get(`${sheet} input[aria-label="Diagnostic labs"]`).should('be.enabled').click({ force: true });
      // The list closes on blur unless the pointer is over it.
      cy.get(`${sheet} [role="option"]:visible`).first().realHover().click();
      submitSheet('POST');
    },
    /**
     * Deletes an analysis from its row menu.
     * @param code The analysis code.
     */
    deleteAnalysis(code: string) {
      openRowAction(code, 'Delete');
      cy.intercept('DELETE', '**/analysis_catalog/**').as('deleteAnalysis');
      cy.get(CommonSelectors.datacy('delete-analysis-confirm-button')).click({ force: true });
      cy.wait('@deleteAnalysis');
    },
    /**
     * Renames an analysis in English from its row menu.
     * @param code The analysis code.
     * @param name The new English name.
     */
    editName(code: string, name: string) {
      openRowAction(code, 'Edit');
      cy.get(`${sheet} input[name="name_en"]`).clear();
      cy.get(`${sheet} input[name="name_en"]`).type(name);
      submitSheet('PUT');
    },
  },

  validations: {
    /**
     * Checks that the table shows the analysis, with its name.
     * @param code The analysis code.
     * @param name The expected name.
     * @param shouldExist Whether the analysis should be listed (default: true).
     */
    shouldShowAnalysis(code: string, name: string, shouldExist: boolean = true) {
      if (!shouldExist) {
        codeCell(code).should('not.exist');
        return;
      }
      row(code).contains(name).should('exist');
    },
  },
};
