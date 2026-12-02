/// <reference types="cypress"/>
import 'support/commands';
import { setupOnce } from 'support/setupOnce';
import { CaseEntity_Files } from 'pom/pages/CaseEntity_Files';
import { data } from 'pom/shared/Data';

// The tests share one page: each one restores what it changes.
describe('CaseEntity - Files - Columns', { testIsolation: false }, () => {
  setupOnce(() => {
    cy.login();
    cy.visitCaseFilesPage(data.file.case);
  });

  describe('All columns shown', () => {
    setupOnce(() => {
      CaseEntity_Files.actions.showAllColumns();
    });

    it('Hide and show column', () => {
      CaseEntity_Files.validations.shouldDisplayColumn('name');
      CaseEntity_Files.actions.hideColumn('name');
      CaseEntity_Files.validations.shouldNotDisplayColumn('name');
      CaseEntity_Files.actions.showColumn('name');
      CaseEntity_Files.validations.shouldDisplayColumn('name');
    });

    it('Pin and unpin column', () => {
      CaseEntity_Files.validations.shouldUnpinnedColumn('type');
      CaseEntity_Files.actions.pinColumn('type');
      CaseEntity_Files.validations.shouldPinnedColumn('type');
      CaseEntity_Files.actions.unpinColumn('type');
      CaseEntity_Files.validations.shouldUnpinnedColumn('type');
    });
  });
});
