/// <reference types="cypress"/>
import { CommonSelectors } from 'pom/shared/Selectors';

const selectors = {
  mostDeleterious: {
    card: '[data-cy="most-deleterious-consequence-card"]',
  },
};

export const VariantEntity_Overview = {
  mostDeleterious: {
    validations: {
      /**
       * Checks that the card shows the gene of the variant.
       */
      shouldShowGene() {
        cy.get(`${selectors.mostDeleterious.card} ${CommonSelectors.datacy('gene')}`).should('exist');
      },
    },
  },
};
