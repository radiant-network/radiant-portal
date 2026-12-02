/// <reference types="cypress"/>
import 'support/commands';
import { setupOnce } from 'support/setupOnce';
import { data } from 'pom/shared/Data';
import { VariantEntity_EvidCond } from 'pom/pages/VariantEntity_EvidCond';

// The tests share one page: each one restores what it changes.
describe('VariantEntity - EvidCond - ClinVar - Columns', { testIsolation: false }, () => {
  setupOnce(() => {
    cy.login();
    cy.visitVariantEvidCondPage(data.variantGermline.locus_id);
  });

  it('Pin and unpin column', () => {
    VariantEntity_EvidCond.clinvarCard.validations.shouldUnpinnedColumn('condition');
    VariantEntity_EvidCond.clinvarCard.actions.pinColumn('condition');
    VariantEntity_EvidCond.clinvarCard.validations.shouldPinnedColumn('condition');
    VariantEntity_EvidCond.clinvarCard.actions.unpinColumn('condition');
    VariantEntity_EvidCond.clinvarCard.validations.shouldUnpinnedColumn('condition');
  });
});
