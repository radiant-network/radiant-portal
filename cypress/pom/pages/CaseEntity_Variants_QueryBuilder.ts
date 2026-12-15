/// <reference types="cypress"/>
import { CommonSelectors } from 'pom/shared/Selectors';

export const CaseEntity_Variants_QueryBuilder = {
  actions: {
    /**
     * Turns the field labels switch on if it is displayed and off (it is hidden while no query has pills).
     */
    forceCheckToggleLabels() {
      cy.get(CommonSelectors.querybuilderHeader).should('exist');
      cy.get('body').then($body => {
        const $switch = $body.find(CommonSelectors.labelsSwitch);
        if ($switch.length && $switch.attr('data-state') !== 'checked') {
          cy.wrap($switch).clickAndWait({ force: true });
        }
      });
    },
  },
};
