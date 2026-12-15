/// <reference types="cypress"/>
import 'support/commands';
import { data } from 'pom/shared/Data';
import { CaseEntity_Variants_Facets } from 'pom/pages/CaseEntity_Variants_Facets';
import { CaseEntity_Variants_SavedFilters } from 'pom/pages/CaseEntity_Variants_SavedFilters';
import { UploadListModal } from 'pom/pages/UploadListModal';

describe('Case Entity - Variants - Somatic - SNV (TN) - Facets - Upload List', () => {
  const setupTest = () => {
    cy.login();
    cy.visitCaseVariantsPage(data.caseSomatic.case, data.caseSomatic.seq.seq_id, 'SNV', { cohort: 'TN' });
    CaseEntity_Variants_SavedFilters.snv.actions.selectFilterInDropdown('Cypress_All_Variants'); // Apply a filter for a cleaner query builder
    CaseEntity_Variants_SavedFilters.snv.actions.clickNewFilterButton(); // Clean Query Builder
    CaseEntity_Variants_Facets.somatic.actions.clickSidebarSection('Gene');
  };

  const setupUpload = () => {
    setupTest();
    CaseEntity_Variants_Facets.somatic.actions.openUploadListModal();
    UploadListModal.actions.typeIdentifiers(`${data.variantSomatic.gene.toLowerCase()}\nunknownGene`);
  };

  it('Info popover', () => {
    setupTest();
    CaseEntity_Variants_Facets.somatic.actions.openUploadListModal();
    UploadListModal.validations.shouldShowPopover();
  });

  it('Collapsible summary', () => {
    setupUpload();
    UploadListModal.actions.toggleSummary();
    UploadListModal.validations.shouldSummaryBeVisible(true);
    UploadListModal.actions.toggleSummary();
    UploadListModal.validations.shouldSummaryBeVisible(false);
  });

  it('Cancel button', () => {
    setupUpload();
    UploadListModal.actions.clickCancelButton();
    UploadListModal.validations.shouldModalOpen(false /*shouldBeOpen*/);
  });
});
