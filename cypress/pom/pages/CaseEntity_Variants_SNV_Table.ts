/// <reference types="cypress"/>
import { CommonSelectors } from '../shared/Selectors';
import { getColumnName, getColumnPosition, getUrlLink, hasVisibleText } from '../shared/Utils';

const tableGermlineSNVColumns = [
  {
    id: 'row_selection',
    name: '',
    apiField: '',
    isVisibleByDefault: true,
    position: 0,
  },
  {
    id: 'interpretation',
    name: '',
    apiField: 'has_interpretation',
    isVisibleByDefault: true,
    position: 1,
  },
  {
    id: 'note',
    name: '',
    apiField: 'has_note',
    isVisibleByDefault: true,
    position: 1,
  },
  {
    id: 'flag',
    name: '',
    apiField: 'flag_type',
    isVisibleByDefault: true,
    position: 1,
  },
  {
    id: 'variant',
    name: 'Variant',
    apiField: 'hgvsg',
    isVisibleByDefault: true,
    position: 2,
  },
  {
    id: 'gene',
    name: 'Gene',
    apiField: 'symbol',
    isVisibleByDefault: true,
    position: 3,
  },
  {
    id: 'aa_change',
    name: 'AA',
    apiField: 'aa_change',
    isVisibleByDefault: true,
    position: 4,
  },
  {
    id: 'type',
    name: 'Type',
    apiField: 'variant_class',
    isVisibleByDefault: true,
    position: 5,
  },
  {
    id: 'consequence',
    name: 'Consequence',
    apiField: 'picked_consequences',
    isVisibleByDefault: true,
    position: 6,
  },
  {
    id: 'mane',
    name: 'MANE',
    apiField: 'is_canonical',
    isVisibleByDefault: true,
    position: 7,
  },
  {
    id: 'dbsnp',
    name: 'dbSNP',
    apiField: 'rsnumber',
    isVisibleByDefault: true,
    position: 8,
  },
  {
    id: 'omim',
    name: 'OMIM',
    apiField: 'omim_inheritance_code',
    isVisibleByDefault: true,
    position: 9,
  },
  {
    id: 'tier',
    name: 'Tier',
    apiField: 'cmc_tier',
    isVisibleByDefault: false,
    position: 10,
  },
  {
    id: 'cmc',
    name: 'CMC',
    apiField: 'cmc_sample_mutated',
    isVisibleByDefault: false,
    position: 11,
  },
  {
    id: 'clinvar',
    name: 'ClinVar',
    apiField: 'clinvar',
    isVisibleByDefault: true,
    position: 12,
  },
  {
    id: 'my_network',
    name: 'My Network',
    apiField: 'interpretation_classification_counts',
    isVisibleByDefault: true,
    position: 13,
  },
  {
    id: 'exomiser',
    name: 'Exo.',
    apiField: 'exomiser_gene_combined_score',
    isVisibleByDefault: true,
    position: 14,
  },
  {
    id: 'acmg_exomiser',
    name: 'ACMG Exo.',
    apiField: 'exomiser_acmg_classification',
    isVisibleByDefault: true,
    position: 15,
  },
  {
    id: 'gnomad',
    name: 'gnomAD',
    apiField: 'gnomad_af',
    isVisibleByDefault: true,
    position: 16,
  },
  {
    id: 'freq',
    name: 'Freq. G (WGS)',
    apiField: 'germline_pf_wgs',
    isVisibleByDefault: false,
    position: 17,
  },
  {
    id: 'freq_wxs',
    name: 'Freq. G (WXS)',
    apiField: 'germline_pf_wxs',
    isVisibleByDefault: false,
    position: 18,
  },
  {
    id: 'gq',
    name: 'GQ',
    apiField: 'genotype_quality',
    isVisibleByDefault: true,
    position: 19,
  },
  {
    id: 'zyg',
    name: 'Zyg.',
    apiField: 'zygosity',
    isVisibleByDefault: true,
    position: 20,
  },
  {
    id: 'comphet_genes',
    name: 'CH',
    apiField: 'comphet_genes',
    isVisibleByDefault: false,
    position: 21,
  },
  {
    id: 'ad_ratio',
    name: 'AD Ratio',
    apiField: 'ad_ratio',
    isVisibleByDefault: true,
    position: 22,
  },
  {
    id: 'actions',
    name: '',
    apiField: '',
    isVisibleByDefault: true,
    position: 23,
  },
];

const tableSomaticSNVColumns = [
  {
    id: 'row_selection',
    name: '',
    apiField: '',
    isVisibleByDefault: true,
    position: 0,
  },
  {
    id: 'interpretation',
    name: '',
    apiField: 'has_interpretation',
    isVisibleByDefault: true,
    position: 1,
  },
  {
    id: 'note',
    name: '',
    apiField: 'has_note',
    isVisibleByDefault: true,
    position: 1,
  },
  {
    id: 'flag',
    name: '',
    apiField: 'flag_type',
    isVisibleByDefault: true,
    position: 1,
  },
  {
    id: 'variant',
    name: 'Variant',
    apiField: 'hgvsg',
    isVisibleByDefault: true,
    position: 2,
  },
  {
    id: 'gene',
    name: 'Gene',
    apiField: 'symbol',
    isVisibleByDefault: true,
    position: 3,
  },
  {
    id: 'aa_change',
    name: 'AA',
    apiField: 'aa_change',
    isVisibleByDefault: true,
    position: 4,
  },
  {
    id: 'type',
    name: 'Type',
    apiField: 'variant_class',
    isVisibleByDefault: true,
    position: 5,
  },
  {
    id: 'consequence',
    name: 'Consequence',
    apiField: 'max_impact_score',
    isVisibleByDefault: true,
    position: 6,
  },
  {
    id: 'mane',
    name: 'MANE',
    apiField: 'is_mane_select',
    isVisibleByDefault: true,
    position: 7,
  },
  {
    id: 'dbsnp',
    name: 'dbSNP',
    apiField: 'rsnumber',
    isVisibleByDefault: true,
    position: 8,
  },
  {
    id: 'omim',
    name: 'OMIM',
    apiField: 'omim_inheritance_code',
    isVisibleByDefault: true,
    position: 9,
  },
  {
    id: 'hotspot',
    name: 'Hotspot',
    apiField: 'hotspot',
    isVisibleByDefault: true,
    position: 10,
  },
  {
    id: 'tier',
    name: 'Tier',
    apiField: 'cmc_tier',
    isVisibleByDefault: true,
    position: 11,
  },
  {
    id: 'cmc',
    name: 'CMC',
    apiField: 'cmc_sample_mutated',
    isVisibleByDefault: true,
    position: 12,
  },
  {
    id: 'clinvar',
    name: 'ClinVar',
    apiField: 'clinvar',
    isVisibleByDefault: true,
    position: 13,
  },
  {
    id: 'my_network',
    name: 'My Network',
    apiField: 'interpretation_classification_counts',
    isVisibleByDefault: true,
    position: 14,
  },
  {
    id: 'gnomad',
    name: 'gnomAD',
    apiField: 'gnomad_af',
    isVisibleByDefault: true,
    position: 15,
  },
  {
    id: 'freq_to',
    name: 'Freq. TO (WGS)',
    apiField: 'somatic_pf_to_wgs',
    isVisibleByDefault: false,
    position: 16,
  },
  {
    id: 'freq_to_wxs',
    name: 'Freq. TO (WXS)',
    apiField: 'somatic_pf_to_wxs',
    isVisibleByDefault: true,
    position: 17,
  },
  {
    id: 'freq_tn',
    name: 'Freq. TN (WGS)',
    apiField: 'somatic_pf_tn_wgs',
    isVisibleByDefault: false,
    position: 18,
  },
  {
    id: 'freq_tn_wxs',
    name: 'Freq. TN (WXS)',
    apiField: 'somatic_pf_tn_wxs',
    isVisibleByDefault: true,
    position: 19,
  },
  {
    id: 'freq_g',
    name: 'Freq. G (WGS)',
    apiField: 'germline_pf_wgs',
    isVisibleByDefault: false,
    position: 20,
  },
  {
    id: 'freq_g_wxs',
    name: 'Freq. G (WXS)',
    apiField: 'germline_pf_wxs',
    isVisibleByDefault: false,
    position: 21,
  },
  {
    id: 'sq',
    name: 'SQ',
    apiField: 'sq',
    isVisibleByDefault: true,
    position: 22,
  },
  {
    id: 'aq',
    name: 'AQ',
    apiField: 'aq',
    isVisibleByDefault: true,
    position: 23,
  },
  {
    id: 'ad_ratio',
    name: 'AD Ratio',
    apiField: 'ad_ratio',
    isVisibleByDefault: false,
    position: 24,
  },
  {
    id: 'actions',
    name: '',
    apiField: '',
    isVisibleByDefault: true,
    position: 25,
  },
];

type SNVTableConfig = {
  tableColumns: typeof tableGermlineSNVColumns;
  selectors: { tab: string; toggle?: string };
};

const tableCellSelector = (dataVariant: any) => `${CommonSelectors.tableRow()}:contains("${dataVariant.variant}") ${CommonSelectors.tableCellData}`;

const generateSNVTableActions = (config: SNVTableConfig) => {
  const { tableColumns } = config;
  return {
    /**
     * Clicks the link in a specific table cell for a given variant and column, in the current tab.
     * @param dataVariant The variant object.
     * @param columnID The ID of the column.
     */
    clickTableCellLink(dataVariant: any, columnID: string) {
      cy.then(() =>
        getColumnPosition(CommonSelectors.tableHead(), tableColumns, columnID).then(position => {
          if (position !== -1) {
            cy.get(tableCellSelector(dataVariant)).eq(position).find(CommonSelectors.link).invoke('removeAttr', 'target').clickAndWait({ force: true });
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
     * Select an action with the table action button.
     * @param dataVariant The variant object.
     * @param action The action id to do (preview | view_variant | open_in_igv | ucsc | litvar).
     */
    selectAction(dataVariant: any, action: string) {
      cy.get(tableCellSelector(dataVariant)).last().find(CommonSelectors.actionButton).clickAndWait({ force: true });
      cy.get(`${CommonSelectors.menuPopper} ${CommonSelectors.menuItem(action)}`).clickAndWait({ force: true });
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
  };
};

type SNVTableActions = ReturnType<typeof generateSNVTableActions>;

const generateSNVTableValidations = (config: SNVTableConfig, actions: SNVTableActions) => {
  const { tableColumns } = config;
  return {
    /**
     * Checks that a specific column is displayed.
     * @param columnID The ID of the column to check.
     */
    shouldDisplayColumn(columnID: string) {
      cy.get(CommonSelectors.tableHead()).should($head => expect(hasVisibleText($head, getColumnName(tableColumns, columnID))).to.be.true);
    },
    /**
     * Validates the link in a specific table cell for a given variant and column.
     * @param dataVariant The variant object.
     * @param columnID The ID of the column.
     */
    shouldHaveTableCellLink(dataVariant: any, columnID: string) {
      cy.then(() =>
        getColumnPosition(CommonSelectors.tableHead(), tableColumns, columnID).then(position => {
          if (position !== -1) {
            cy.get(tableCellSelector(dataVariant)).eq(position).find(CommonSelectors.link).should('have.attr', 'href', getUrlLink(columnID, dataVariant));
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
  };
};

const germlineConfig: SNVTableConfig = {
  tableColumns: tableGermlineSNVColumns,
  selectors: { tab: '[data-cy="variants-tab"]', toggle: '[data-cy="tabs-trigger-SNV"]' },
};

const somaticConfig: SNVTableConfig = {
  tableColumns: tableSomaticSNVColumns,
  selectors: { tab: '[data-cy="variants-tab"]' },
};

export const CaseEntity_Variants_SNV_Table = {
  germline: (() => {
    const actions = generateSNVTableActions(germlineConfig);
    const validations = generateSNVTableValidations(germlineConfig, actions);
    const { selectors } = germlineConfig;
    return {
      actions: {
        ...actions,
        /**
         * Click the toggle button to change variants type.
         */
        clickToggle() {
          cy.get(selectors.toggle!).clickAndWait({ force: true });
        },
      },
      validations: {
        ...validations,
        /**
         * Checks that the tab and toggle are active.
         */
        shouldHaveActiveTabAndToggle() {
          cy.get(selectors.tab).shouldBeActiveTab();
          cy.get(selectors.toggle!).shouldBeDataState('active');
        },
      },
    };
  })(),
  somatic: (() => {
    const actions = generateSNVTableActions(somaticConfig);
    const validations = generateSNVTableValidations(somaticConfig, actions);
    const { selectors } = somaticConfig;
    const cohortToggle = (cohort: 'TN' | 'TO') => CommonSelectors.tabsTrigger(`SNV_${cohort}`);
    return {
      actions: {
        ...actions,
        /**
         * Clicks the sub-tab of the given cohort.
         * @param cohort The cohort to select.
         */
        selectCohort(cohort: 'TN' | 'TO') {
          cy.get(cohortToggle(cohort)).clickAndWait({ force: true });
        },
      },
      validations: {
        ...validations,
        /**
         * Checks that the tab and the sub-tab of the given cohort are active.
         * @param cohort The cohort expected to be active.
         */
        shouldHaveActiveCohort(cohort: 'TN' | 'TO') {
          cy.get(selectors.tab).shouldBeActiveTab();
          cy.get(cohortToggle(cohort)).shouldBeDataState('active');
        },
      },
    };
  })(),
};
