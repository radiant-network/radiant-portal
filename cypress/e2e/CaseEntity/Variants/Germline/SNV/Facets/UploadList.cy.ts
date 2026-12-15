/// <reference types="cypress"/>
import 'support/commands';
import { data } from 'pom/shared/Data';
import { CaseEntity_Variants_Facets } from 'pom/pages/CaseEntity_Variants_Facets';
import { CaseEntity_Variants_SavedFilters } from 'pom/pages/CaseEntity_Variants_SavedFilters';
import { UploadListModal } from 'pom/pages/UploadListModal';

describe('Case Entity - Variants - Germline - SNV - Facets - Upload List', () => {
  const setupTest = () => {
    cy.login();
    cy.visitCaseVariantsPage(data.case.case, data.case.seq.seq_id, 'SNV');
    CaseEntity_Variants_SavedFilters.snv.actions.selectFilterInDropdown('Cypress_All_Variants'); // Apply a filter for a cleaner query builder
    CaseEntity_Variants_SavedFilters.snv.actions.clickNewFilterButton(); // Clean Query Builder
    CaseEntity_Variants_Facets.snv.actions.clickSidebarSection('Gene');
  };

  const setupUpload = () => {
    setupTest();
    CaseEntity_Variants_Facets.snv.actions.openUploadListModal();
    UploadListModal.actions.typeIdentifiers(`${data.variantGermline.gene.toLowerCase()}\nunknownGene`);
  };

  it('Info popover', () => {
    setupTest();
    CaseEntity_Variants_Facets.snv.actions.openUploadListModal();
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
