/// <reference types="cypress"/>
import { CommonSelectors } from 'pom/shared/Selectors';
import { getColumnPosition } from 'pom/shared/Utils';

const selectors = {
  tab: '[data-cy="evidence-tab"]',

  clinvarCard: {
    tableId: '[id="pathogenic-evidence"]',
  },
  condPhenCard: {
    omim: {
      tableId: '[id="ADGRV1-condition-phenotype-table"]',
    },
    orphanet: {
      tab: '[data-cy="orphanet-tab"]',
      tableId: '[id="ADGRV1-condition-phenotype-table"]',
    },
    hpo: {
      tab: '[data-cy="hpo-tab"]',
      tableId: '[id="ADGRV1-condition-phenotype-table"]',
    },
  },
};

const tableColumns = {
  clinvarCard: [
    {
      id: 'evaluated',
      name: 'Evaluated',
      apiField: 'date_last_evaluated',
      isVisibleByDefault: true,
      position: 0,
    },
    {
      id: 'condition',
      name: 'Condition',
      apiField: 'traits',
      isVisibleByDefault: true,
      position: 1,
    },
    {
      id: 'classification',
      name: 'Classification',
      apiField: 'clinical_significance',
      isVisibleByDefault: true,
      position: 2,
    },
    {
      id: 'submission_count',
      name: 'Submissions',
      apiField: 'submission_count',
      isVisibleByDefault: true,
      position: 3,
    },
    {
      id: 'status',
      name: 'Status',
      apiField: 'review_status_stars',
      isVisibleByDefault: true,
      position: 4,
    },
    {
      id: 'origin',
      name: 'Origin',
      apiField: 'origins',
      isVisibleByDefault: true,
      position: 5,
    },
    {
      id: 'rcv_link',
      name: '',
      apiField: 'accession',
      isVisibleByDefault: true,
      position: 6,
    },
  ],
  condPhenCard: {
    omim: [
      {
        id: 'condition',
        name: 'Condition',
        apiField: 'panel_name',
        isVisibleByDefault: true,
        position: 0,
      },
      {
        id: 'inheritance',
        name: 'Inheritance',
        apiField: 'inheritance_code',
        isVisibleByDefault: true,
        position: 1,
      },
      {
        id: 'link',
        name: '',
        apiField: 'panel_id',
        isVisibleByDefault: true,
        position: 2,
      },
    ],
    orphanet: [
      {
        id: 'condition',
        name: 'Condition',
        apiField: 'panel_name',
        isVisibleByDefault: true,
        position: 0,
      },
      {
        id: 'inheritance',
        name: 'Inheritance',
        apiField: 'inheritance_code',
        isVisibleByDefault: true,
        position: 1,
      },
      {
        id: 'link',
        name: '',
        apiField: 'panel_id',
        isVisibleByDefault: true,
        position: 2,
      },
    ],
    hpo: [
      {
        id: 'condition',
        name: 'Condition',
        apiField: 'panel_name',
        isVisibleByDefault: true,
        position: 0,
      },
      {
        id: 'inheritance',
        name: 'Inheritance',
        apiField: 'inheritance_code',
        isVisibleByDefault: true,
        position: 1,
      },
      {
        id: 'link',
        name: '',
        apiField: 'panel_id',
        isVisibleByDefault: true,
        position: 2,
      },
    ],
  },
};

const generateTableActionsFunctions = (tableId: string, columns: any[]) => ({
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

export const VariantEntity_EvidCond = {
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

  clinvarCard: {
    actions: generateTableActionsFunctions(selectors.clinvarCard.tableId, tableColumns.clinvarCard),
    validations: generateTableValidationsFunctions(selectors.clinvarCard.tableId, tableColumns.clinvarCard),
  },

  condPhenCard: {
    omim: {
      actions: generateTableActionsFunctions(selectors.condPhenCard.omim.tableId, tableColumns.condPhenCard.omim),
      validations: generateTableValidationsFunctions(selectors.condPhenCard.omim.tableId, tableColumns.condPhenCard.omim),
    },
    orphanet: {
      actions: (() => {
        const baseActions = generateTableActionsFunctions(selectors.condPhenCard.orphanet.tableId, tableColumns.condPhenCard.orphanet);
        return {
          ...baseActions,
          /**
           * Select the tab to show the table.
           */
          selectTab() {
            cy.get(selectors.condPhenCard.orphanet.tab).click({ force: true });
          },
        };
      })(),
      validations: generateTableValidationsFunctions(selectors.condPhenCard.orphanet.tableId, tableColumns.condPhenCard.orphanet),
    },
    hpo: {
      actions: (() => {
        const baseActions = generateTableActionsFunctions(selectors.condPhenCard.hpo.tableId, tableColumns.condPhenCard.hpo);
        return {
          ...baseActions,
          /**
           * Select the tab to show the table.
           */
          selectTab() {
            cy.get(selectors.condPhenCard.hpo.tab).click({ force: true });
          },
        };
      })(),
      validations: generateTableValidationsFunctions(selectors.condPhenCard.hpo.tableId, tableColumns.condPhenCard.hpo),
    },
  },
};
