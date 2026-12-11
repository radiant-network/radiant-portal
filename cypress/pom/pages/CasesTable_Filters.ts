/// <reference types="cypress"/>
import { CommonSelectors } from '../shared/Selectors';

export const filters = [
  {
    key: 'assignee_id',
    label: 'Assignment',
    field: 'assignee_id',
    isVisibleByDefault: true,
  },
  {
    key: 'priority_code',
    label: 'Priority',
    field: 'priority_code',
    isVisibleByDefault: true,
  },
  {
    key: 'status_code',
    label: 'Status',
    field: 'status_code',
    isVisibleByDefault: true,
  },
  {
    key: 'case_type',
    label: 'Type',
    field: 'case_type',
    isVisibleByDefault: true,
  },
  {
    key: 'diagnosis_lab_code',
    label: 'Diagnostic lab',
    field: 'diagnosis_lab_code',
    isVisibleByDefault: true,
  },
  {
    key: 'analysis_catalog_code',
    label: 'Analysis',
    field: 'analysis_catalog_code',
    isVisibleByDefault: true,
  },
  {
    key: 'project_code',
    label: 'Project',
    field: 'project_code',
    isVisibleByDefault: false,
  },
  {
    key: 'ordering_organization_code',
    label: 'Prescribing Institution',
    field: 'ordering_organization_code',
    isVisibleByDefault: false,
  },
  {
    key: 'panel_code',
    label: 'Panel',
    field: 'panel_code',
    isVisibleByDefault: false,
  },
  {
    key: 'resolution_status_code',
    label: 'Resolution',
    field: 'resolution_status_code',
    isVisibleByDefault: false,
  },
  {
    key: 'life_status_code',
    label: 'Vital Status',
    field: 'proband_life_status_code',
    isVisibleByDefault: false,
  },
  {
    key: 'case_category_code',
    label: 'Pre/Postnatal',
    field: 'case_category_code',
    isVisibleByDefault: false,
  },
];

export const CasesTable_Filters = {
  actions: {
    /**
     * Clicks the "More" button that reveals the filters hidden by default.
     */
    clickMoreButton() {
      cy.get(CommonSelectors.filterMoreButton).clickAndWait({ force: true });
    },
    /**
     * Opens a filter popover by clicking its trigger button.
     * @param filterKey The filter key (e.g. 'priority_code').
     */
    openFilter(filterKey: string) {
      cy.get(CommonSelectors.filterButton(filterKey)).clickAndWait({ force: true });
    },
    /**
     * Reveals a filter hidden by default through the "More" button.
     * @param filterKey The hidden filter key (e.g. 'project_code').
     */
    revealHiddenFilter(filterKey: string) {
      CasesTable_Filters.actions.clickMoreButton();
      cy.get(CommonSelectors.filterOption('more', filterKey)).clickAndWait({ force: true });
    },
    /**
     * Selects an option by its key.
     * @param filterKey The filter key (e.g. 'case_type').
     * @param optionKey The option key (e.g. 'germline_family').
     */
    selectOption(filterKey: string, optionKey: string) {
      cy.get(CommonSelectors.filterOption(filterKey, optionKey)).clickAndWait({ force: true });
    },
  },

  validations: {
    /**
     * Validates that a filter hidden by default is not rendered until revealed through "More".
     * @param filterKey The hidden filter key to reveal (e.g. 'project_code').
     */
    shouldRevealHiddenFilter(filterKey: string) {
      cy.get(CommonSelectors.filterButton(filterKey)).should('not.exist');
      CasesTable_Filters.actions.revealHiddenFilter(filterKey);
      cy.get(CommonSelectors.filterButton(filterKey)).should('exist');
    },
  },
};
