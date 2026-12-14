/// <reference types="cypress"/>
import { CommonSelectors } from 'pom/shared/Selectors';
import { findFacetData } from 'pom/shared/Utils';
import { tableCNVFacets, tableSNVFacets, tableSomaticFacets } from './CaseEntity_Variants_Facets';

type FacetRef = { section: string; facet: string };

const generateQueryBuilderFunctions = (tableFacets: any[], multiselectFacet: FacetRef) => {
  const actions = {
    /**
     * Toggles the collapse/expand state of the query panel.
     */
    toggleCollapse() {
      cy.get(CommonSelectors.querybuilderToggle).clickAndWait({ force: true });
    },
    /**
     * Toggles the field labels switch.
     */
    toggleLabels() {
      cy.get(CommonSelectors.labelsSwitch).clickAndWait({ force: true });
    },
    /**
     * Turns the field labels switch on if it is displayed and off (it is hidden while no query has pills).
     */
    forceCheckToggleLabels() {
      cy.get(CommonSelectors.querybuilderHeader).should('exist');
      cy.get('body').then($body => {
        const $switch = $body.find(CommonSelectors.labelsSwitch);
        if ($switch.length && $switch.attr('data-state') !== 'checked') {
          cy.wrap($switch).clickAndWait({ force: true });
        }
      });
    },
  };

  const validations = {
    /**
     * Checks the collapsed/expanded state of the query panel.
     * @param collapsed Whether the panel should be collapsed.
     */
    shouldBeCollapsed(collapsed: boolean) {
      cy.get(CommonSelectors.querybuilderToggle).should('have.attr', 'data-state', collapsed ? 'closed' : 'open');
    },
    /**
     * Checks whether the pills of the active query display the multiselect (chromosome) field label.
     * @param shouldShow Whether the multiselect facet label should be visible.
     */
    shouldShowLabels(shouldShow: boolean) {
      const strExist = shouldShow ? 'exist' : 'not.exist';
      cy.get(`${CommonSelectors.queryActive} ${CommonSelectors.queryPill}`)
        .contains(findFacetData(tableFacets, multiselectFacet.section, multiselectFacet.facet).name)
        .should(strExist);
    },
  };

  return { actions, validations };
};

const chromosomeFacet: FacetRef = { section: 'Variant', facet: 'chromosome' };

export const CaseEntity_Variants_QueryBuilder = {
  snv: generateQueryBuilderFunctions(tableSNVFacets, chromosomeFacet),
  cnv: generateQueryBuilderFunctions(tableCNVFacets, chromosomeFacet),
  somatic: generateQueryBuilderFunctions(tableSomaticFacets, chromosomeFacet),
};
