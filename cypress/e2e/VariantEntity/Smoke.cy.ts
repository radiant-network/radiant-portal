/// <reference types="cypress"/>
import 'support/commands';
import { data } from 'pom/shared/Data';
import { VariantEntity_EvidCond } from 'pom/pages/VariantEntity_EvidCond';
import { VariantEntity_Frequency } from 'pom/pages/VariantEntity_Frequency';
import { VariantEntity_Overview } from 'pom/pages/VariantEntity_Overview';
import { VariantEntity_Patients } from 'pom/pages/VariantEntity_Patients';

describe('Variant Entity - Smoke', () => {
  beforeEach(() => {
    cy.login();
  });

  it('Overview', () => {
    cy.visitAndIntercept(`/variants/entity/${data.variantGermline.locus_id}?tab=overview`, 'GET', '**/variants/germline/*/overview', 1);
    VariantEntity_Overview.mostDeleterious.validations.shouldShowGene();
  });

  it('Evidence & Conditions', () => {
    cy.visitAndIntercept(`/variants/entity/${data.variantGermline.locus_id}?tab=evidenceAndConditions`, 'GET', '**/conditions/clinvar', 1);
    VariantEntity_EvidCond.clinvarCard.validations.shouldShowRows();
  });

  it('Frequency', () => {
    cy.visitAndIntercept(`/variants/entity/${data.variantGermline.locus_id}?tab=frequency`, 'GET', '**/external_frequencies', 1);
    VariantEntity_Frequency.myNetwork.validations.shouldShowRows();
  });

  it('Patients', () => {
    cy.visitAndIntercept(`/variants/entity/${data.variantGermline.locus_id}?tab=patients`, 'POST', '**/cases/interpreted', 1);
    VariantEntity_Patients.interpreted.validations.shouldShowRows();
  });
});
