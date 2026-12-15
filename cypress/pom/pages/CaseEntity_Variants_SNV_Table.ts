/// <reference types="cypress"/>
import { CommonSelectors } from '../shared/Selectors';

const selectors = {
  tab: '[data-cy="variants-tab"]',
  toggle: '[data-cy="tabs-trigger-SNV"]',
};

const tableCellSelector = (dataVariant: any) => `${CommonSelectors.tableRow()}:contains("${dataVariant.variant}") ${CommonSelectors.tableCellData}`;

export const CaseEntity_Variants_SNV_Table = {
  germline: {
    actions: {
      /**
       * Select an action with the table action button.
       * @param dataVariant The variant object.
       * @param action The action id to do (preview | view_variant | open_in_igv | ucsc | litvar).
       */
      selectAction(dataVariant: any, action: string) {
        cy.get(tableCellSelector(dataVariant)).last().find(CommonSelectors.actionButton).clickAndWait({ force: true });
        cy.get(`${CommonSelectors.menuPopper} ${CommonSelectors.menuItem(action)}`).clickAndWait({ force: true });
      },
    },
    validations: {
      /**
       * Checks that the tab and toggle are active.
       */
      shouldHaveActiveTabAndToggle() {
        cy.get(selectors.tab).shouldBeActiveTab();
        cy.get(selectors.toggle).shouldBeDataState('active');
      },
      /**
       * Validates the title of the page.
       * @param dataCase The case object.
       */
      shouldHaveTitle(dataCase: any) {
        cy.get(CommonSelectors.title).contains(`Case ${dataCase.case}`).should('exist');
      },
    },
  },
};
