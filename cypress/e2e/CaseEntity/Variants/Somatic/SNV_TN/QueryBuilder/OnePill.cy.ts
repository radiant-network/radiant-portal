/// <reference types="cypress"/>
import 'support/commands';
import { data } from 'pom/shared/Data';
import { CaseEntity_Variants_QueryBuilder } from 'pom/pages/CaseEntity_Variants_QueryBuilder';
import { CaseEntity_Variants_SavedFilters } from 'pom/pages/CaseEntity_Variants_SavedFilters';

describe('Case Entity - Variants - Somatic - SNV (TN) - Query builder - One pill', () => {
  const setupTest = () => {
    cy.login();
    cy.visitCaseVariantsPage(data.caseSomatic.case, data.caseSomatic.seq.seq_id, 'SNV', { cohort: 'TN' });
    CaseEntity_Variants_SavedFilters.somatic.actions.selectFilterInDropdown('Cypress_QB_1Pill');
  };

  it('Show and hide field labels', () => {
    setupTest();
    CaseEntity_Variants_QueryBuilder.somatic.validations.shouldShowLabels(true /*shouldShow*/);

    CaseEntity_Variants_QueryBuilder.somatic.actions.toggleLabels();
    CaseEntity_Variants_QueryBuilder.somatic.validations.shouldShowLabels(false /*shouldShow*/);

    CaseEntity_Variants_QueryBuilder.somatic.actions.toggleLabels();
    CaseEntity_Variants_QueryBuilder.somatic.validations.shouldShowLabels(true /*shouldShow*/);
  });
});
