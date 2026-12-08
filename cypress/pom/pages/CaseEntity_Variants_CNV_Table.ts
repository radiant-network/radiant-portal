/// <reference types="cypress"/>
import { CommonSelectors } from '../shared/Selectors';
import { hasVisibleText, stringToRegExp } from '../shared/Utils';
import { getColumnName, getColumnPosition, getTableResultsCount, shouldHaveTableResultsCount } from '../shared/Utils';

const selectors = {
  tableCell: (dataCNV: any) => `${CommonSelectors.tableRow()}:contains("${dataCNV.cnv_variant}") ${CommonSelectors.tableCellData}`,
  tab: '[data-cy="variants-tab"]',
  toggle: '[data-cy="tabs-trigger-CNV"]',
};

const tableColumns = [
  {
    id: 'flag',
    name: '',
    apiField: 'flag_type',
    isVisibleByDefault: true,
    position: 0,
  },
  {
    id: 'igv',
    name: '',
    apiField: '',
    isVisibleByDefault: true,
    position: 1,
  },
  {
    id: 'genes',
    name: 'Genes',
    apiField: 'symbol',
    isVisibleByDefault: true,
    position: 2,
  },
  {
    id: 'cytoband',
    name: 'Cytoband',
    apiField: 'cytoband',
    isVisibleByDefault: true,
    position: 3,
  },
  {
    id: 'nb_snv',
    name: '# SNVs',
    apiField: 'nb_snv',
    isVisibleByDefault: true,
    position: 4,
  },
  {
    id: 'cnv_variant',
    name: 'Variant',
    apiField: 'name',
    isVisibleByDefault: true,
    position: 5,
  },
  {
    id: 'clingen',
    name: 'ClinGen',
    apiField: null,
    isVisibleByDefault: true,
    position: 6,
  },
  {
    id: 'exomiser',
    name: 'Exo.',
    apiField: 'exomiser_gene_combined_score',
    isVisibleByDefault: true,
    position: 7,
  },
  {
    id: 'acmg_exomiser',
    name: 'ACMG Exo.',
    apiField: 'exomiser_acmg_classification',
    isVisibleByDefault: true,
    position: 8,
  },
  {
    id: 'exomiser_variant_score',
    name: 'Exo. V',
    apiField: 'exomiser_variant_score',
    isVisibleByDefault: false,
    position: 9,
  },
  {
    id: 'exomiser_moi',
    name: 'Exo. M',
    apiField: 'exomiser_moi',
    isVisibleByDefault: false,
    position: 10,
  },
  {
    id: 'exomiser_rank',
    name: 'Exo. R',
    apiField: 'exomiser_rank',
    isVisibleByDefault: false,
    position: 11,
  },
  {
    id: 'exomiser_acmg_evidence',
    name: 'ACMG Exo. Crit.',
    apiField: 'exomiser_acmg_evidence',
    isVisibleByDefault: false,
    position: 12,
  },
  {
    id: 'transmission_mode',
    name: 'Trans.',
    apiField: 'transmission_mode',
    isVisibleByDefault: false,
    position: 13,
  },
  {
    id: 'parental_origin',
    name: 'Parental Origin',
    apiField: 'parental_origin',
    isVisibleByDefault: false,
    position: 14,
  },
  {
    id: 'chromosome',
    name: 'Chr',
    apiField: 'chromosome',
    isVisibleByDefault: true,
    position: 15,
  },
  {
    id: 'start',
    name: 'Start',
    apiField: 'start',
    isVisibleByDefault: true,
    position: 16,
  },
  {
    id: 'end',
    name: 'End',
    apiField: 'end',
    isVisibleByDefault: true,
    position: 17,
  },
  {
    id: 'type',
    name: 'Type',
    apiField: 'type',
    isVisibleByDefault: true,
    position: 18,
  },
  {
    id: 'length',
    name: 'Length',
    apiField: 'length',
    isVisibleByDefault: true,
    position: 19,
  },
  {
    id: 'cn',
    name: 'CN',
    apiField: 'cn',
    isVisibleByDefault: true,
    position: 20,
  },
  {
    id: 'gnomad_sf',
    name: 'gnomAD SF',
    apiField: 'gnomad_sf',
    isVisibleByDefault: true,
    position: 21,
  },
  {
    id: 'gnomad_af',
    name: 'gnomAD AF',
    apiField: 'gnomad_af',
    isVisibleByDefault: false,
    position: 22,
  },
  {
    id: 'gnomad_ac',
    name: 'gnomAD AC',
    apiField: 'gnomad_ac',
    isVisibleByDefault: false,
    position: 23,
  },
  {
    id: 'gnomad_sc',
    name: 'gnomAD SC',
    apiField: 'gnomad_sc',
    isVisibleByDefault: false,
    position: 24,
  },
  {
    id: 'nb_genes',
    name: '# Genes',
    apiField: 'nb_genes',
    isVisibleByDefault: true,
    position: 25,
  },
  {
    id: 'gt',
    name: 'GT',
    apiField: 'gt',
    isVisibleByDefault: false,
    position: 26,
  },
  {
    id: 'filter',
    name: 'Filter',
    apiField: 'filter',
    isVisibleByDefault: false,
    position: 27,
  },
  {
    id: 'quality',
    name: 'Qual.',
    apiField: 'quality',
    isVisibleByDefault: false,
    position: 28,
  },
  {
    id: 'bc',
    name: 'BC',
    apiField: 'bc',
    isVisibleByDefault: false,
    position: 29,
  },
  {
    id: 'pe',
    name: 'PE',
    apiField: 'pe',
    isVisibleByDefault: false,
    position: 30,
  },
  {
    id: 'mother_calls',
    name: 'Mother GT',
    apiField: 'mother_calls',
    isVisibleByDefault: false,
    position: 31,
  },
  {
    id: 'mother_cn',
    name: 'Mother CN',
    apiField: 'mother_cn',
    isVisibleByDefault: false,
    position: 32,
  },
  {
    id: 'mother_bc',
    name: 'Mother BC',
    apiField: 'mother_bc',
    isVisibleByDefault: false,
    position: 33,
  },
  {
    id: 'mother_pe',
    name: 'Mother PE',
    apiField: 'mother_pe',
    isVisibleByDefault: false,
    position: 34,
  },
  {
    id: 'mother_sm',
    name: 'Mother SM',
    apiField: 'mother_sm',
    isVisibleByDefault: false,
    position: 35,
  },
  {
    id: 'mother_name',
    name: 'Mother ID',
    apiField: 'mother_name',
    isVisibleByDefault: false,
    position: 36,
  },
  {
    id: 'father_calls',
    name: 'Father GT',
    apiField: 'father_calls',
    isVisibleByDefault: false,
    position: 37,
  },
  {
    id: 'father_cn',
    name: 'Father CN',
    apiField: 'father_cn',
    isVisibleByDefault: false,
    position: 38,
  },
  {
    id: 'father_bc',
    name: 'Father BC',
    apiField: 'father_bc',
    isVisibleByDefault: false,
    position: 39,
  },
  {
    id: 'father_pe',
    name: 'Father PE',
    apiField: 'father_pe',
    isVisibleByDefault: false,
    position: 40,
  },
  {
    id: 'father_sm',
    name: 'Father SM',
    apiField: 'father_sm',
    isVisibleByDefault: false,
    position: 41,
  },
  {
    id: 'father_name',
    name: 'Father ID',
    apiField: 'father_name',
    isVisibleByDefault: false,
    position: 42,
  },
];

export const CaseEntity_Variants_CNV_Table = {
  actions: {
    /**
     * Clicks the IGV button of a given cnv.
     * @param dataCNV The cnv object.
     */
    clickIGVButton(dataCNV: any) {
      cy.then(() =>
        getColumnPosition(CommonSelectors.tableHead(), tableColumns, 'igv').then(position => {
          cy.get(selectors.tableCell(dataCNV)).eq(position).find('button').clickAndWait({ force: true });
        })
      );
    },
    /**
     * Click the specific button to change table paging
     * @param buttonName The button name to click (first | last | previous | next | select)
     */
    clickPaginationButton(buttonName: string) {
      cy.waitWhileLoad(60 * 1000);
      cy.get(CommonSelectors.paginationButton(buttonName)).should('be.enabled').clickAndWait({ force: true });
    },
    /**
     * Clicks the link in a specific table cell for a given cnv and column.
     * @param dataCNV The cnv object.
     * @param columnID The ID of the column.
     */
    clickTableCellLink(dataCNV: any, columnID: string) {
      cy.then(() =>
        getColumnPosition(CommonSelectors.tableHead(), tableColumns, columnID).then(position => {
          if (position !== -1) {
            switch (columnID) {
              case 'genes':
              case 'cytoband':
              case 'cnv_variant':
              case 'nb_genes':
                cy.get(selectors.tableCell(dataCNV)).eq(position).find(CommonSelectors.linkButton).clickAndWait({ force: true });
                break;
              default:
                cy.get(selectors.tableCell(dataCNV)).eq(position).find(CommonSelectors.link).clickAndWait({ force: true });
                break;
            }
          } else {
            cy.handleColumnNotFound(columnID);
          }
        })
      );
    },
    /**
     * Click the toggle button to change variants type
     */
    clickToggle() {
      cy.get(selectors.toggle).clickAndWait({ force: true });
    },
    /**
     * Returns the total results count displayed in the table index result.
     * Yields 0 when no results are displayed.
     */
    getResultsCount(): Cypress.Chainable<number> {
      return getTableResultsCount();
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
     * Shows all columns in the table.
     */
    showAllColumns() {
      tableColumns.forEach(column => {
        if (!column.isVisibleByDefault) {
          cy.showColumn(stringToRegExp(column.name, true /*exact*/));
        }
      });
    },
    /**
     * Shows a specific column in the table.
     * @param columnID The ID of the column to show.
     */
    showColumn(columnID: string) {
      cy.showColumn(stringToRegExp(getColumnName(tableColumns, columnID), true /*exact*/));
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
              cy.sortTableAndIntercept(position, '**/list', 1);
            } else {
              cy.sortTableAndWait(position);
            }
          } else {
            cy.handleColumnNotFound(columnID);
          }
        })
      );
    },
  },

  validations: {
    /**
     * Checks that the drawer is displayed.
     * @param dataCNV The cnv object.
     */
    shouldDrawerOpen(dataCNV: any) {
      cy.get(CommonSelectors.animateIn).contains(dataCNV.cnv).should('exist');
    },
    /**
     * Checks that a specific column is displayed.
     * @param columnID The ID of the column to check.
     */
    shouldDisplayColumn(columnID: string) {
      cy.get(CommonSelectors.tableHead()).should($head => expect(hasVisibleText($head, getColumnName(tableColumns, columnID))).to.be.true);
    },
    /**
     * Checks that the tab and toggle are active.
     */
    shouldHaveActiveTabAndToggle() {
      cy.get(selectors.tab).shouldBeActiveTab();
      cy.get(selectors.toggle).shouldBeDataState('active');
    },
    /**
     * Checks that custom query is not implemented for this page.
     */
    shouldHaveCustomQuery() {
      cy.get(`${CommonSelectors.queryActive} ${CommonSelectors.saveIcon}`).should('not.exist');
    },
    /**
     * Checks the total results count displayed in the table index result.
     * @param count The expected count (number or Cypress.Chainable yielding a number).
     * @param beEqual Whether the displayed count should be equal to `count` (default: true).
     */
    shouldShowResultsCount(count: number | Cypress.Chainable<number>, beEqual: boolean = true) {
      shouldHaveTableResultsCount(count, beEqual);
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
     * Validates the pill in the selected query.
     * @param dataCNV The cnv object.
     * @param columnID The ID of the column to check.
     */
    shouldHaveSelectedQueryPill(dataCNV: any, columnID: string) {
      switch (columnID) {
        case 'gene':
          cy.validatePillSelectedQuery('Gene Symbol', [dataCNV[columnID]]);
          break;
        default:
          cy.validatePillSelectedQuery(getColumnName(tableColumns, columnID), [dataCNV[columnID]]);
          break;
      }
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
     * Checks that the CNV profile dialog is displayed, without waiting for the profile to load.
     */
    shouldCNVProfileOpen() {
      cy.get(CommonSelectors.animateIn).contains(`CNV profile`).should('exist');
    },
    /**
     * Checks that the overlapping modal is displayed.
     */
    shouldOverlappingModalOpen() {
      cy.get(CommonSelectors.animateIn).contains(`Overlapping Genes with CNV`).should('exist');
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
     * @param dataCase The case object.
     */
    shouldRequestOnPageChange(dataCase: any) {
      cy.intercept('POST', '**/list', req => {
        expect(req.body.limit).to.deep.equal(30);
        expect(req.body.page_index).to.deep.equal(0);
        req.continue();
      }).as('listRequest1');
      cy.visitCaseVariantsPage(dataCase.case, dataCase.seq.seq_id, 'CNV');
      cy.wait('@listRequest1');
      cy.waitWhileLoad(60 * 1000);

      cy.intercept('POST', '**/list', req => {
        expect(req.body.limit).to.deep.equal(30);
        expect(req.body.page_index).to.deep.equal(1);
        req.continue();
      }).as('listRequest2');
      CaseEntity_Variants_CNV_Table.actions.clickPaginationButton('next');
      cy.wait('@listRequest2');
      cy.waitWhileLoad(60 * 1000);

      cy.intercept('POST', '**/list', req => {
        expect(req.body.limit).to.deep.equal(30);
        expect(req.body.page_index).to.deep.equal(2);
        req.continue();
      }).as('listRequest3');
      CaseEntity_Variants_CNV_Table.actions.clickPaginationButton('next');
      cy.wait('@listRequest3');
      cy.waitWhileLoad(60 * 1000);

      cy.intercept('POST', '**/list', req => {
        expect(req.body.limit).to.deep.equal(30);
        expect(req.body.page_index).to.deep.equal(1);
        req.continue();
      }).as('listRequest4');
      CaseEntity_Variants_CNV_Table.actions.clickPaginationButton('previous');
      cy.wait('@listRequest4');
      cy.waitWhileLoad(60 * 1000);

      cy.intercept('POST', '**/list', req => {
        expect(req.body.limit).to.deep.equal(30);
        expect(req.body.page_index).to.deep.equal(0);
        req.continue();
      }).as('listRequest5');
      CaseEntity_Variants_CNV_Table.actions.clickPaginationButton('first');
      cy.wait('@listRequest5');
    },
    /**
     * Validates the sent request to api on sorting functionality of a column.
     * @param columnID The ID of the column to sort.
     */
    shouldRequestOnSort(columnID: string) {
      CaseEntity_Variants_CNV_Table.actions.showAllColumns();
      cy.intercept('POST', '**/list', req => {
        expect(req.body.sort).to.have.length(1);
        expect(req.body.sort).to.deep.include({ field: tableColumns.find(col => col.id === columnID)?.apiField, order: 'desc' });
      }).as('sortRequest');
      CaseEntity_Variants_CNV_Table.actions.sortColumn(columnID, false /*needIntercept*/);
      cy.wait('@sortRequest');
    },
    /**
     * Validates the content of a specific column in the table for a given cnv.
     * @param columnID The ID of the column to validate.
     * @param dataCNV The cnv object containing the expected values.
     */
    shouldShowColumnContent(columnID: string, dataCNV: any) {
      getColumnPosition(CommonSelectors.tableHead(), tableColumns, columnID).then(position => {
        if (position !== -1) {
          switch (columnID) {
            case 'clingen':
              cy.validateTableFirstRowClass(CommonSelectors.anchorIcon, position);
              break;
            case 'gnomad_sf':
              cy.validateTableFirstRowContent(dataCNV[columnID], position);
              cy.validateTableFirstRowClass(CommonSelectors.gnomadRedIcon, position);
              break;
            default:
              cy.validateTableFirstRowContent(dataCNV[columnID], position);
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
      CaseEntity_Variants_CNV_Table.actions.showAllColumns();
      cy.then(() =>
        getColumnPosition(CommonSelectors.tableHead(), tableColumns, columnID).then(position => {
          if (position !== -1) {
            CaseEntity_Variants_CNV_Table.actions.sortColumn(columnID);
            cy.get(CommonSelectors.tableRow())
              .eq(0)
              .find(CommonSelectors.tableCellData)
              .eq(position)
              .invoke('text')
              .then(biggestValue => {
                const biggest = biggestValue.trim();

                CaseEntity_Variants_CNV_Table.actions.sortColumn(columnID);
                cy.get(CommonSelectors.tableRow())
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
