/// <reference types="cypress"/>
import { CommonSelectors } from '../shared/Selectors';
import { getColumnPosition } from '../shared/Utils';

const tableColumns = [
  {
    id: 'type',
    name: 'Type',
  },
];

export const CasesTable = {
  validations: {
    /**
     * Validates the value of every row for a given column.
     * @param value The expected value (string or RegExp).
     * @param columnID The ID of the column to check.
     */
    shouldHaveValueOnEveryRow(value: string | RegExp, columnID: string) {
      cy.then(() =>
        getColumnPosition(CommonSelectors.tableHead(), tableColumns, columnID).then(position => {
          cy.get(CommonSelectors.tableRow())
            .should('have.length.gte', 1)
            .each($row => {
              cy.wrap($row).find(CommonSelectors.tableCellData).eq(position).contains(value).should('exist');
            });
        })
      );
    },
  },
};
