/// <reference types="cypress"/>
import 'support/commands';
import { data } from 'pom/shared/Data';
import { CaseEntity_Variants_SNV_Table } from 'pom/pages/CaseEntity_Variants_SNV_Table';
import { VariantEntity_Patients } from 'pom/pages/VariantEntity_Patients';
import { CaseEntity_Variants_SavedFilters } from 'pom/pages/CaseEntity_Variants_SavedFilters';

describe('Case Entity - Variants - Germline - SNV - Table - Hyperlinks', () => {
  const setupTest = () => {
    cy.login();
    cy.visitCaseVariantsPage(data.case.case, data.case.seq.seq_id, 'SNV', data.variantGermline.sqon);
    CaseEntity_Variants_SNV_Table.germline.actions.showColumn('freq');
    CaseEntity_Variants_SavedFilters.snv.actions.selectFilterInDropdown('Cypress_All_Variants'); // Clean Query Builder
  };

  it('Freq. G (WGS)', () => {
    setupTest();
    CaseEntity_Variants_SNV_Table.germline.actions.clickTableCellLink(data.variantGermline, 'freq');
    VariantEntity_Patients.validations.shouldHaveActiveTab();
  });
});
