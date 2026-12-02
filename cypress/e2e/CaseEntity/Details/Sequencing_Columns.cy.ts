/// <reference types="cypress"/>
import 'support/commands';
import { setupOnce } from 'support/setupOnce';
import { CaseEntity_Details } from 'pom/pages/CaseEntity_Details';
import { data } from 'pom/shared/Data';

// The tests share one page: each one restores what it changes.
describe('CaseEntity - Details - Sequencing - Columns', { testIsolation: false }, () => {
  setupOnce(() => {
    cy.login();
    cy.visitCaseDetailsPage(data.case.case);
  });

  it('Pin and unpin column', () => {
    CaseEntity_Details.sequencingCard.validations.shouldUnpinnedColumn('seq_id');
    CaseEntity_Details.sequencingCard.actions.pinColumn('seq_id');
    CaseEntity_Details.sequencingCard.validations.shouldPinnedColumn('seq_id');
    CaseEntity_Details.sequencingCard.actions.unpinColumn('seq_id');
    CaseEntity_Details.sequencingCard.validations.shouldUnpinnedColumn('seq_id');
  });
});
