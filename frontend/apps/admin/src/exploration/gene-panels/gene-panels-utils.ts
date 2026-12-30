import type { GenePanelGene, GenePanelSummary } from '@/api/api';

import { MAX_CODE_LENGTH, normalize, toCodeCharset } from '../organizations/organizations-utils';

export const PANEL_CODE_PATTERN = /^[A-Z][A-Z0-9_-]*$/;

const DUPLICATE_SUFFIX = '_COPIE';

export type PanelNames = Pick<GenePanelSummary, 'name_en' | 'name_fr'>;

export type PanelVersionRef = {
  panelId: number;
  version: number;
};

export type GeneRef = Pick<GenePanelGene, 'ensembl_id' | 'symbol'>;

export function localizedPanelName(panel: PanelNames, language: string) {
  return (language === 'fr' && panel.name_fr) || panel.name_en;
}

export function toPanelCode(value: string) {
  return toCodeCharset(value).toUpperCase();
}

export function toDuplicateCode(code: string) {
  return `${toPanelCode(code).slice(0, MAX_CODE_LENGTH - DUPLICATE_SUFFIX.length)}${DUPLICATE_SUFFIX}`;
}

export function matchesPanel(panel: GenePanelSummary, search: string) {
  const term = normalize(search.trim());
  return [panel.code, panel.name_en, panel.name_fr ?? ''].some(value => normalize(value).includes(term));
}

export function matchesGene(gene: GeneRef, search: string) {
  const term = search.trim().toLowerCase();
  return gene.symbol.toLowerCase().includes(term) || gene.ensembl_id.toLowerCase().includes(term);
}

export function sortGenes<T extends GeneRef>(genes: T[]) {
  return [...genes].sort((a, b) => a.symbol.localeCompare(b.symbol) || a.ensembl_id.localeCompare(b.ensembl_id));
}
