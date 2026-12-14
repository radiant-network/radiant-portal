/// <reference types="cypress"/>
import { CommonSelectors } from 'pom/shared/Selectors';

const selectors = {
  tab: '[data-cy="overview-tab"]',

  mostDeleterious: {
    card: '[data-cy="most-deleterious-consequence-card"]',
  },

  interpretation: {
    card: '[data-cy="interpretation-card"]',
  },

  predictionScores: {
    card: '[data-cy="prediction-scores-card"]',
    viewAllButton: '[data-cy="view-all"]',
  },
};

export const VariantEntity_Overview = {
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

  mostDeleterious: {
    actions: {
      /**
       * Clicks the link of a specific field to navigate to its destination page within the app.
       * @param fieldId The ID of the field to click.
       * @param dataVariant The variant object.
       */
      clickLink(fieldId: string, dataVariant: any) {
        switch (fieldId) {
          case 'clinvar_classifications':
            cy.get(`${selectors.mostDeleterious.card} ${CommonSelectors.datacy(dataVariant.clinvar_classifications[0])}`).clickAndWait({ force: true });
            break;
          default:
            cy.get(`${selectors.mostDeleterious.card} ${CommonSelectors.datacy(fieldId)}`).clickAndWait({ force: true });
            break;
        }
      },
    },
    validations: {
      /**
       * Checks that the card shows the gene of the variant.
       */
      shouldShowGene() {
        cy.get(`${selectors.mostDeleterious.card} ${CommonSelectors.datacy('gene')}`).should('exist');
      },
    },
  },

  interpretation: {
    actions: {
      /**
       * Clicks the link of a specific field to navigate to its destination page within the app.
       * @param fieldId The ID of the field to click.
       */
      clickLink(fieldId: string) {
        switch (fieldId) {
          case 'my_network':
            cy.get(CommonSelectors.datacy(`${fieldId}-link`)).clickAndWait({ force: true });
            break;
          default:
            cy.get(`${selectors.interpretation.card} ${CommonSelectors.datacy(fieldId)}`).clickAndWait({ force: true });
            break;
        }
      },
    },
  },

  predictionScores: {
    actions: {
      /**
       * Opens the "View all" prediction scores modal.
       */
      openViewAll() {
        cy.get(selectors.predictionScores.viewAllButton).click({ force: true });
      },
    },
  },
};
