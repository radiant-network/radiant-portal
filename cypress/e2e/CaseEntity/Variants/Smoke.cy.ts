/// <reference types="cypress"/>
import 'support/commands';
import { data } from 'pom/shared/Data';
import { CommonSelectors } from 'pom/shared/Selectors';
import { CaseEntity_Variants_CNV_Table } from 'pom/pages/CaseEntity_Variants_CNV_Table';
import { OverlappingGenesModal } from 'pom/pages/OverlappingGenesModal';

describe('Case Entity - Variants - Smoke', () => {
  beforeEach(() => {
    cy.login();
  });

  it('Germline SNV', () => {
    cy.visitCaseVariantsPage(data.case.case, data.case.seq.seq_id, 'SNV');
    cy.get(CommonSelectors.tableRow()).should('have.length.gte', 1);
  });

  it('Germline CNV', () => {
    cy.visitCaseVariantsPage(data.case.case, data.case.seq.seq_id, 'CNV');
    cy.get(CommonSelectors.tableRow()).should('have.length.gte', 1);
  });

  it('Germline CNV - Overlapping genes', () => {
    cy.visitCaseVariantsPage(data.case.case, data.case.seq.seq_id, 'CNV', data.cnvGermline.sqon);
    CaseEntity_Variants_CNV_Table.actions.clickTableCellLink(data.cnvGermline, 'nb_genes');
    OverlappingGenesModal.validations.shouldModalOpen();
    OverlappingGenesModal.validations.shouldShowRows();
  });

  it('Somatic SNV (TN)', () => {
    cy.visitCaseVariantsPage(data.caseSomatic.case, data.caseSomatic.seq.seq_id, 'SNV', { cohort: 'TN' });
    cy.get(CommonSelectors.tableRow()).should('have.length.gte', 1);
  });

  it('Somatic SNV (TO)', () => {
    cy.visitCaseVariantsPage(data.caseSomatic.case, data.caseSomatic.seq.seq_id, 'SNV', { cohort: 'TO' });
    cy.get(CommonSelectors.tableRow()).should('have.length.gte', 1);
  });
});
