/// <reference types="cypress"/>
import { CommonSelectors } from 'pom/shared/Selectors';

const selectors = {
  interpreted: {
    tableId: '[id="interpreted-cases"]',
  },
};

export const VariantEntity_Patients = {
  interpreted: {
    validations: {
      /**
       * Checks that the table shows at least one row.
       */
      shouldShowRows() {
        cy.get(CommonSelectors.tableRow(selectors.interpreted.tableId)).should('have.length.gte', 1);
      },
    },
  },
};
