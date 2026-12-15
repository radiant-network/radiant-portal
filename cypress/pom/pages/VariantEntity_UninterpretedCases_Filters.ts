/// <reference types="cypress"/>
import { CommonSelectors } from '../shared/Selectors';

export const filters = [
  {
    key: 'diagnosis_lab_code',
    label: 'Diagnostic Lab',
    field: 'diagnosis_lab_code',
    isVisibleByDefault: true,
  },
  {
    key: 'filter_is_pass',
    label: 'Filter',
    field: 'filter_is_pass',
    isVisibleByDefault: true,
  },
  {
    key: 'zygosity',
    label: 'Zygosity',
    field: 'zygosity',
    isVisibleByDefault: true,
  },
  {
    key: 'transmission_mode',
    label: 'Transmission',
    field: 'transmission_mode',
    isVisibleByDefault: true,
  },
  {
    key: 'analysis_catalog_code',
    label: 'Analysis',
    field: 'analysis_catalog_code',
    isVisibleByDefault: false,
  },
  {
    key: 'sex_code',
    label: 'Sex',
    field: 'sex_code',
    isVisibleByDefault: false,
  },
];

export const VariantEntity_UninterpretedCases_Filters = {
  actions: {
    /**
     * Clicks the "More" button that reveals the filters hidden by default.
     */
    clickMoreButton() {
      cy.get(CommonSelectors.filterMoreButton).clickAndWait({ force: true });
    },
    /**
     * Reveals a filter hidden by default through the "More" button.
     * @param filterKey The hidden filter key (e.g. 'analysis_catalog_code').
     */
    revealHiddenFilter(filterKey: string) {
      VariantEntity_UninterpretedCases_Filters.actions.clickMoreButton();
      cy.get(CommonSelectors.filterOption('more', filterKey)).clickAndWait({ force: true });
    },
  },

  validations: {
    /**
     * Validates that a filter hidden by default is not rendered until revealed through "More".
     * @param filterKey The hidden filter key to reveal (e.g. 'analysis_catalog_code').
     */
    shouldRevealHiddenFilter(filterKey: string) {
      cy.get(CommonSelectors.filterButton(filterKey)).should('not.exist');
      VariantEntity_UninterpretedCases_Filters.actions.revealHiddenFilter(filterKey);
      cy.get(CommonSelectors.filterButton(filterKey)).should('exist');
    },
  },
};
