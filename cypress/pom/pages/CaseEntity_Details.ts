/// <reference types="cypress"/>
import { CommonSelectors } from 'pom/shared/Selectors';

const selectors = {
  tab: '[data-cy="details-tab"]',

  sequencingCard: {
    tableId: '[id="sequencing-experiments"]',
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

export const CaseEntity_Details = {
  validations: {
    /**
     * Checks that the tab is active.
     * @param dataSeq The seq object.
     */
    shouldHaveActiveTab() {
      cy.get(selectors.tab).shouldBeActiveTab();
    },
    /**
     * Validates the title of the page.
     * @param dataCase The case object.
     */
    shouldHaveTitle(dataCase: any) {
      cy.get(CommonSelectors.title).contains(`Case ${dataCase.case}`).should('exist');
    },
  },

  sequencingCard: {
    validations: generateTableValidationsFunctions(selectors.sequencingCard.tableId),
  },
};
