/// <reference types="cypress"/>
import { CommonSelectors } from '../shared/Selectors';
import { getClass, getColumnName, getColumnPosition, getTableResultsCount, getTier, getUrlLink, shouldHaveTableResultsCount, hasVisibleText } from '../shared/Utils';

const tableGermlineSNVColumns = [
  {
    id: 'row_selection',
    name: '',
    apiField: '',
    isVisibleByDefault: true,
    pinByDefault: 'left',
    isSortable: false,
    isPinnable: false,
    position: 0,
    tooltip: null,
  },
  {
    id: 'interpretation',
    name: '',
    apiField: 'has_interpretation',
    isVisibleByDefault: true,
    pinByDefault: 'left',
    isSortable: false,
    isPinnable: false,
    position: 1,
    tooltip: null,
  },
  {
    id: 'note',
    name: '',
    apiField: 'has_note',
    isVisibleByDefault: true,
    pinByDefault: 'left',
    isSortable: false,
    isPinnable: false,
    position: 1,
    tooltip: null,
  },
  {
    id: 'flag',
    name: '',
    apiField: 'flag_type',
    isVisibleByDefault: true,
    pinByDefault: 'left',
    isSortable: false,
    isPinnable: false,
    position: 1,
    tooltip: null,
  },
  {
    id: 'variant',
    name: 'Variant',
    apiField: 'hgvsg',
    isVisibleByDefault: true,
    pinByDefault: 'left',
    isSortable: true,
    isPinnable: true,
    position: 2,
    tooltip: null,
  },
  {
    id: 'gene',
    name: 'Gene',
    apiField: 'symbol',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: false,
    isPinnable: true,
    position: 3,
    tooltip: null,
  },
  {
    id: 'aa_change',
    name: 'AA',
    apiField: 'aa_change',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: false,
    isPinnable: true,
    position: 4,
    tooltip: 'Amino acid change',
  },
  {
    id: 'type',
    name: 'Type',
    apiField: 'variant_class',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: true,
    isPinnable: true,
    position: 5,
    tooltip: null,
  },
  {
    id: 'consequence',
    name: 'Consequence',
    apiField: 'picked_consequences',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: true,
    isPinnable: true,
    position: 6,
    tooltip: 'Most deleterious consequence annotated using VEP',
  },
  {
    id: 'mane',
    name: 'MANE',
    apiField: 'is_canonical',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: false,
    isPinnable: true,
    position: 7,
    tooltip: null,
  },
  {
    id: 'dbsnp',
    name: 'dbSNP',
    apiField: 'rsnumber',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: false,
    isPinnable: true,
    position: 8,
    tooltip: null,
  },
  {
    id: 'omim',
    name: 'OMIM',
    apiField: 'omim_inheritance_code',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: false,
    isPinnable: true,
    position: 9,
    tooltip: 'MIM inheritance modes',
  },
  {
    id: 'tier',
    name: 'Tier',
    apiField: 'cmc_tier',
    isVisibleByDefault: false,
    pinByDefault: null,
    isSortable: true,
    isPinnable: true,
    position: 10,
    tooltip: 'CMC Tier. Mutation significance. 1 - high significance, 2 - medium significance, 3 - low significance, Other - No predicted significance (other mutations)',
  },
  {
    id: 'cmc',
    name: 'CMC',
    apiField: 'cmc_sample_mutated',
    isVisibleByDefault: false,
    pinByDefault: null,
    isSortable: true,
    isPinnable: true,
    position: 11,
    tooltip: 'Number of samples in COSMIC with this mutation followed by its ratio',
  },
  {
    id: 'clinvar',
    name: 'ClinVar',
    apiField: 'clinvar',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: false,
    isPinnable: true,
    position: 12,
    tooltip: null,
  },
  {
    id: 'my_network',
    name: 'My Network',
    apiField: 'interpretation_classification_counts',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: false,
    isPinnable: true,
    position: 13,
    tooltip: 'My Network interpretations',
  },
  {
    id: 'exomiser',
    name: 'Exo.',
    apiField: 'exomiser_gene_combined_score',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: true,
    isPinnable: true,
    position: 14,
    tooltip: 'Exomiser score based on variant properties and patient phenotypes',
  },
  {
    id: 'acmg_exomiser',
    name: 'ACMG Exo.',
    apiField: 'exomiser_acmg_classification',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: true,
    isPinnable: true,
    position: 15,
    tooltip: 'Exomiser ACMG',
  },
  {
    id: 'gnomad',
    name: 'gnomAD',
    apiField: 'gnomad_v3_af',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: true,
    isPinnable: true,
    position: 16,
    tooltip: 'gnomAD 4.1.0 Joint (Frequency)',
  },
  {
    id: 'freq',
    name: 'Freq. G (WGS)',
    apiField: 'germline_pf_wgs',
    isVisibleByDefault: false,
    pinByDefault: null,
    isSortable: true,
    isPinnable: true,
    position: 17,
    tooltip: 'Number of germline genomes containing this variant and their frequency across this network. Only occurrences with Filter = PASS and GQ ≥ 20 are taken into account for frequency calculation.',
  },
  {
    id: 'freq_wxs',
    name: 'Freq. G (WXS)',
    apiField: 'germline_pf_wxs',
    isVisibleByDefault: false,
    pinByDefault: null,
    isSortable: true,
    isPinnable: true,
    position: 18,
    tooltip: 'Number of germline exomes containing this variant and their frequency across this network. Only occurrences with Filter = PASS and GQ ≥ 20 are taken into account for frequency calculation.',
  },
  {
    id: 'gq',
    name: 'GQ',
    apiField: 'genotype_quality',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: true,
    isPinnable: true,
    position: 19,
    tooltip: 'Genotype quality: only occurrences with GQ ≥ 20 are taken into account for frequency calculation.',
  },
  {
    id: 'zyg',
    name: 'Zyg.',
    apiField: 'zygosity',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: false,
    isPinnable: true,
    position: 20,
    tooltip: 'Zygosity',
  },
  {
    id: 'comphet_genes',
    name: 'CH',
    apiField: 'comphet_genes',
    isVisibleByDefault: false,
    pinByDefault: null,
    isSortable: false,
    isPinnable: true,
    position: 21,
    tooltip: 'Compound heterozygous (slivar): only PASS, impactful variants (LoF, Missense, Inframe, Splice Region) heterozygous in the proband with GQ ≥ 20, depth ≥ 6 and allele balance between 0.2 and 0.8 are considered. In trios, exactly one parent must carry the variant and neither may be homozygous.',
  },
  {
    id: 'ad_ratio',
    name: 'AD Ratio',
    apiField: 'ad_ratio',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: true,
    isPinnable: true,
    position: 22,
    tooltip: null,
  },
  {
    id: 'actions',
    name: '',
    apiField: '',
    isVisibleByDefault: true,
    pinByDefault: 'right',
    isSortable: false,
    isPinnable: true,
    position: 23,
    tooltip: null,
  },
];

const tableSomaticSNVColumns = [
  {
    id: 'row_selection',
    name: '',
    apiField: '',
    isVisibleByDefault: true,
    pinByDefault: 'left',
    isSortable: false,
    isPinnable: false,
    position: 0,
    tooltip: null,
  },
  {
    id: 'interpretation',
    name: '',
    apiField: 'has_interpretation',
    isVisibleByDefault: true,
    pinByDefault: 'left',
    isSortable: false,
    isPinnable: false,
    position: 1,
    tooltip: null,
  },
  {
    id: 'note',
    name: '',
    apiField: 'has_note',
    isVisibleByDefault: true,
    pinByDefault: 'left',
    isSortable: false,
    isPinnable: false,
    position: 1,
    tooltip: null,
  },
  {
    id: 'flag',
    name: '',
    apiField: 'flag_type',
    isVisibleByDefault: true,
    pinByDefault: 'left',
    isSortable: false,
    isPinnable: false,
    position: 1,
    tooltip: null,
  },
  {
    id: 'variant',
    name: 'Variant',
    apiField: 'hgvsg',
    isVisibleByDefault: true,
    pinByDefault: 'left',
    isSortable: true,
    isPinnable: true,
    position: 2,
    tooltip: null,
  },
  {
    id: 'gene',
    name: 'Gene',
    apiField: 'symbol',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: false,
    isPinnable: true,
    position: 3,
    tooltip: null,
  },
  {
    id: 'aa_change',
    name: 'AA',
    apiField: 'aa_change',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: false,
    isPinnable: true,
    position: 4,
    tooltip: 'Amino acid change',
  },
  {
    id: 'type',
    name: 'Type',
    apiField: 'variant_class',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: true,
    isPinnable: true,
    position: 5,
    tooltip: null,
  },
  {
    id: 'consequence',
    name: 'Consequence',
    apiField: 'max_impact_score',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: true,
    isPinnable: true,
    position: 6,
    tooltip: 'Most deleterious consequence annotated using VEP',
  },
  {
    id: 'mane',
    name: 'MANE',
    apiField: 'is_mane_select',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: false,
    isPinnable: true,
    position: 7,
    tooltip: null,
  },
  {
    id: 'dbsnp',
    name: 'dbSNP',
    apiField: 'rsnumber',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: false,
    isPinnable: true,
    position: 8,
    tooltip: null,
  },
  {
    id: 'omim',
    name: 'OMIM',
    apiField: 'omim_inheritance_code',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: false,
    isPinnable: true,
    position: 9,
    tooltip: 'MIM inheritance modes for the gene associated with the most deleterious consequence',
  },
  {
    id: 'hotspot',
    name: 'Hotspot',
    apiField: 'hotspot',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: true,
    isPinnable: true,
    position: 10,
    tooltip: 'Hotspot Cancer',
  },
  {
    id: 'tier',
    name: 'Tier',
    apiField: 'cmc_tier',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: true,
    isPinnable: true,
    position: 11,
    tooltip: 'CMC Tier. Mutation significance. 1 - high significance, 2 - medium significance, 3 - low significance, Other - No predicted significance (other mutations)',
  },
  {
    id: 'cmc',
    name: 'CMC',
    apiField: 'cmc_sample_mutated',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: true,
    isPinnable: true,
    position: 12,
    tooltip: 'Number of samples in COSMIC with this mutation followed by its ratio',
  },
  {
    id: 'clinvar',
    name: 'ClinVar',
    apiField: 'clinvar',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: false,
    isPinnable: true,
    position: 13,
    tooltip: null,
  },
  {
    id: 'my_network',
    name: 'My Network',
    apiField: 'interpretation_classification_counts',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: false,
    isPinnable: true,
    position: 14,
    tooltip: 'My Network interpretations',
  },
  {
    id: 'gnomad',
    name: 'gnomAD',
    apiField: 'gnomad_v3_af',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: true,
    isPinnable: true,
    position: 15,
    tooltip: 'gnomAD 4.1.0 Joint (Frequency)',
  },
  {
    id: 'freq_to',
    name: 'Freq. TO (WGS)',
    apiField: 'somatic_pf_to_wgs',
    isVisibleByDefault: false,
    pinByDefault: null,
    isSortable: true,
    isPinnable: true,
    position: 16,
    tooltip: 'Number of tumor-only genomes containing this variant and their frequency across this network. Only occurrences meeting the criterion ALT > 2 are considered for frequency calculation.',
  },
  {
    id: 'freq_to_wxs',
    name: 'Freq. TO (WXS)',
    apiField: 'somatic_pf_to_wxs',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: true,
    isPinnable: true,
    position: 17,
    tooltip: 'Number of tumor-only exomes containing this variant and their frequency across this network. Only occurrences meeting the criterion ALT > 2 are considered for frequency calculation.',
  },
  {
    id: 'freq_tn',
    name: 'Freq. TN (WGS)',
    apiField: 'somatic_pf_tn_wgs',
    isVisibleByDefault: false,
    pinByDefault: null,
    isSortable: true,
    isPinnable: true,
    position: 18,
    tooltip: 'Number of tumor-normal genomes containing this variant and their frequency across this network. Only occurrences meeting the criterion ALT > 2 are considered for frequency calculation.',
  },
  {
    id: 'freq_tn_wxs',
    name: 'Freq. TN (WXS)',
    apiField: 'somatic_pf_tn_wxs',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: true,
    isPinnable: true,
    position: 19,
    tooltip: 'Number of tumor-normal exomes containing this variant and their frequency across this network. Only occurrences meeting the criterion ALT > 2 are considered for frequency calculation.',
  },
  {
    id: 'freq_g',
    name: 'Freq. G (WGS)',
    apiField: 'germline_pf_wgs',
    isVisibleByDefault: false,
    pinByDefault: null,
    isSortable: true,
    isPinnable: true,
    position: 20,
    tooltip: 'Number of germline genomes containing this variant and their frequency across this network. Only occurrences with Filter = PASS and GQ ≥ 20 are taken into account for frequency calculation.',
  },
  {
    id: 'freq_g_wxs',
    name: 'Freq. G (WXS)',
    apiField: 'germline_pf_wxs',
    isVisibleByDefault: false,
    pinByDefault: null,
    isSortable: true,
    isPinnable: true,
    position: 21,
    tooltip: 'Number of germline exomes containing this variant and their frequency across this network. Only occurrences with Filter = PASS and GQ ≥ 20 are taken into account for frequency calculation.',
  },
  {
    id: 'sq',
    name: 'SQ',
    apiField: 'sq',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: true,
    isPinnable: true,
    position: 22,
    tooltip: 'Somatic Quality',
  },
  {
    id: 'aq',
    name: 'AQ',
    apiField: 'aq',
    isVisibleByDefault: true,
    pinByDefault: null,
    isSortable: true,
    isPinnable: true,
    position: 23,
    tooltip: 'Systematic noise score (AQ)',
  },
  {
    id: 'ad_ratio',
    name: 'AD Ratio',
    apiField: 'ad_ratio',
    isVisibleByDefault: false,
    pinByDefault: null,
    isSortable: true,
    isPinnable: true,
    position: 24,
    tooltip: 'Allele depth ratio ALT/(ALT+REF)',
  },
  {
    id: 'actions',
    name: '',
    apiField: '',
    isVisibleByDefault: true,
    pinByDefault: 'right',
    isSortable: false,
    isPinnable: true,
    position: 25,
    tooltip: null,
  },
];

type ContentCtx = { position: number; dataVariant: any; columnID: string; tableCell: (dataVariant: any) => string };
type ContentHandler = (ctx: ContentCtx) => void;

const defaultContentHandler: ContentHandler = ({ position, dataVariant, columnID }) => {
  cy.validateTableFirstRowContent(dataVariant[columnID], position);
};

const sharedContentHandlers: Record<string, ContentHandler> = {
  interpretation: ({ position }) => cy.validateTableFirstRowClass(CommonSelectors.interpretationIcon, position),
  dbsnp: ({ position, dataVariant }) => {
    if (dataVariant.dbsnp !== '-') {
      cy.validateTableFirstRowClass(CommonSelectors.anchorIcon, position);
    }
  },
  gene: ({ position, dataVariant }) => {
    cy.validateTableFirstRowContent(dataVariant.gene, position);
    cy.validateTableFirstRowClass(CommonSelectors.plusIcon, position);
  },
  type: ({ position, dataVariant }) => {
    cy.validateTableFirstRowContent(dataVariant.type, position);
    cy.validateTableFirstRowClass(CommonSelectors.tagBlank, position);
  },
  consequence: ({ position, dataVariant }) => {
    cy.validateTableFirstRowClass(dataVariant.consequenceImpact, position);
    cy.validateTableFirstRowContent(dataVariant.consequence, position);
  },
  mane: ({ position, dataVariant, tableCell }) => {
    cy.get(tableCell(dataVariant))
      .eq(position)
      .find(CommonSelectors.maneC)
      .should(dataVariant.maneC ? 'exist' : 'not.exist');
    cy.get(tableCell(dataVariant))
      .eq(position)
      .find(CommonSelectors.maneM)
      .should(dataVariant.maneM ? 'exist' : 'not.exist');
    cy.get(tableCell(dataVariant))
      .eq(position)
      .find(CommonSelectors.maneP)
      .should(dataVariant.maneP ? 'exist' : 'not.exist');
  },
  gnomad: ({ position, dataVariant }) => {
    cy.validateTableFirstRowContent(dataVariant.gnomad, position);
    cy.validateTableFirstRowClass(CommonSelectors.gnomadRedIcon, position);
  },
  cmc: ({ position, dataVariant }) => {
    if (dataVariant.cmc) {
      cy.validateTableFirstRowContent(dataVariant.cmc.sample_mutated, position);
      cy.validateTableFirstRowContent(dataVariant.cmc.sample_ratio, position);
    } else {
      cy.validateTableFirstRowContent(null, position);
    }
  },
  tier: ({ position, dataVariant }) => {
    cy.validateTableFirstRowContent(getTier(dataVariant.tier).display, position);
    cy.validateTableFirstRowClass(CommonSelectors.tag(getTier(dataVariant.tier).color), position);
  },
  actions: ({ position }) => {
    cy.validateTableFirstRowClass(CommonSelectors.anchorIcon, position);
    cy.validateTableFirstRowClass(CommonSelectors.actionButton, position);
  },
};

const germlineContentHandlers: Record<string, ContentHandler> = {
  ...sharedContentHandlers,
  omim: ({ position, dataVariant }) => {
    cy.validateTableFirstRowContent(dataVariant.omim.inheritance, position);
    cy.validateTableFirstRowClass(CommonSelectors.tagBlank, position);
  },
  clinvar: ({ position, dataVariant }) => {
    cy.validateTableFirstRowContent(getClass(dataVariant.clinvar_evidence.classification).abbrev, position);
    cy.validateTableFirstRowClass(CommonSelectors.tag(getClass(dataVariant.clinvar_evidence.classification).color), position);
  },
  acmg_exomiser: ({ position, dataVariant }) => {
    dataVariant.acmg_exomiser.forEach((value: string) => {
      cy.validateTableFirstRowContent(getClass(value).abbrev, position);
      cy.validateTableFirstRowClass(CommonSelectors.tag(getClass(value).color), position);
    });
  },
};

const somaticContentHandlers: Record<string, ContentHandler> = {
  ...sharedContentHandlers,
  hotspot: ({ position, dataVariant }) => {
    cy.validateTableFirstRowClass(dataVariant.hotspot ? CommonSelectors.hotspotOnIcon : CommonSelectors.hotspotOffIcon, position);
  },
  omim: ({ position, dataVariant }) => {
    dataVariant.omim.codes.forEach((code: string) => {
      cy.validateTableFirstRowContent(code, position);
    });
    cy.validateTableFirstRowClass(CommonSelectors.tagBlank, position);
  },
  clinvar: ({ position, dataVariant }) => {
    dataVariant.clinvar.forEach((value: string) => {
      cy.validateTableFirstRowContent(getClass(value).abbrev, position);
      cy.validateTableFirstRowClass(CommonSelectors.tag(getClass(value).color), position);
    });
  },
};

type SNVTableConfig = {
  tableColumns: typeof tableGermlineSNVColumns;
  selectors: { tab: string; toggle?: string };
  newTabLinkColumns: string[];
  contentHandlers: Record<string, ContentHandler>;
  linkResolver: (columnID: string, dataVariant: any) => string | undefined;
};

const tableCellSelector = (dataVariant: any) => `${CommonSelectors.tableRow()}:contains("${dataVariant.variant}") ${CommonSelectors.tableCellData}`;

const generateSNVTableActions = (config: SNVTableConfig) => {
  const { tableColumns, newTabLinkColumns } = config;
  return {
    /**
     * Click the specific button to change table paging
     * @param buttonName The button name to click (first | last | previous | next | select)
     */
    clickPaginationButton(buttonName: string) {
      cy.waitWhileLoad(60 * 1000);
      cy.get(CommonSelectors.paginationButton(buttonName)).should('be.enabled').clickAndWait({ force: true });
    },
    /**
     * Clicks the link in a specific table cell for a given variant and column.
     * @param dataVariant The variant object.
     * @param columnID The ID of the column.
     * @param onPlusIcon Click on the plus icon (default: false).
     */
    clickTableCellLink(dataVariant: any, columnID: string, onPlusIcon: boolean = false) {
      cy.then(() =>
        getColumnPosition(CommonSelectors.tableHead(), tableColumns, columnID).then(position => {
          if (position !== -1) {
            if (newTabLinkColumns.includes(columnID)) {
              cy.get(tableCellSelector(dataVariant)).eq(position).find(CommonSelectors.link).invoke('removeAttr', 'target').clickAndWait({ force: true });
            } else if (columnID === 'gene') {
              if (onPlusIcon) {
                cy.get(tableCellSelector(dataVariant)).eq(position).find(CommonSelectors.plusIcon).clickAndWait({ force: true });
              } else {
                cy.get(tableCellSelector(dataVariant)).eq(position).find(CommonSelectors.link).clickAndWait({ force: true });
              }
            } else if (columnID === 'variant') {
              cy.get(tableCellSelector(dataVariant)).eq(position).find(CommonSelectors.linkButton).clickAndWait({ force: true });
            } else {
              cy.get(tableCellSelector(dataVariant)).eq(position).find(CommonSelectors.link).clickAndWait({ force: true });
            }
          } else {
            cy.handleColumnNotFound(columnID);
          }
        })
      );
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
     * Shrink all columns in the table.
     */
    shrinkAllColumns() {
      cy.get(CommonSelectors.tableHeadCell()).invoke('css', 'width', '1px');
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
  const { tableColumns, contentHandlers, linkResolver } = config;
  return {
    /**
     * Checks that the drawer is displayed.
     * @param dataVariant The variant object.
     */
    shouldDrawerOpen(dataVariant: any) {
      cy.get(CommonSelectors.animateIn).contains(dataVariant.variant).should('exist');
    },
    /**
     * Checks that a specific column is displayed.
     * @param columnID The ID of the column to check.
     */
    shouldDisplayColumn(columnID: string) {
      cy.get(CommonSelectors.tableHead()).should($head => expect(hasVisibleText($head, getColumnName(tableColumns, columnID))).to.be.true);
    },
    /**
     * Checks that custom query is not implemented for this page.
     */
    shouldHaveCustomQuery() {
      cy.get(`${CommonSelectors.queryActive} ${CommonSelectors.saveIcon}`).should('not.exist');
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
     * @param dataVariant The variant object.
     * @param columnID The ID of the column to check.
     */
    shouldHaveSelectedQueryPill(dataVariant: any, columnID: string) {
      switch (columnID) {
        case 'gene':
          cy.validatePillSelectedQuery('Gene Symbol', [dataVariant[columnID].toLowerCase()]);
          break;
        default:
          cy.validatePillSelectedQuery(getColumnName(tableColumns, columnID), [dataVariant[columnID]]);
          break;
      }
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
            cy.get(tableCellSelector(dataVariant)).eq(position).find(CommonSelectors.link).should('have.attr', 'href', linkResolver(columnID, dataVariant));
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
     * Validates the default visibility of each column.
     */
    shouldMatchDefaultColumnVisibility() {
      tableColumns.forEach(column => {
        const expectedExist = column.isVisibleByDefault ? 'exist' : 'not.exist';
        if (column.name.startsWith('[')) {
          cy.get(CommonSelectors.tableHead()).find(column.name).should(expectedExist);
        } else {
          cy.get(CommonSelectors.tableHead()).should($head => expect(hasVisibleText($head, column.name, true)).to.eq(expectedExist === 'exist'));
        }
      });
    },
    /**
     * Validates the default pin state of each column.
     */
    shouldMatchDefaultPinnedColumns() {
      tableColumns.forEach(column => {
        cy.then(() =>
          getColumnPosition(CommonSelectors.tableHead(), tableColumns, column.id).then(position => {
            if (position !== -1) {
              cy.get(CommonSelectors.tableHeadCell())
                .eq(position)
                .shouldBePinned(column.pinByDefault as 'right' | 'left' | null);
            } else {
              cy.handleColumnNotFound(column.id);
            }
          })
        );
      });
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
     * @param dataCase The case object.
     * @param cohort On a somatic case, the sub-tab to open. Omit for germline, which has no cohort.
     */
    shouldRequestOnPageChange(dataCase: any, cohort?: 'TN' | 'TO') {
      cy.intercept('POST', '**/list', req => {
        expect(req.body.limit).to.deep.equal(30);
        expect(req.body.page_index).to.deep.equal(0);
        req.continue();
      }).as('listRequest1');
      cy.visitCaseVariantsPage(dataCase.case, dataCase.seq.seq_id, 'SNV', { cohort });
      cy.wait('@listRequest1');
      cy.waitWhileLoad(60 * 1000);

      cy.intercept('POST', '**/list', req => {
        expect(req.body.limit).to.deep.equal(30);
        expect(req.body.page_index).to.deep.equal(1);
        req.continue();
      }).as('listRequest2');
      actions.clickPaginationButton('next');
      cy.wait('@listRequest2');
      cy.waitWhileLoad(60 * 1000);

      cy.intercept('POST', '**/list', req => {
        expect(req.body.limit).to.deep.equal(30);
        expect(req.body.page_index).to.deep.equal(2);
        req.continue();
      }).as('listRequest3');
      actions.clickPaginationButton('next');
      cy.wait('@listRequest3');
      cy.waitWhileLoad(60 * 1000);

      cy.intercept('POST', '**/list', req => {
        expect(req.body.limit).to.deep.equal(30);
        expect(req.body.page_index).to.deep.equal(1);
        req.continue();
      }).as('listRequest4');
      actions.clickPaginationButton('previous');
      cy.wait('@listRequest4');
      cy.waitWhileLoad(60 * 1000);

      cy.intercept('POST', '**/list', req => {
        expect(req.body.limit).to.deep.equal(30);
        expect(req.body.page_index).to.deep.equal(0);
        req.continue();
      }).as('listRequest5');
      actions.clickPaginationButton('first');
      cy.wait('@listRequest5');
    },
    /**
     * Validates the sent request to api on sorting functionality of a column.
     * @param columnID The ID of the column to sort.
     */
    shouldRequestOnSort(columnID: string) {
      actions.showAllColumns();
      cy.intercept('POST', '**/list', req => {
        expect(req.body.sort).to.have.length(1);
        expect(req.body.sort).to.deep.include({ field: tableColumns.find(col => col.id === columnID)?.apiField, order: 'asc' });
      }).as('sortRequest');
      actions.sortColumn(columnID, false /*needIntercept*/);
      cy.wait('@sortRequest');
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
     * Validates that all columns are displayed in the correct order in the table.
     */
    shouldShowAllColumns() {
      tableColumns.forEach(column => {
        if (column.name.startsWith('[')) {
          cy.get(CommonSelectors.tableHeadCell()).eq(column.position).find(column.name).should('exist');
        } else {
          cy.get(CommonSelectors.tableHeadCell())
            .eq(column.position)
            .should($cell => expect(hasVisibleText($cell, column.name, true)).to.be.true);
        }
      });
    },
    /**
     * Validates the content of a specific column in the table for a given variant.
     * @param columnID The ID of the column to validate.
     * @param dataVariant The variant object containing the expected values.
     */
    shouldShowColumnContent(columnID: string, dataVariant: any) {
      getColumnPosition(CommonSelectors.tableHead(), tableColumns, columnID).then(position => {
        if (position !== -1) {
          const handler = contentHandlers[columnID] ?? defaultContentHandler;
          handler({ position, dataVariant, columnID, tableCell: tableCellSelector });
        } else {
          cy.handleColumnNotFound(columnID);
        }
      });
    },
    /**
     * Validates the tooltips on columns.
     */
    shouldShowColumnTooltips() {
      tableColumns.forEach(column => {
        cy.then(() =>
          getColumnPosition(CommonSelectors.tableHead(), tableColumns, column.id).then(position => {
            if (position !== -1) {
              actions.shrinkAllColumns();
              cy.get(CommonSelectors.tableHeadCell()).eq(position).shouldHaveTooltip(column);
            } else {
              cy.handleColumnNotFound(column.id);
            }
          })
        );
      });
    },
    /**
     * Validates that pinnable columns are correctly marked as pinnable.
     */
    shouldShowPinnableColumns() {
      tableColumns.forEach(column => {
        cy.then(() =>
          getColumnPosition(CommonSelectors.tableHead(), tableColumns, column.id).then(position => {
            if (position !== -1) {
              cy.get(CommonSelectors.tableHeadCell()).eq(position).shouldBePinnable(column.isPinnable);
            } else {
              cy.handleColumnNotFound(column.id);
            }
          })
        );
      });
    },
    /**
     * Validates that sortable columns are correctly marked as sortable.
     */
    shouldShowSortableColumns() {
      tableColumns.forEach(column => {
        cy.then(() =>
          getColumnPosition(CommonSelectors.tableHead(), tableColumns, column.id).then(position => {
            if (position !== -1) {
              cy.get(CommonSelectors.tableHeadCell()).eq(position).shouldBeSortable(column.isSortable);
            } else {
              cy.handleColumnNotFound(column.id);
            }
          })
        );
      });
    },
    /**
     * Validates the sorting functionality of a column with mocked request.
     * @param columnID The ID of the column to sort.
     * @param hasUniqueValues The data of the column to sort has unique values.
     * @param isReverseSorting The first sort of the column is Ascending (compare to Descending by default).
     */
    shouldSortColumn(columnID: string, hasUniqueValues: boolean, isReverseSorting: boolean) {
      actions.showAllColumns();
      cy.then(() =>
        getColumnPosition(CommonSelectors.tableHead(), tableColumns, columnID).then(position => {
          if (position !== -1) {
            actions.sortColumn(columnID);
            cy.get(CommonSelectors.tableRow())
              .eq(0)
              .find(CommonSelectors.tableCellData)
              .eq(position)
              .invoke('text')
              .then(biggestValue => {
                const biggest = biggestValue.trim();

                actions.sortColumn(columnID);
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
  };
};

const germlineConfig: SNVTableConfig = {
  tableColumns: tableGermlineSNVColumns,
  selectors: { tab: '[data-cy="variants-tab"]', toggle: '[data-cy="tabs-trigger-SNV"]' },
  newTabLinkColumns: ['freq', 'freq_wxs'],
  contentHandlers: germlineContentHandlers,
  linkResolver: (columnID, dataVariant) => getUrlLink(columnID, dataVariant),
};

const somaticConfig: SNVTableConfig = {
  tableColumns: tableSomaticSNVColumns,
  selectors: { tab: '[data-cy="variants-tab"]' },
  newTabLinkColumns: ['freq_to', 'freq_to_wxs', 'freq_tn', 'freq_tn_wxs', 'freq_g', 'freq_g_wxs'],
  contentHandlers: somaticContentHandlers,
  linkResolver: (columnID, dataVariant) => {
    switch (columnID) {
      case 'freq_to':
      case 'freq_to_wxs':
      case 'freq_tn':
      case 'freq_tn_wxs':
        return `/${Cypress.expose('api_tenant')}/variants/entity/${dataVariant.locus_id}?tab=patients&cases=OtherCases`;
      case 'freq_g':
      case 'freq_g_wxs':
        return `/${Cypress.expose('api_tenant')}/variants/entity/${dataVariant.locus_id}?tab=patients&cases=InterpretedCases`;
      default:
        return getUrlLink(columnID, dataVariant);
    }
  },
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
        /**
         * Validates that every list request sent on page load targets the task of the given cohort.
         * @param dataCase The case object.
         * @param cohort The cohort to open.
         */
        shouldRequestOnCohortTask(dataCase: any, cohort: 'TN' | 'TO') {
          const taskId = dataCase[`task_${cohort.toLowerCase()}`].task_id;
          cy.intercept('POST', '**/list', req => {
            expect(req.url).to.include(`/${dataCase.case}/${dataCase.seq.seq_id}/${taskId}/list`);
          }).as('cohortListRequest');
          cy.visitCaseVariantsPage(dataCase.case, dataCase.seq.seq_id, 'SNV', { cohort });
          cy.wait('@cohortListRequest');
        },
      },
    };
  })(),
};
