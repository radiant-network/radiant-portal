/// <reference types="cypress"/>
import { CommonSelectors } from 'pom/shared/Selectors';

const selectors = {
  clinvarCard: {
    tableId: '[id="pathogenic-evidence"]',
  },
};

export const VariantEntity_EvidCond = {
  clinvarCard: {
    validations: {
      /**
       * Checks that the table shows at least one row.
       */
      shouldShowRows() {
        cy.get(CommonSelectors.tableRow(selectors.clinvarCard.tableId)).should('have.length.gte', 1);
      },
    },
  },
};
