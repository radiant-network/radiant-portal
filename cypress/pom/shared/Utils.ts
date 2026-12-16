/// <reference types="cypress"/>
import { CommonSelectors } from './Selectors';
import { CommonTexts } from './Texts';

/**
 * Constant represents one minute
 */
export const oneMinute = 60 * 1000;

const escapeRegExp = (str: string) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Builds a RegExp that matches either the English or French text from CommonTexts.
 * Special RegExp characters are automatically escaped.
 * @param commonTextsId The identifier key in CommonTexts (e.g., 'loginContent').
 * @returns A RegExp matching either EN or FR text exactly.
 */
export const buildBilingualRegExp = (commonTextsId: string): RegExp => {
  const keyOfCommonTextsId = commonTextsId as keyof typeof CommonTexts.en;

  const enValue = CommonTexts.en[keyOfCommonTextsId];
  const frValue = CommonTexts.fr[keyOfCommonTextsId];

  if (typeof enValue !== 'string' || typeof frValue !== 'string') {
    throw new Error(`buildBilingualRegExp supports only string values. Key: ${commonTextsId}`);
  }

  return new RegExp(`^(${escapeRegExp(enValue)}|${escapeRegExp(frValue)})$`);
};

/**
 * Builds a RegExp that matches the text exactly (e.g., 'Cypress_F1' does not match 'Cypress_F1 COPY').
 * Special RegExp characters are automatically escaped.
 * @param text The text to match.
 * @returns A RegExp matching the text exactly.
 */
export const buildExactRegExp = (text: string): RegExp => new RegExp(`^${escapeRegExp(text)}$`);

/**
 * Resolves a facet configuration from its section name and facet id.
 * @param tableFacets The facets configuration of the zone (e.g., tableSNVFacets).
 * @param section The section name (e.g., 'Variant', 'Gene', 'Pathogenicity').
 * @param facet The facet id (e.g., 'chromosome', 'variant_type').
 * @throws Error if the section or facet is not found in the configuration.
 */
export const findFacetData = (tableFacets: any[], section: string, facet: string) => {
  const facetData = findSectionData(tableFacets, section).facets.find((f: any) => f.id === facet);

  if (!facetData) {
    throw new Error(`Facet "${facet}" not found in tableFacets section ${section}`);
  }
  return facetData;
};

/**
 * Resolves a facet section from its name.
 * Shared by the facet POM validations and the facet API tests (e.g., api/Occurrences/.../Count).
 * @param tableFacets The facets configuration of the zone (e.g., tableSNVFacets).
 * @param section The section name (e.g., 'Variant', 'Gene', 'Pathogenicity').
 * @throws Error if the section is not found in the configuration.
 */
export const findSectionData = <T extends { section: string; facets: unknown[] }>(tableFacets: T[], section: string): T => {
  const sectionData = tableFacets.find(s => s.section === section);

  if (!sectionData) {
    throw new Error(`Section "${section}" not found in tableFacets`);
  }
  return sectionData;
};

/**
 * Gets the column name from a columns array by column ID.
 * @param columns The array of column objects.
 * @param columnID The ID of the column.
 * @returns The column name, or 'undefined' if not found.
 */
const getColumnName = (columns: any, columnID: string) => {
  const columnName: string | undefined = columns.find((col: { id: string }) => col.id === columnID)?.name;
  return columnName !== undefined ? columnName : 'undefined';
};

/**
 * Gets the position (index) of a column in the application table by column ID.
 * @param tableHead The table head.
 * @param columns The array of column objects.
 * @param columnID The ID of the column.
 * @returns A Cypress chain containing the column position (0-based) or -1 if not found
 */
export const getColumnPosition = (tableHead: string, columns: any, columnID: string) => {
  const columnName = getColumnName(columns, columnID);
  return cy.get(`${tableHead} ${CommonSelectors.tableCellHead}`).then($cells => {
    $cells.css('width', '125px'); // Widen columns for full name access
    let position;
    if (columnName.startsWith('[')) {
      position = Array.from($cells).findIndex($cell => {
        return Cypress.$($cell).find(columnName).length > 0;
      });
    } else if (columnName == '') {
      position = columns.find((col: { id: string }) => col.id === columnID)?.position;
    } else {
      position = Array.from($cells).findIndex($cell => getVisibleText($cell).match(stringToRegExp(columnName, true)));
    }

    return position;
  });
};

/**
 * Returns the text content of an element without its screen-reader-only copies (`.sr-only`), such as a tooltip exposed to screen readers.
 * @param el The element.
 * @returns The text content shown on screen.
 */
const getVisibleText = (el: Element): string => {
  if (el.closest('.sr-only')) {
    return '';
  }
  const clone = el.cloneNode(true) as Element;
  clone.querySelectorAll('.sr-only').forEach(srOnly => srOnly.remove());
  return clone.textContent || '';
};

/**
 * Returns the current date and time as formatted strings.
 * @returns An object containing:
 *  - strDate: the date in YYYYMMDD format
 *  - strTime: the time in HHMM format
 */
export const getDateTime = () => {
  const date = new Date();
  const joinWithPadding = (l: number[]) => l.reduce((xs, x) => xs + `${x}`.padStart(2, '0'), '');
  const strDate = joinWithPadding([date.getFullYear(), date.getMonth() + 1, date.getDate()]);
  const strTime = joinWithPadding([date.getHours(), date.getMinutes()]);

  return { strDate, strTime };
};

/**
 * Resolves a saved filter name to its UUID by reading the matching list item's
 * `data-cy` attribute in the manage-filters modal. The modal must be open.
 * @param name The saved filter name to look up.
 * @returns A Cypress chain yielding the UUID of the matching saved filter.
 */
export function getFilterIdByName(name: string): Cypress.Chainable<string> {
  return cy
    .get(`${CommonSelectors.modal} [data-cy^="list-item-action-"]`)
    .filter(`:contains("${name}")`)
    .invoke('attr', 'data-cy')
    .then(dataCy => (dataCy as string).replace('list-item-action-', ''));
}

/**
 * Returns the URL for a given columnID and data object.
 * @param columnID The column identifier (e.g., 'cmc').
 * @param data The data object containing the necessary fields.
 * @returns The constructed URL as a string, or undefined if not applicable.
 */
export const getUrlLink = (columnID: string, data: any): string | undefined => {
  switch (columnID) {
    case 'cmc':
      return data.cmc_id ? `https://cancer.sanger.ac.uk/cosmic/mutation/overview?genome=37&id=${data.cmc_id}` : undefined;
    default:
      return undefined;
  }
};

/**
 * Checks if the current environment is a FERLEASE environment.
 * Determines this by checking if CYPRESS_BASE_URL contains 'sjra-', 'clin-', 'rad-'.
 * @returns True if running in a FERLEASE environment, false otherwise.
 */
export const isFerlease = (): boolean => {
  const url = process.env.CYPRESS_BASE_URL !== undefined ? process.env.CYPRESS_BASE_URL : '';
  return url.includes('sjra-') || url.includes('clin-') || url.includes('rad-');
};

/**
 * Converts a string to a RegExp.
 * Optionally adds ^ and $ to match the whole string.
 * @param str The string to convert.
 * @param exact If true, adds ^ and $ to the pattern (default: false).
 * @returns The constructed RegExp.
 */
const stringToRegExp = (str: string, exact: boolean = false): RegExp => {
  const replacedStr = str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regexpStr = exact ? `^${replacedStr}$` : replacedStr;
  return new RegExp(regexpStr);
};
