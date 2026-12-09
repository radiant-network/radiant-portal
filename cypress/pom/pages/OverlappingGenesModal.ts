/// <reference types="cypress"/>
import { CommonSelectors } from 'pom/shared/Selectors';

const selectors = {
  tableId: '[id="overlapping-genes-table"]',
};

export const OverlappingGenesModal = {
  validations: {
    /**
     * Checks that the overlapping genes modal (and its table) is displayed.
     */
    shouldModalOpen() {
      cy.get(CommonSelectors.animateIn).contains('Overlapping Genes with CNV').should('exist');
    },
    /**
     * Checks that the overlapping genes table shows at least one row.
     */
    shouldShowRows() {
      cy.get(CommonSelectors.tableRow(selectors.tableId)).should('have.length.gte', 1);
    },
  },
};
