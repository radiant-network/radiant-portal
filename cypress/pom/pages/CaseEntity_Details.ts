/// <reference types="cypress"/>
import { CommonSelectors } from 'pom/shared/Selectors';
import { getColumnPosition } from 'pom/shared/Utils';

const selectors = {
  tab: '[data-cy="details-tab"]',

  sequencingCard: {
    tableCell: (dataSeq: any) => `${CommonSelectors.tableRow(selectors.sequencingCard.tableId)}:contains("${dataSeq.relationship.slice(1)}") ${CommonSelectors.tableCellData}`,
    tableId: '[id="sequencing-experiments"]',
  },
};

const tableColumns = {
  sequencingCard: [
    {
      id: 'seq_id',
      name: 'Seq. ID',
      apiField: 'seq_id',
      isVisibleByDefault: true,
      position: 0,
    },
    {
      id: 'sample_id',
      name: 'Sample ID',
      apiField: 'sample_id',
      isVisibleByDefault: true,
      position: 1,
    },
    {
      id: 'relationship',
      name: 'Patient',
      apiField: 'relationship_to_proband',
      isVisibleByDefault: true,
      position: 2,
    },
    {
      id: 'sample_type',
      name: 'Sample Type',
      apiField: 'sample_type',
      isVisibleByDefault: true,
      position: 3,
    },
    {
      id: 'histology',
      name: 'Histology',
      apiField: 'histology',
      isVisibleByDefault: true,
      position: 4,
    },
    {
      id: 'exp_strat',
      name: 'Exp. Strat.',
      apiField: 'exp_strat',
      isVisibleByDefault: true,
      position: 5,
    },
    {
      id: 'seq_status',
      name: 'Seq. Status',
      apiField: 'seq_status',
      isVisibleByDefault: true,
      position: 6,
    },
    {
      id: 'last_update',
      name: 'Last Update',
      apiField: 'last_update',
      isVisibleByDefault: true,
      position: 7,
    },
    {
      id: 'actions',
      name: '',
      apiField: 'actions',
      isVisibleByDefault: true,
      position: 8,
    },
  ],
};

const generateTableActionsFunctions = (tableId: string, columns: any[]) => ({
  /**
   * Select an object view with the table action button.
   * @param data The data object.
   * @param tableCellSelector Function that returns the table cell selector.
   */
  clickDetailsButton(data: any, tableCellSelector: (data: any) => string) {
    cy.then(() =>
      getColumnPosition(CommonSelectors.tableHead(tableId), columns, 'actions').then(position => {
        if (position !== -1) {
          cy.get(tableCellSelector(data)).eq(position).find(CommonSelectors.detailsButton).clickAndWait({ force: true });
        } else {
          cy.handleColumnNotFound('actions');
        }
      })
    );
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

const generateTableValidationsFunctions = (tableId: string, columns: any[]) => ({
  /**
   * Checks that the table shows at least one row.
   */
  shouldShowRows() {
    cy.get(CommonSelectors.tableRow(tableId)).should('have.length.gte', 1);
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
});

export const CaseEntity_Details = {
  validations: {
    /**
     * Checks that the tab is active.
     * @param dataSeq The seq object.
     */
    shouldHaveActiveTab() {
      cy.get(selectors.tab).shouldBeActiveTab();
    },
    /**
     * Validates the title of the page.
     * @param dataCase The case object.
     */
    shouldHaveTitle(dataCase: any) {
      cy.get(CommonSelectors.title).contains(`Case ${dataCase.case}`).should('exist');
    },
  },

  sequencingCard: {
    actions: (() => {
      const baseActions = generateTableActionsFunctions(selectors.sequencingCard.tableId, tableColumns.sequencingCard);
      return {
        ...baseActions,
        clickDetailsButton(data: any) {
          baseActions.clickDetailsButton(data, data => selectors.sequencingCard.tableCell(data));
        },
      };
    })(),
    validations: generateTableValidationsFunctions(selectors.sequencingCard.tableId, tableColumns.sequencingCard),
  },
};
