/// <reference types="cypress"/>
import { CommonSelectors } from 'pom/shared/Selectors';

const selectors = {
  myNetwork: {
    tableId: '[id="primary_condition_tab"]',
  },
};

export const VariantEntity_Frequency = {
  myNetwork: {
    validations: {
      /**
       * Checks that the table shows at least one row.
       */
      shouldShowRows() {
        cy.get(CommonSelectors.tableRow(selectors.myNetwork.tableId)).should('have.length.gte', 1);
      },
    },
  },
};
