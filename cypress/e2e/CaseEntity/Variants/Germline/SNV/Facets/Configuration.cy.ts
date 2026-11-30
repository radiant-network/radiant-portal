/// <reference types="cypress"/>
import 'support/commands';
import { data } from 'pom/shared/Data';
import { CaseEntity_Variants_Facets } from 'pom/pages/CaseEntity_Variants_Facets';
import { CaseEntity_Variants_SavedFilters } from 'pom/pages/CaseEntity_Variants_SavedFilters';

describe('Case Entity - Variants - Germline - SNV - Facets - Configuration', () => {
  const setupTest = () => {
    cy.login();
    cy.visitCaseVariantsPage(data.case.case, data.case.seq.seq_id, 'SNV');
    CaseEntity_Variants_SavedFilters.snv.actions.selectFilterInDropdown('Cypress_All_Variants'); // Apply a filter for a cleaner query builder
    CaseEntity_Variants_SavedFilters.snv.actions.clickNewFilterButton(); // Clean Query Builder
  };

  it('Order', () => {
    setupTest();
    CaseEntity_Variants_Facets.snv.validations.shouldShowAllFacets('Panel');
    CaseEntity_Variants_Facets.snv.validations.shouldShowAllFacets('Variant');
    CaseEntity_Variants_Facets.snv.validations.shouldShowAllFacets('Gene');
    CaseEntity_Variants_Facets.snv.validations.shouldShowAllFacets('Pathogenicity');
    CaseEntity_Variants_Facets.snv.validations.shouldShowAllFacets('Frequency');
    CaseEntity_Variants_Facets.snv.validations.shouldShowAllFacets('Occurrence');
  });

  it('Expand and collapse', () => {
    setupTest();
    CaseEntity_Variants_Facets.snv.validations.shouldExpandAndCollapse();
  });

  it('Default operator', () => {
    setupTest();
    CaseEntity_Variants_Facets.snv.validations.shouldNumericalHaveDefaultOperator();
  });

  it('Dictionary', () => {
    setupTest();
    CaseEntity_Variants_Facets.snv.validations.shouldHaveDictionary();
  });

  it('Badge', () => {
    setupTest();
    CaseEntity_Variants_Facets.snv.validations.shouldShowBadges('Frequency');
  });

  it('Tooltip', () => {
    setupTest();
    CaseEntity_Variants_Facets.snv.validations.shouldHaveTooltip();
  });
});
