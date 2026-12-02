/// <reference types="cypress"/>
import { CommonSelectors } from 'pom/shared/Selectors';
import { getClass, getColumnPosition, getStatusColor, oneMinute, stringToRegExp } from 'pom/shared/Utils';

const selectors = {
  tab: '[data-cy="cases-tab"]',

  interpreted: {
    tableId: '[id="interpreted-cases"]',
  },
  uninterpreted: {
    tab: '[data-cy="uninterpreted-tab"]',
    tableId: '[id="uninterpreted-cases"]',
  },
};

const tableColumns = {
  interpreted: [
    {
      id: 'case',
      name: 'Case',
      apiField: 'case_id',
      isVisibleByDefault: true,
      position: 0,
    },
    {
      id: 'date',
      name: 'Date',
      apiField: 'interpretation_updated_on',
      isVisibleByDefault: true,
      position: 1,
    },
    {
      id: 'condition_mondo',
      name: 'Condition (Mondo)',
      apiField: 'condition_name',
      isVisibleByDefault: true,
      position: 2,
    },
    {
      id: 'classification',
      name: 'Classification',
      apiField: 'classification',
      isVisibleByDefault: true,
      position: 3,
    },
    {
      id: 'zygosity',
      name: 'Zygosity',
      apiField: 'zygosity',
      isVisibleByDefault: true,
      position: 4,
    },
    {
      id: 'inheritance',
      name: 'Inheritance',
      apiField: 'inheritance_code',
      isVisibleByDefault: true,
      position: 5,
    },
    {
      id: 'diag_lab',
      name: 'Diagnostic Lab',
      apiField: 'diagnosis_lab_code',
      isVisibleByDefault: true,
      position: 6,
    },
    {
      id: 'analysis',
      name: 'Analysis',
      apiField: 'analysis_catalog_code',
      isVisibleByDefault: true,
      position: 7,
    },
    {
      id: 'status',
      name: 'Status',
      apiField: 'status_code',
      isVisibleByDefault: true,
      position: 8,
    },
  ],
  uninterpreted: [
    {
      id: 'case',
      name: 'Case',
      apiField: 'case_id',
      isVisibleByDefault: true,
      position: 0,
    },
    {
      id: 'relationship',
      name: 'Relationship',
      apiField: 'relationship_to_proband',
      isVisibleByDefault: true,
      position: 1,
    },
    {
      id: 'aff_status',
      name: 'Aff. Status',
      apiField: 'affected_status',
      isVisibleByDefault: true,
      position: 2,
    },
    {
      id: 'hpo',
      name: 'Phenotype (HPO)',
      apiField: 'observed_phenotypes',
      isVisibleByDefault: true,
      position: 3,
    },
    {
      id: 'filter',
      name: 'Filter',
      apiField: 'filter_is_pass',
      isVisibleByDefault: true,
      position: 4,
    },
    {
      id: 'zygosity',
      name: 'Zygosity',
      apiField: 'zygosity',
      isVisibleByDefault: true,
      position: 5,
    },
    {
      id: 'transmission',
      name: 'Transmission',
      apiField: 'transmission_mode',
      isVisibleByDefault: true,
      position: 6,
    },
    {
      id: 'diag_lab',
      name: 'Diag. Lab',
      apiField: 'diagnosis_lab_code',
      isVisibleByDefault: true,
      position: 7,
    },
    {
      id: 'sample',
      name: 'Sample',
      apiField: 'submitter_sample_id',
      isVisibleByDefault: true,
      position: 8,
    },
    {
      id: 'date',
      name: 'Date',
      apiField: 'updated_on',
      isVisibleByDefault: true,
      position: 9,
    },
    {
      id: 'prim_cond',
      name: 'Primary Condition',
      apiField: 'primary_condition_id',
      isVisibleByDefault: false,
      position: 10,
    },
    {
      id: 'analysis',
      name: 'Analysis',
      apiField: 'analysis_catalog_code',
      isVisibleByDefault: false,
      position: 11,
    },
    {
      id: 'qd',
      name: 'QD',
      apiField: 'info_qd',
      isVisibleByDefault: false,
      position: 12,
    },
    {
      id: 'gq',
      name: 'GQ',
      apiField: 'genotype_quality',
      isVisibleByDefault: false,
      position: 13,
    },
    {
      id: 'ad_alt',
      name: 'ALT',
      apiField: 'ad_alt',
      isVisibleByDefault: false,
      position: 14,
    },
    {
      id: 'ad_total',
      name: 'ALT + REF',
      apiField: 'ad_total',
      isVisibleByDefault: false,
      position: 15,
    },
    {
      id: 'ad_ratio',
      name: 'ALT / (ALT + REF)',
      apiField: 'ad_ratio',
      isVisibleByDefault: false,
      position: 16,
    },
    {
      id: 'patient',
      name: 'Patient',
      apiField: 'patient_id',
      isVisibleByDefault: false,
      position: 17,
    },
    {
      id: 'sex',
      name: 'Sex',
      apiField: 'sex_code',
      isVisibleByDefault: false,
      position: 18,
    },
    {
      id: 'actions',
      name: '',
      apiField: 'actions',
      isVisibleByDefault: true,
      position: 19,
    },
  ],
};

const generateTableActionsFunctions = (tableId: string, columns: any[]) => ({
  /**
   * Clicks the link in a specific table cell for a given column.
   * @param columnID The ID of the column.
   */
  clickTableCellLink(columnID: string) {
    getColumnPosition(CommonSelectors.tableHead(tableId), columns, columnID).then(position => {
      if (position !== -1) {
        switch (columnID) {
          case 'case':
            cy.get(CommonSelectors.tableRow(tableId)).eq(0).find(CommonSelectors.tableCellData).eq(position).find(CommonSelectors.linkButton).clickAndWait({ force: true });
            break;
          default:
            cy.get(CommonSelectors.tableRow(tableId)).eq(0).find(CommonSelectors.tableCellData).eq(position).find(CommonSelectors.link).clickAndWait({ force: true });
            break;
        }
      } else {
        cy.handleColumnNotFound(columnID);
      }
    });
  },
  /**
   * Pins a column in the table by its ID.
   * @param columnID The ID of the column to pin.
   */
  pinColumn(columnID: string) {
    cy.then(() =>
      getColumnPosition(CommonSelectors.tableHead(tableId), columns, columnID).then(position => {
        cy.pinColumn(position, tableId);
      })
    );
  },
  /**
   * Shows all columns in the table.
   */
  showAllColumns() {
    columns.forEach(column => {
      if (!column.isVisibleByDefault) {
        cy.showColumn(stringToRegExp(column.name, true /*exact*/));
      }
    });
  },
  /**
   * Sorts a column, optionally using an intercept.
   * @param columnID The ID of the column to sort.
   */
  sortColumn(columnID: string) {
    cy.then(() =>
      getColumnPosition(CommonSelectors.tableHead(tableId), columns, columnID).then(position => {
        if (position !== -1) {
          cy.sortTableAndWait(position, tableId);
        } else {
          cy.handleColumnNotFound(columnID);
        }
      })
    );
  },
  /**
   * Unpins a column in the table by its ID.
   * @param columnID The ID of the column to unpin.
   */
  unpinColumn(columnID: string) {
    cy.then(() =>
      getColumnPosition(CommonSelectors.tableHead(tableId), columns, columnID).then(position => {
        cy.unpinColumn(position, tableId);
      })
    );
  },
});

const generateTableValidationsFunctions = (tableId: string, columns: any[], customColumnContent?: (columnID: string, data: any, position: number) => void) => ({
  /**
   * Checks that the drawer is displayed.
   * @param dataVariant The variant object.
   */
  shouldDrawerOpen(dataVariant: any) {
    cy.get(CommonSelectors.animateIn).contains(dataVariant.variant).should('exist');
  },
  /**
   * Validates the value of the first row for a given column.
   * @param value The expected value (string or RegExp).
   * @param columnID The ID of the column to check.
   */
  shouldHaveFirstRowValue(value: string | RegExp, columnID: string) {
    cy.then(() =>
      getColumnPosition(CommonSelectors.tableHead(tableId), columns, columnID).then(position => {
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
    getColumnPosition(CommonSelectors.tableHead(tableId), columns, columnID).then(position => {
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
   * Validates that a specific column is pinned.
   * @param columnID The ID of the column to check.
   */
  shouldPinnedColumn(columnID: string) {
    cy.then(() =>
      getColumnPosition(CommonSelectors.tableHead(tableId), columns, columnID).then(position => {
        cy.get(CommonSelectors.tableHeadCell(tableId)).eq(position).shouldBePinned('left');
      })
    );
  },
  /**
   * Validates that a specific column is unpinned.
   * @param columnID The ID of the column to check.
   */
  shouldUnpinnedColumn(columnID: string) {
    cy.then(() =>
      getColumnPosition(CommonSelectors.tableHead(tableId), columns, columnID).then(position => {
        cy.get(CommonSelectors.tableHeadCell(tableId)).eq(position).shouldBePinned(null);
      })
    );
  },
  /**
   * Validates the sorting functionality of a column.
   * @param columnID The ID of the column to sort.
   * @param hasUniqueValues The data of the column to sort has unique values.
   */
  shouldSortColumn(columnID: string, hasUniqueValues: boolean, sortAction: () => void) {
    cy.then(() =>
      getColumnPosition(CommonSelectors.tableHead(tableId), columns, columnID).then(position => {
        if (position !== -1) {
          sortAction();
          cy.get(CommonSelectors.tableRow(tableId))
            .eq(0)
            .find(CommonSelectors.tableCellData)
            .eq(position)
            .invoke('text')
            .then(smallestValue => {
              const smallest = smallestValue.trim();

              sortAction();
              cy.get(CommonSelectors.tableRow(tableId))
                .eq(0)
                .find(CommonSelectors.tableCellData)
                .eq(position)
                .invoke('text')
                .then(biggestValue => {
                  const biggest = biggestValue.trim();
                  if (hasUniqueValues) {
                    if (biggest.localeCompare(smallest) !== 0) {
                      throw new Error(`Error: "${biggest}" should be equal to "${smallest}" (unique values expected)`);
                    }
                  } else {
                    if (biggest.localeCompare(smallest) <= 0) {
                      throw new Error(`Error: "${biggest}" should be > "${smallest}"`);
                    }
                  }
                });
            });
        }
      })
    );
  },
});

const interpretedColumnContentHandler = (columnID: string, dataInterpreted: any, position: number) => {
  const tableId = selectors.interpreted.tableId;
  switch (columnID) {
    case 'expand':
      cy.validateTableFirstRowClass(CommonSelectors.expandIcon, position, tableId);
      break;
    case 'case':
      cy.validateTableFirstRowContent(dataInterpreted[columnID], position, tableId);
      cy.validateTableFirstRowContent(dataInterpreted.relationship, position, tableId);
      cy.validateTableFirstRowClass(CommonSelectors.tagBlank, position, tableId);
      break;
    case 'condition_mondo':
      cy.validateTableFirstRowContent(dataInterpreted.primary_condition_name, position, tableId);
      cy.validateTableFirstRowContent(dataInterpreted.primary_condition_id, position, tableId);
      break;
    case 'classification':
      cy.validateTableFirstRowContent(getClass(dataInterpreted[columnID]).abbrev, position, tableId);
      cy.validateTableFirstRowClass(CommonSelectors.tag('orange'), position, tableId);
      break;
    case 'zygosity':
      cy.validateTableFirstRowContent(dataInterpreted[columnID], position, tableId);
      cy.validateTableFirstRowClass(CommonSelectors.tagBlank, position, tableId);
      break;
    case 'status':
      cy.validateTableFirstRowContent(dataInterpreted[columnID], position);
      cy.validateTableFirstRowClass(CommonSelectors.tag(getStatusColor(dataInterpreted[columnID])), position, tableId);
      break;
    default:
      cy.validateTableFirstRowContent(dataInterpreted[columnID], position, tableId);
      break;
  }
};

const uninterpretedColumnContentHandler = (columnID: string, dataUninterpreted: any, position: number) => {
  const tableId = selectors.uninterpreted.tableId;
  switch (columnID) {
    case 'case':
      cy.validateTableFirstRowContent(dataUninterpreted[columnID], position, tableId);
      cy.validateTableFirstRowContent(dataUninterpreted.sequencing, position, tableId);
      break;
    case 'aff_status':
      cy.validateTableFirstRowContent(dataUninterpreted[columnID], position, tableId);
      cy.validateTableFirstRowClass(CommonSelectors.tag('red'), position, tableId);
      break;
    case 'zygosity':
      cy.validateTableFirstRowContent(dataUninterpreted[columnID], position, tableId);
      cy.validateTableFirstRowClass(CommonSelectors.tagBlank, position, tableId);
      break;
    case 'status':
      cy.validateTableFirstRowContent(dataUninterpreted[columnID], position, tableId);
      cy.validateTableFirstRowClass(CommonSelectors.tag(getStatusColor(dataUninterpreted[columnID])), position, tableId);
      break;
    default:
      cy.validateTableFirstRowContent(dataUninterpreted[columnID], position, tableId);
      break;
  }
};

export const VariantEntity_Patients = {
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

  interpreted: {
    actions: generateTableActionsFunctions(selectors.interpreted.tableId, tableColumns.interpreted),
    validations: (() => {
      const actions = generateTableActionsFunctions(selectors.interpreted.tableId, tableColumns.interpreted);
      const baseValidations = generateTableValidationsFunctions(selectors.interpreted.tableId, tableColumns.interpreted, interpretedColumnContentHandler);
      return {
        ...baseValidations,
        shouldSortColumn(columnID: string, hasUniqueValues: boolean) {
          baseValidations.shouldSortColumn(columnID, hasUniqueValues, () => actions.sortColumn(columnID));
        },
      };
    })(),
  },
  uninterpreted: {
    actions: (() => {
      const baseActions = generateTableActionsFunctions(selectors.uninterpreted.tableId, tableColumns.uninterpreted);
      return {
        ...baseActions,
        /**
         * Select an object view with the table action button of the first row.
         * @param object The object to view (case | variants).
         */
        selectAction(object: string) {
          cy.get(CommonSelectors.tableRow(selectors.uninterpreted.tableId)).eq(0).find(CommonSelectors.tableCellData).last().find('button').clickAndWait({ force: true });
          cy.get(`${CommonSelectors.menuPopper} ${CommonSelectors.menuItem(object)}`).clickAndWait({ force: true });
        },
        /**
         * Select the tab to show the table.
         */
        selectTab() {
          cy.intercept('POST', '**/users/preferences/*').as('postUsersPreferences');
          cy.get(selectors.uninterpreted.tab).click({ force: true });
          cy.wait('@postUsersPreferences', { timeout: oneMinute });
        },
      };
    })(),
    validations: (() => {
      const actions = generateTableActionsFunctions(selectors.uninterpreted.tableId, tableColumns.uninterpreted);
      const baseValidations = generateTableValidationsFunctions(selectors.uninterpreted.tableId, tableColumns.uninterpreted, uninterpretedColumnContentHandler);
      return {
        ...baseValidations,
        shouldSortColumn(columnID: string, hasUniqueValues: boolean) {
          baseValidations.shouldSortColumn(columnID, hasUniqueValues, () => actions.sortColumn(columnID));
        },
      };
    })(),
  },
};
