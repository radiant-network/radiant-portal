/// <reference types="cypress"/>
import { CommonSelectors } from '../shared/Selectors';
import { getUrlLink, hasVisibleText } from '../shared/Utils';
import { getColumnName, getColumnPosition } from '../shared/Utils';

const selectors = {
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
    id: 'case',
    name: 'Case',
    apiField: 'case_id',
    isVisibleByDefault: true,
    position: 4,
  },
  {
    id: 'diag_lab',
    name: 'Diag. Lab',
    apiField: 'diagnosis_lab_code',
    isVisibleByDefault: true,
    position: 5,
  },
  {
    id: 'relationship',
    name: 'Relationship',
    apiField: 'relationship_to_proband_code',
    isVisibleByDefault: true,
    position: 6,
  },
  {
    id: 'patient',
    name: 'Patient',
    apiField: 'patient_id',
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
    id: 'task',
    name: 'Task',
    apiField: 'task_id',
    isVisibleByDefault: true,
    position: 9,
  },
  {
    id: 'task_type',
    name: 'Task Type',
    apiField: 'task_type_name',
    isVisibleByDefault: true,
    position: 10,
  },
  {
    id: 'created_on',
    name: 'Created On',
    apiField: 'created_on',
    isVisibleByDefault: true,
    position: 11,
  },
  {
    id: 'sequencing',
    name: 'Sequencing',
    apiField: 'seq_id',
    isVisibleByDefault: false,
    position: 12,
  },
  {
    id: 'hash',
    name: 'Hash',
    apiField: 'hash',
    isVisibleByDefault: false,
    position: 13,
  },
  {
    id: 'run',
    name: 'Run',
    apiField: 'run_alias',
    isVisibleByDefault: false,
    position: 14,
  },
];

export const FilesTable = {
  actions: {
    /**
     * Click the specific button to change table paging
     * @param buttonName The button name to click (first | last | previous | next | select)
     */
    clickPaginationButton(buttonName: string) {
      cy.waitWhileLoad(60 * 1000);
      cy.get(CommonSelectors.paginationButton(buttonName)).should('be.enabled').clickAndWait({ force: true });
    },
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
     * Validates the sent requests to api on page change functionality.
     */
    shouldRequestOnPageChange() {
      cy.intercept('POST', '**/search', req => {
        expect(req.body.limit).to.deep.equal(30);
        expect(req.body.page_index).to.deep.equal(0);
        req.continue();
      }).as('searchRequest1');
      cy.visitFilesPage();
      cy.wait('@searchRequest1');
      cy.waitWhileLoad(60 * 1000);

      cy.intercept('POST', '**/search', req => {
        expect(req.body.limit).to.deep.equal(30);
        expect(req.body.page_index).to.deep.equal(1);
        req.continue();
      }).as('searchRequest2');
      FilesTable.actions.clickPaginationButton('next');
      cy.wait('@searchRequest2');
      cy.waitWhileLoad(60 * 1000);

      cy.intercept('POST', '**/search', req => {
        expect(req.body.limit).to.deep.equal(30);
        expect(req.body.page_index).to.deep.equal(0);
        req.continue();
      }).as('searchRequest3');
      FilesTable.actions.clickPaginationButton('previous');
      cy.wait('@searchRequest3');
      cy.waitWhileLoad(60 * 1000);

      cy.intercept('POST', '**/search', req => {
        expect(req.body.limit).to.deep.equal(30);
        expect(req.body.page_index).to.deep.equal(1);
        req.continue();
      }).as('searchRequest4');
      FilesTable.actions.clickPaginationButton('next');
      cy.wait('@searchRequest4');
      cy.waitWhileLoad(60 * 1000);

      cy.intercept('POST', '**/search', req => {
        expect(req.body.limit).to.deep.equal(30);
        expect(req.body.page_index).to.deep.equal(0);
        req.continue();
      }).as('searchRequest5');
      FilesTable.actions.clickPaginationButton('first');
      cy.wait('@searchRequest5');
    },
    /**
     * Validates the sent request to api on sorting functionality of a column.
     * @param columnID The ID of the column to sort.
     */
    shouldRequestOnSort(columnID: string) {
      FilesTable.actions.showAllColumns();
      cy.intercept('POST', '**/documents/search', req => {
        expect(req.body.sort).to.have.length(1);
        expect(req.body.sort).to.deep.include({ field: tableColumns.find(col => col.id === columnID)?.apiField, order: 'asc' });
      }).as('sortRequest');
      FilesTable.actions.sortColumn(columnID, false /*needIntercept*/);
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
     * Validates the sorting functionality of a column with mocked data.
     * @param columnID The ID of the column to sort.
     */
    shouldSortColumn(columnID: string) {
      FilesTable.actions.showAllColumns();
      const apiField = tableColumns.find(col => col.id === columnID)?.apiField!;

      cy.fixture('RequestBody/SortFile.json').then(mockRequestBody => {
        cy.intercept('POST', '**/documents/search', req => {
          const mockBody = { ...mockRequestBody };
          mockBody.sort.field = apiField;
          mockBody.sort.order = 'asc';
          req.alias = 'sortRequestAsc';
          req.body = mockBody;
        });
        FilesTable.actions.sortColumn(columnID, false /*needIntercept*/);
        cy.wait('@sortRequestAsc').then(interceptionAsc => {
          const smallest = interceptionAsc.response?.body.list[0][apiField];

          cy.fixture('RequestBody/SortFile.json').then(mockRequestBody => {
            cy.intercept('POST', '**/documents/search', req => {
              const mockBody = { ...mockRequestBody };
              mockBody.sort.field = apiField;
              mockBody.sort.order = 'desc';
              req.alias = 'sortRequestDesc';
              req.body = mockBody;
            });
            FilesTable.actions.sortColumn(columnID, false /*needIntercept*/);
            cy.wait('@sortRequestDesc').then(interceptionDesc => {
              const biggest = interceptionDesc.response?.body.list[0][apiField];
              if (typeof smallest === 'number' ? Number(biggest) - Number(smallest) : String(biggest).localeCompare(String(smallest)) < 0) {
                throw new Error(`Error: "${biggest}" should be >= "${smallest}"`);
              }
            });
          });
        });
      });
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
