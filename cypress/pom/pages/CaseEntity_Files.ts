/// <reference types="cypress"/>
import { CommonSelectors } from 'pom/shared/Selectors';
import { CommonTexts } from 'pom/shared/Texts';
import { getUrlLink, sizeToBytes, hasVisibleText } from 'pom/shared/Utils';
import { getColumnName, getColumnPosition } from 'pom/shared/Utils';

const selectors = {
  tab: '[data-cy="files-tab"]',
  tableCell: (dataFile: any) => `${CommonSelectors.tableRow()}:contains("${dataFile.name}") ${CommonSelectors.tableCellData}`,
};

const tableColumns = [
  {
    id: 'name',
    name: 'File Name',
    apiField: 'name',
    isVisibleByDefault: true,
    position: 0,
  },
  {
    id: 'format',
    name: 'Format',
    apiField: 'format_code',
    isVisibleByDefault: true,
    position: 1,
  },
  {
    id: 'type',
    name: 'File Type',
    apiField: 'data_type_code',
    isVisibleByDefault: true,
    position: 2,
  },
  {
    id: 'size',
    name: 'Size',
    apiField: 'size',
    isVisibleByDefault: true,
    position: 3,
  },
  {
    id: 'patient',
    name: 'Patient',
    apiField: 'patient_id',
    isVisibleByDefault: true,
    position: 4,
  },
  {
    id: 'relationship',
    name: 'Relationship',
    apiField: 'relationship_to_proband_code',
    isVisibleByDefault: true,
    position: 5,
  },
  {
    id: 'sample',
    name: 'Sample',
    apiField: 'submitter_sample_id',
    isVisibleByDefault: true,
    position: 6,
  },
  {
    id: 'task',
    name: 'Task',
    apiField: 'task_id',
    isVisibleByDefault: true,
    position: 7,
  },
  {
    id: 'task_type',
    name: 'Task Type',
    apiField: 'task_type_name',
    isVisibleByDefault: true,
    position: 8,
  },
  {
    id: 'created_on',
    name: 'Created On',
    apiField: 'created_on',
    isVisibleByDefault: true,
    position: 9,
  },
  {
    id: 'sequencing',
    name: 'Sequencing',
    apiField: 'seq_id',
    isVisibleByDefault: false,
    position: 10,
  },
  {
    id: 'hash',
    name: 'Hash',
    apiField: 'hash',
    isVisibleByDefault: false,
    position: 11,
  },
  {
    id: 'run',
    name: 'Run',
    apiField: 'run_alias',
    isVisibleByDefault: false,
    position: 12,
  },
];

export const CaseEntity_Files = {
  actions: {
    /**
     * Clicks the link in a specific table cell for a given file and column.
     * @param dataFile The file object.
     * @param columnID The ID of the column.
     */
    clickTableCellLink(dataFile: any, columnID: string) {
      cy.then(() =>
        getColumnPosition(CommonSelectors.tableHead(), tableColumns, columnID).then(position => {
          if (position !== -1) {
            switch (columnID) {
              default:
                cy.get(selectors.tableCell(dataFile)).eq(position).find(CommonSelectors.link).clickAndWait({ force: true });
                break;
            }
          } else {
            cy.handleColumnNotFound(columnID);
          }
        })
      );
    },
    /**
     * Filters the table. This function is added temporary to solve a sorting issue. It will be better integrated later.
     * @param dataValue The data value to filter.
     */
    filterFormat(dataValue: string) {
      cy.get(`button:has(${CommonSelectors.circlePlusIcon}):contains("${CommonTexts.en.format}")`).clickAndWait({ force: true });
      cy.get(`[data-value="${dataValue}"] button[role="checkbox"]`).click({ force: true });
    },
    /**
     * Hides a specific column in the table.
     * @param columnID The ID of the column to hide.
     */
    hideColumn(columnID: string) {
      cy.hideColumn(getColumnName(tableColumns, columnID));
    },
    /**
     * Pins a specific column in the table.
     * @param columnID The ID of the column to pin.
     */
    pinColumn(columnID: string) {
      cy.then(() =>
        getColumnPosition(CommonSelectors.tableHead(), tableColumns, columnID).then(position => {
          if (position !== -1) {
            cy.pinColumn(position);
          } else {
            cy.handleColumnNotFound(columnID);
          }
        })
      );
    },
    /**
     * Select an object view with the table action button.
     * @param dataFile The file object.
     * @param object The object to view (file | variants).
     */
    selectAction(dataFile: any, object: string) {
      cy.get(selectors.tableCell(dataFile)).last().find('button').clickAndWait({ force: true });
      cy.get(`${CommonSelectors.menuPopper} ${CommonSelectors.menuItem(object)}`).clickAndWait({ force: true });
    },
    /**
     * Shows all columns in the table.
     */
    showAllColumns() {
      tableColumns.forEach(column => {
        if (!column.isVisibleByDefault) {
          cy.showColumn(column.name);
        }
      });
    },
    /**
     * Shows a specific column in the table.
     * @param columnID The ID of the column to show.
     */
    showColumn(columnID: string) {
      cy.showColumn(getColumnName(tableColumns, columnID));
    },
    /**
     * Sorts a column, optionally using an intercept.
     * @param columnID The ID of the column to sort.
     * @param needIntercept Whether to use an intercept (default: true).
     */
    sortColumn(columnID: string, needIntercept: boolean = true) {
      cy.then(() =>
        getColumnPosition(CommonSelectors.tableHead(), tableColumns, columnID).then(position => {
          if (position !== -1) {
            if (needIntercept) {
              cy.sortTableAndIntercept(position, '**/documents/search', 1);
            } else {
              cy.sortTableAndWait(position);
            }
          } else {
            cy.handleColumnNotFound(columnID);
          }
        })
      );
    },
    /**
     * Unpins a specific column in the table.
     * @param columnID The ID of the column to unpin.
     */
    unpinColumn(columnID: string) {
      cy.then(() =>
        getColumnPosition(CommonSelectors.tableHead(), tableColumns, columnID).then(position => {
          cy.unpinColumn(position);
        })
      );
    },
  },

  validations: {
    /**
     * Checks that a specific column is displayed.
     * @param columnID The ID of the column to check.
     */
    shouldDisplayColumn(columnID: string) {
      cy.get(CommonSelectors.tableHead()).should($head => expect(hasVisibleText($head, getColumnName(tableColumns, columnID))).to.be.true);
    },
    /**
     * Checks that the tab is active.
     */
    shouldHaveActiveTab() {
      cy.get(selectors.tab).shouldBeActiveTab();
    },
    /**
     * Validates the value of the first row for a given column.
     * @param value The expected value (string or RegExp).
     * @param columnID The ID of the column to check.
     */
    shouldHaveFirstRowValue(value: string | RegExp, columnID: string) {
      cy.then(() =>
        getColumnPosition(CommonSelectors.tableHead(), tableColumns, columnID).then(position => {
          cy.validateTableFirstRowContent(value, position);
        })
      );
    },
    /**
     * Validates that the first row does not hold a value for a given column.
     * @param value The value that must not be there.
     * @param columnID The ID of the column to check.
     */
    shouldNotHaveFirstRowValue(value: string, columnID: string) {
      cy.then(() =>
        getColumnPosition(CommonSelectors.tableHead(), tableColumns, columnID).then(position => {
          cy.get(CommonSelectors.tableRow()).eq(0).find(CommonSelectors.tableCellData).eq(position).should('not.contain', value);
        })
      );
    },
    /**
     * Validates the link in a specific table cell for a given file and column.
     * @param dataFile The file object.
     * @param columnID The ID of the column.
     */
    shouldHaveTableCellLink(dataFile: any, columnID: string) {
      cy.then(() =>
        getColumnPosition(CommonSelectors.tableHead(), tableColumns, columnID).then(position => {
          if (position !== -1) {
            cy.get(selectors.tableCell(dataFile)).eq(position).find(CommonSelectors.link).should('have.attr', 'href', getUrlLink(columnID, dataFile));
          } else {
            cy.handleColumnNotFound(columnID);
          }
        })
      );
    },
    /**
     * Validates the title of the page.
     * @param dataCase The case object.
     */
    shouldHaveTitle(dataCase: any) {
      cy.get(CommonSelectors.title).contains(`Case ${dataCase.case}`).should('exist');
    },
    /**
     * Checks that a specific column is not displayed.
     * @param columnID The ID of the column to check.
     */
    shouldNotDisplayColumn(columnID: string) {
      cy.get(CommonSelectors.tableHead()).should($head => expect(hasVisibleText($head, getColumnName(tableColumns, columnID))).to.be.false);
    },
    /**
     * Validates that a specific column is pinned to the left side.
     * @param columnID The ID of the column to check.
     */
    shouldPinnedColumn(columnID: string) {
      cy.then(() =>
        getColumnPosition(CommonSelectors.tableHead(), tableColumns, columnID).then(position => {
          if (position !== -1) {
            cy.get(CommonSelectors.tableHeadCell()).eq(position).shouldBePinned('left');
          } else {
            cy.handleColumnNotFound(columnID);
          }
        })
      );
    },
    /**
     * Validates the sent request to api on sorting functionality of a column.
     * @param columnID The ID of the column to sort.
     */
    shouldRequestOnSort(columnID: string) {
      CaseEntity_Files.actions.showAllColumns();
      cy.intercept('POST', '**/documents/search', req => {
        expect(req.body.sort).to.have.length(1);
        expect(req.body.sort).to.deep.include({ field: tableColumns.find(col => col.id === columnID)?.apiField, order: 'asc' });
      }).as('sortRequest');
      CaseEntity_Files.actions.sortColumn(columnID, false /*needIntercept*/);
      cy.wait('@sortRequest');
    },
    /**
     * Validates the content of a specific column in the table for a given file.
     * @param columnID The ID of the column to validate.
     * @param dataFile The file object containing the expected values.
     */
    shouldShowColumnContent(columnID: string, dataFile: any) {
      getColumnPosition(CommonSelectors.tableHead(), tableColumns, columnID).then(position => {
        if (position !== -1) {
          switch (columnID) {
            case 'format':
            case 'type':
            case 'relationship':
              cy.validateTableFirstRowContent(dataFile[columnID], position);
              cy.validateTableFirstRowClass(CommonSelectors.tagBlank, position);
              break;
            default:
              cy.validateTableFirstRowContent(dataFile[columnID], position);
              break;
          }
        } else {
          cy.handleColumnNotFound(columnID);
        }
      });
    },
    /**
     * Validates the sorting functionality of a column with mocked request.
     * @param columnID The ID of the column to sort.
     * @param hasUniqueValues The data of the column to sort has unique values.
     * @param isReverseSorting The first sort of the column is Ascending (compare to Descending by default).
     */
    shouldSortColumn(columnID: string, hasUniqueValues: boolean, isReverseSorting: boolean) {
      CaseEntity_Files.actions.showAllColumns();
      cy.then(() =>
        getColumnPosition(CommonSelectors.tableHead(), tableColumns, columnID).then(position => {
          if (position !== -1) {
            CaseEntity_Files.actions.sortColumn(columnID);
            cy.get(CommonSelectors.tableRow())
              .eq(0)
              .find(CommonSelectors.tableCellData)
              .eq(position)
              .invoke('text')
              .then(biggestValue => {
                const biggest = biggestValue.trim();

                CaseEntity_Files.actions.sortColumn(columnID);
                cy.get(CommonSelectors.tableRow())
                  .eq(0)
                  .find(CommonSelectors.tableCellData)
                  .eq(position)
                  .invoke('text')
                  .then(smallestValue => {
                    const smallest = smallestValue.trim();
                    const comparison = columnID === 'size' ? sizeToBytes(biggest) - sizeToBytes(smallest) : biggest.localeCompare(smallest);
                    if (hasUniqueValues) {
                      if (comparison !== 0) {
                        throw new Error(`Error: "${biggest}" should be equal to "${smallest}" (unique values expected)`);
                      }
                    } else if (!isReverseSorting && comparison <= 0) {
                      throw new Error(`Error: "${biggest}" should be > "${smallest}"`);
                    } else if (isReverseSorting && comparison >= 0) {
                      throw new Error(`Error: "${biggest}" should be < "${smallest}"`);
                    }
                  });
              });
          }
        })
      );
    },
    /**
     * Validates that a specific column is unpinned.
     * @param columnID The ID of the column to check.
     */
    shouldUnpinnedColumn(columnID: string) {
      cy.then(() =>
        getColumnPosition(CommonSelectors.tableHead(), tableColumns, columnID).then(position => {
          cy.get(CommonSelectors.tableHeadCell()).eq(position).shouldBePinned(null);
        })
      );
    },
  },
};
