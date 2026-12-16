/// <reference types="cypress"/>
import { CommonSelectors } from 'pom/shared/Selectors';

const selectors = {
  sequencingCard: {
    tableId: '[id="sequencing-experiments"]',
  },
};

export const CaseEntity_Details = {
  sequencingCard: {
    validations: {
      /**
       * Checks that the table shows at least one row.
       */
      shouldShowRows() {
        cy.get(CommonSelectors.tableRow(selectors.sequencingCard.tableId)).should('have.length.gte', 1);
      },
    },
  },
};
