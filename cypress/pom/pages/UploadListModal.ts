/// <reference types="cypress"/>
import { CommonSelectors } from 'pom/shared/Selectors';
import { buildBilingualRegExp } from 'pom/shared/Utils';

export const UploadListModal = {
  actions: {
    /**
     * Clicks the cancel button (closes the modal without applying).
     */
    clickCancelButton() {
      cy.get(CommonSelectors.uploadListCancel).clickAndWait({ force: true });
    },
    /**
     * Expands (or collapses) the summary section by clicking its title.
     */
    toggleSummary() {
      cy.get(`${CommonSelectors.modal} ${CommonSelectors.cardTitle}`).clickAndWait({ force: true });
    },
    /**
     * Types identifiers in the textarea and waits for the gene search to resolve.
     * @param text The identifiers to type (separators: comma, space, new line).
     */
    typeIdentifiers(text: string) {
      cy.intercept('POST', '**/genes/search').as('postGeneSearch');
      cy.get(`${CommonSelectors.modal} ${CommonSelectors.uploadTextarea}`).type(text, { force: true });
      cy.wait('@postGeneSearch');
    },
  },

  validations: {
    /**
     * Checks that the modal is displayed.
     * @param shouldBeOpen Whether the modal should be open (default: true).
     */
    shouldModalOpen(shouldBeOpen: boolean = true) {
      cy.get(CommonSelectors.modal).should(shouldBeOpen ? 'be.visible' : 'not.exist');
    },
    /**
     * Validates the info popover content (identifiers, separators, file formats).
     * The modal must be open.
     */
    shouldShowPopover() {
      cy.get(CommonSelectors.uploadListInfo).realHover();
      cy.get(CommonSelectors.uploadListPopover).should('be.visible');
      cy.get(CommonSelectors.uploadListPopover).contains(buildBilingualRegExp('uploadPopoverTitle')).should('exist');
      cy.get(CommonSelectors.uploadListPopover).contains(buildBilingualRegExp('uploadPopoverIdentifiersValues')).should('exist');
      cy.get(CommonSelectors.uploadListPopover).contains(buildBilingualRegExp('uploadPopoverSeparatorsValues')).should('exist');
      cy.get(CommonSelectors.uploadListPopover).contains(buildBilingualRegExp('uploadPopoverFileFormatsValues')).should('exist');
    },
    /**
     * Validates whether the summary section (matched table) is visible.
     * @param shouldBeVisible Whether the summary should be visible (default: true).
     */
    shouldSummaryBeVisible(shouldBeVisible: boolean = true) {
      cy.get(CommonSelectors.matchedTable).should(shouldBeVisible ? 'be.visible' : 'not.exist');
    },
  },
};
