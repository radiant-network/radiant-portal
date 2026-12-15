/// <reference types="cypress"/>
import { CommonSelectors } from 'pom/shared/Selectors';

const selectors = {
  tab: '[data-cy="evidence-tab"]',

  clinvarCard: {
    tableId: '[id="pathogenic-evidence"]',
  },
};

const generateTableValidationsFunctions = (tableId: string) => ({
  /**
   * Checks that the table shows at least one row.
   */
  shouldShowRows() {
    cy.get(CommonSelectors.tableRow(tableId)).should('have.length.gte', 1);
  },
});

export const VariantEntity_EvidCond = {
  validations: {
    /**
     * Checks that the tab is active.
     */
    shouldHaveActiveTab() {
      cy.get(selectors.tab).shouldBeActiveTab();
    },
    /**
     * Validates the title of the page.
     * @param dataVariant The variant object.
     */
    shouldHaveTitle(dataVariant: any) {
      cy.get(CommonSelectors.title).contains(dataVariant.variant).should('exist');
    },
  },

  clinvarCard: {
    validations: generateTableValidationsFunctions(selectors.clinvarCard.tableId),
  },
};
