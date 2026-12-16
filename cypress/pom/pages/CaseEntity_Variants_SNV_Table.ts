/// <reference types="cypress"/>
import { CommonSelectors } from '../shared/Selectors';

const tableCellSelector = (dataVariant: any) => `${CommonSelectors.tableRow()}:contains("${dataVariant.variant}") ${CommonSelectors.tableCellData}`;

export const CaseEntity_Variants_SNV_Table = {
  germline: {
    actions: {
      /**
       * Select an action with the table action button.
       * @param dataVariant The variant object.
       * @param action The action id to do (preview | view_variant | open_in_igv | ucsc | litvar).
       */
      selectAction(dataVariant: any, action: string) {
        cy.get(tableCellSelector(dataVariant)).last().find(CommonSelectors.actionButton).clickAndWait({ force: true });
        cy.get(`${CommonSelectors.menuPopper} ${CommonSelectors.menuItem(action)}`).clickAndWait({ force: true });
      },
    },
  },
};
