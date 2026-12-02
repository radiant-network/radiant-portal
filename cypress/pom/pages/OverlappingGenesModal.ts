/// <reference types="cypress"/>
import { CommonSelectors } from 'pom/shared/Selectors';
import { getColumnPosition } from 'pom/shared/Utils';

const selectors = {
  tableId: '[id="overlapping-genes-table"]',
  tableHeadRow: 'tr:eq(1)',
  leafHeadCell: () => `${CommonSelectors.tableHead(selectors.tableId)} ${selectors.tableHeadRow} ${CommonSelectors.tableCellHead}`,
};

const tableColumns = [
  {
    id: 'gene',
    name: 'Gene',
    apiField: 'symbol',
    isVisibleByDefault: true,
    position: 0,
  },
  {
    id: 'refseq_transcript_id',
    name: 'RefSeq',
    apiField: 'refseq_transcript_id',
    isVisibleByDefault: true,
    position: 1,
  },
  {
    id: 'cytoband',
    name: 'Cytoband',
    apiField: 'cytoband',
    isVisibleByDefault: true,
    position: 2,
  },
  {
    id: 'clingen',
    name: 'ClinGen',
    apiField: null,
    isVisibleByDefault: true,
    position: 3,
  },
  {
    id: 'length',
    name: 'Length',
    apiField: 'gene_length',
    isVisibleByDefault: true,
    position: 4,
  },
  {
    id: 'nb_overlap_bases',
    name: '# Bases',
    apiField: 'nb_overlap_bases',
    isVisibleByDefault: true,
    position: 5,
  },
  {
    id: 'nb_exons',
    name: '# Exons',
    apiField: 'nb_exons',
    isVisibleByDefault: true,
    position: 6,
  },
  {
    id: 'overlapping_gene_percent',
    name: '% Gene',
    apiField: 'overlapping_gene_percent',
    isVisibleByDefault: true,
    position: 7,
  },
  {
    id: 'overlapping_cnv_percent',
    name: '% CNV',
    apiField: 'overlapping_cnv_percent',
    isVisibleByDefault: true,
    position: 8,
  },
  {
    id: 'overlap_type',
    name: 'Type',
    apiField: 'overlap_type',
    isVisibleByDefault: true,
    position: 9,
  },
];

const columnContentHandler = (columnID: string, dataGene: any, position: number) => {
  const tableId = selectors.tableId;
  switch (columnID) {
    case 'clingen':
      cy.validateTableFirstRowClass(CommonSelectors.anchorIcon, position, tableId);
      break;
    case 'gene':
      cy.validateTableFirstRowContent(dataGene[columnID], position, tableId);
      cy.validateTableFirstRowClass(CommonSelectors.anchorIcon, position, tableId);
      break;
    case 'overlap_type':
      cy.validateTableFirstRowClass('svg', position, tableId);
      break;
    default:
      cy.validateTableFirstRowContent(dataGene[columnID], position, tableId);
      break;
  }
};

export const OverlappingGenesModal = {
  actions: {
    /**
     * Sorts a column.
     * @param columnID The ID of the column to sort.
     */
    sortColumn(columnID: string) {
      cy.then(() =>
        getColumnPosition(CommonSelectors.tableHead(selectors.tableId), tableColumns, columnID).then(position => {
          if (position !== -1) {
            cy.sortTableAndWait(position, selectors.tableId);
          } else {
            cy.handleColumnNotFound(columnID);
          }
        })
      );
    },
  },

  validations: {
    /**
     * Checks that the overlapping genes modal (and its table) is displayed.
     */
    shouldModalOpen() {
      cy.get(CommonSelectors.animateIn).contains('Overlapping Genes with CNV').should('exist');
    },
    /**
     * Validates the value of the first row for a given column.
     * @param value The expected value (string or RegExp).
     * @param columnID The ID of the column to check.
     */
    shouldHaveFirstRowValue(value: string | RegExp, columnID: string) {
      cy.then(() =>
        getColumnPosition(CommonSelectors.tableHead(selectors.tableId), tableColumns, columnID, selectors.tableHeadRow).then(position => {
          cy.validateTableFirstRowContent(value, position, selectors.tableId);
        })
      );
    },
    /**
     * Validates the content of a specific column in the table for a given data.
     * @param columnID The ID of the column to validate.
     * @param dataGene The overlapping gene object containing the expected values.
     */
    shouldShowColumnContent(columnID: string, dataGene: any) {
      getColumnPosition(CommonSelectors.tableHead(selectors.tableId), tableColumns, columnID, selectors.tableHeadRow).then(position => {
        if (position !== -1) {
          columnContentHandler(columnID, dataGene, position);
        } else {
          cy.handleColumnNotFound(columnID);
        }
      });
    },
    /**
     * Validates the client-side sorting functionality of a column.
     * @param columnID The ID of the column to sort.
     * @param hasUniqueValues The data of the column to sort has unique values.
     * @param isReverseSorting The first sort of the column is Ascending (compared to Descending by default).
     */
    shouldSortColumn(columnID: string, hasUniqueValues: boolean, isReverseSorting: boolean) {
      cy.then(() =>
        getColumnPosition(CommonSelectors.tableHead(selectors.tableId), tableColumns, columnID, selectors.tableHeadRow).then(position => {
          if (position !== -1) {
            OverlappingGenesModal.actions.sortColumn(columnID);
            cy.get(CommonSelectors.tableRow(selectors.tableId))
              .eq(0)
              .find(CommonSelectors.tableCellData)
              .eq(position)
              .invoke('text')
              .then(biggestValue => {
                const biggest = biggestValue.trim();

                OverlappingGenesModal.actions.sortColumn(columnID);
                cy.get(CommonSelectors.tableRow(selectors.tableId))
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
  },
};
