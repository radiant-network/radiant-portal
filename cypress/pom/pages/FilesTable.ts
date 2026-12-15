/// <reference types="cypress"/>
import { CommonSelectors } from '../shared/Selectors';
import { getColumnPosition } from '../shared/Utils';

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
     * Shows all columns in the table.
     */
    showAllColumns() {
      tableColumns.forEach(column => {
        if (!column.isVisibleByDefault) {
          cy.showColumn(column.name);
        }
      });
    },
  },
};
