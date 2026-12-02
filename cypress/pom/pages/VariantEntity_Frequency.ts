/// <reference types="cypress"/>
import { CommonSelectors } from 'pom/shared/Selectors';
import { getColumnPosition } from 'pom/shared/Utils';

const selectors = {
  tab: '[data-cy="frequency-tab"]',

  publicCohorts: {
    tableId: '[data-cy="public-cohorts-table"]',
  },
  myNetwork: {
    tableId: '[id="primary_condition_tab"]',
    tableHeadRow: 'tr:eq(1)',
    tableGroupHeadRow: 'tr:eq(0)',
    sequencingType: (type: string) => `[data-cy="my-network-sequencing-type-${type}"]`,
  },
};

const myNetworkTexts = {
  groupHeaders: ['All Patients', 'Affected Patients', 'Non-Affected Patients'],
  disabledSequencingTypeTooltip: {
    wgs: 'No whole genome sequencing for this variant in the network.',
    wxs: 'No whole exome sequencing for this variant in the network.',
  } as Record<string, string>,
};

const tableColumns = {
  publicCohorts: [
    {
      id: 'cohort',
      name: 'Cohort',
      apiField: 'cohort',
      isVisibleByDefault: true,
      position: 0,
    },
    {
      id: 'alt',
      name: '# ALT Alleles',
      apiField: 'ac',
      isVisibleByDefault: true,
      position: 1,
    },
    {
      id: 'alt_ref',
      name: '# Alleles (ALT + REF)',
      apiField: 'an',
      isVisibleByDefault: true,
      position: 2,
    },
    {
      id: 'homo',
      name: '# Homo',
      apiField: 'hom',
      isVisibleByDefault: true,
      position: 3,
    },
    {
      id: 'freq',
      name: 'Frequency',
      apiField: 'af',
      isVisibleByDefault: true,
      position: 4,
    },
  ],
  // Tooltips of the WGS type, the one selected on the test variant.
  myNetwork: [
    {
      id: 'primary_condition',
      name: 'Primary Condition',
      apiField: 'split_value_code',
      isVisibleByDefault: true,
      position: 0,
    },
    {
      id: 'freq_all',
      name: '', // Frequency (headers à 2 niveaux avec labels dupliqués)
      apiField: 'frequencies.pc_all',
      isVisibleByDefault: true,
      position: 1,
    },
    {
      id: 'homo_all',
      name: '', // Homozygotes (headers à 2 niveaux avec labels dupliqués)
      apiField: 'frequencies.hom_all',
      isVisibleByDefault: true,
      position: 2,
    },
    {
      id: 'freq_affected',
      name: '', // Frequency (headers à 2 niveaux avec labels dupliqués)
      apiField: 'frequencies.pc_affected',
      isVisibleByDefault: true,
      position: 3,
    },
    {
      id: 'homo_affected',
      name: '', // Homozygotes (headers à 2 niveaux avec labels dupliqués)
      apiField: 'frequencies.hom_affected',
      isVisibleByDefault: true,
      position: 4,
    },
    {
      id: 'freq_non_affected',
      name: '', // Frequency (headers à 2 niveaux avec labels dupliqués)
      apiField: 'frequencies.pc_non_affected',
      isVisibleByDefault: true,
      position: 5,
    },
    {
      id: 'homo_non_affected',
      name: '', // Homozygotes (headers à 2 niveaux avec labels dupliqués)
      apiField: 'frequencies.hom_non_affected',
      isVisibleByDefault: true,
      position: 6,
    },
  ],
};

/**
 * Generates the set of table action functions (pin, sort, unpin) for a given table.
 * @param tableId The table selector.
 * @param columns The array of column objects.
 * @param headRowSelector Optional selector to scope header lookups to a specific row (e.g. `'tr:eq(1)'`) for tables with multi-level headers.
 */
const generateTableActionsFunctions = (tableId: string, columns: any[], headRowSelector?: string) => ({
  /**
   * Sorts a column.
   * @param columnID The ID of the column to sort.
   */
  sortColumn(columnID: string) {
    cy.then(() =>
      getColumnPosition(CommonSelectors.tableHead(tableId), columns, columnID, headRowSelector).then(position => {
        if (position !== -1) {
          cy.sortTableAndWait(position, tableId, headRowSelector);
        } else {
          cy.handleColumnNotFound(columnID);
        }
      })
    );
  },
});

/**
 * Generates the set of table validation functions (visibility, pin, sort, column content, etc.) for a given table.
 * @param tableId The table selector.
 * @param columns The array of column objects.
 * @param customColumnContent Optional handler to customize how each column's content is validated.
 * @param headRowSelector Optional selector to scope header lookups to a specific row (e.g. `'tr:eq(1)'`) for tables with multi-level headers.
 */
const generateTableValidationsFunctions = (tableId: string, columns: any[], customColumnContent?: (columnID: string, data: any, position: number) => void, headRowSelector?: string) => ({
  /**
   * Validates the value of the first row for a given column.
   * @param value The expected value (string or RegExp).
   * @param columnID The ID of the column to check.
   */
  shouldHaveFirstRowValue(value: string | RegExp, columnID: string) {
    cy.then(() =>
      getColumnPosition(CommonSelectors.tableHead(tableId), columns, columnID, headRowSelector).then(position => {
        cy.validateTableFirstRowContent(value, position);
      })
    );
  },
  /**
   * Validates the content of a specific column in the table for a given data.
   * @param columnID The ID of the column to validate.
   * @param data The data object containing the expected values.
   */
  shouldShowColumnContent(columnID: string, data: any) {
    getColumnPosition(CommonSelectors.tableHead(tableId), columns, columnID, headRowSelector).then(position => {
      if (position !== -1) {
        if (customColumnContent) {
          customColumnContent(columnID, data, position);
        } else {
          cy.validateTableFirstRowContent(data[columnID], position, tableId);
        }
      } else {
        cy.handleColumnNotFound(columnID);
      }
    });
  },
  /**
   * Validates the sorting functionality of a column.
   * @param columnID The ID of the column to sort.
   * @param hasUniqueValues The data of the column to sort has unique values.
   * @param isReverseSorting The first sort of the column is Ascending (compare to Descending by default).
   */
  shouldSortColumn(columnID: string, hasUniqueValues: boolean, isReverseSorting: boolean, sortAction: () => void) {
    cy.then(() =>
      getColumnPosition(CommonSelectors.tableHead(tableId), columns, columnID, headRowSelector).then(position => {
        if (position !== -1) {
          sortAction();
          cy.get(CommonSelectors.tableRow(tableId))
            .eq(0)
            .find(CommonSelectors.tableCellData)
            .eq(position)
            .invoke('text')
            .then(biggestValue => {
              const biggest = biggestValue.trim() === '-' ? 'zzz' : biggestValue.trim();

              sortAction();
              cy.get(CommonSelectors.tableRow(tableId))
                .eq(0)
                .find(CommonSelectors.tableCellData)
                .eq(position)
                .invoke('text')
                .then(smallestValue => {
                  const smallest = smallestValue.trim();
                  if (hasUniqueValues) {
                    if (biggest.localeCompare(smallest) !== 0) {
                      throw new Error(`Error: "${biggest}" should be equal to "${smallest}" (unique values expected)`);
                    }
                  } else if (!isReverseSorting && biggest.localeCompare(smallest) <= 0) {
                    throw new Error(`Error: "${biggest}" should be > "${smallest}"`);
                  } else if (isReverseSorting && biggest.localeCompare(smallest) >= 0) {
                    throw new Error(`Error: "${biggest}" should be < "${smallest}"`);
                  }
                });
            });
        }
      })
    );
  },
});

const publicCohortsColumnContentHandler = (columnID: string, datapublicCohorts: any, position: number) => {
  const tableId = selectors.publicCohorts.tableId;
  switch (columnID) {
    default:
      cy.validateTableFirstRowContent(datapublicCohorts[columnID], position, tableId);
      break;
  }
};

const myNetworkColumnContentHandler = (columnID: string, dataMyNetwork: any, position: number) => {
  const tableId = selectors.myNetwork.tableId;
  switch (columnID) {
    case 'primary_condition':
      cy.validateTableFirstRowContent(dataMyNetwork.primary_condition_name, position);
      break;
    default:
      cy.validateTableFirstRowContent(dataMyNetwork[columnID], position, tableId);
      break;
  }
};

export const VariantEntity_Frequency = {
  validations: {
    /**
     * Checks that the tab is active.
     */
    shouldHaveActiveTab() {
      cy.get(selectors.tab).shouldBeActiveTab();
    },
    /**
     * Validates the title of the page.
     * @param dataVariant The variant object.
     */
    shouldHaveTitle(dataVariant: any) {
      cy.get(CommonSelectors.title).contains(dataVariant.variant).should('exist');
    },
  },

  publicCohorts: {
    actions: generateTableActionsFunctions(selectors.publicCohorts.tableId, tableColumns.publicCohorts),
    validations: (() => {
      const actions = generateTableActionsFunctions(selectors.publicCohorts.tableId, tableColumns.publicCohorts);
      const baseValidations = generateTableValidationsFunctions(selectors.publicCohorts.tableId, tableColumns.publicCohorts, publicCohortsColumnContentHandler);
      return {
        ...baseValidations,
        shouldShowColumnContent(columnID: string, data: any) {
          baseValidations.shouldShowColumnContent(columnID, data);
        },
        shouldSortColumn(columnID: string, hasUniqueValues: boolean, isReverseSorting: boolean) {
          baseValidations.shouldSortColumn(columnID, hasUniqueValues, isReverseSorting, () => actions.sortColumn(columnID));
        },
      };
    })(),
  },

  myNetwork: {
    actions: generateTableActionsFunctions(selectors.myNetwork.tableId, tableColumns.myNetwork, selectors.myNetwork.tableHeadRow),
    validations: (() => {
      const actions = generateTableActionsFunctions(selectors.myNetwork.tableId, tableColumns.myNetwork, selectors.myNetwork.tableHeadRow);
      const baseValidations = generateTableValidationsFunctions(selectors.myNetwork.tableId, tableColumns.myNetwork, myNetworkColumnContentHandler, selectors.myNetwork.tableHeadRow);
      return {
        ...baseValidations,
        shouldShowColumnContent(columnID: string, data: any) {
          baseValidations.shouldShowColumnContent(columnID, data);
        },
        shouldSortColumn(columnID: string, hasUniqueValues: boolean, isReverseSorting: boolean) {
          baseValidations.shouldSortColumn(columnID, hasUniqueValues, isReverseSorting, () => actions.sortColumn(columnID));
        },
        /**
         * Validates that a sequencing type is the selected one in the toggle.
         * @param type The sequencing type (wgs or wxs).
         */
        shouldHaveSelectedSequencingType(type: string) {
          cy.get(selectors.myNetwork.sequencingType(type)).should('have.attr', 'data-state', 'active');
        },
        /**
         * Validates that a sequencing type is disabled in the toggle, with its dedicated tooltip.
         * @param type The sequencing type (wgs or wxs).
         */
        shouldHaveDisabledSequencingType(type: string) {
          cy.get(selectors.myNetwork.sequencingType(type)).should('be.disabled');
          cy.get(selectors.myNetwork.sequencingType(type)).parent().realHover();
          cy.get(CommonSelectors.tooltipPopper).contains(myNetworkTexts.disabledSequencingTypeTooltip[type]).should('exist');
          cy.get(CommonSelectors.logo).click(); // Close the popper
          cy.get(CommonSelectors.tooltipPopper).should('not.exist');
        },
        /**
         * Validates that the group headers name the selected sequencing type.
         * @param type The sequencing type (wgs or wxs).
         */
        shouldShowGroupHeaders(type: string) {
          myNetworkTexts.groupHeaders.forEach(header => {
            cy.get(`${CommonSelectors.tableHead(selectors.myNetwork.tableId)} ${selectors.myNetwork.tableGroupHeadRow}`)
              .contains(`${header} (${type.toUpperCase()})`)
              .should('exist');
          });
        },
      };
    })(),
  },
};
