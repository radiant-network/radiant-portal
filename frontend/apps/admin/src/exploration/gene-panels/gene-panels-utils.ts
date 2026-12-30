import type { GenePanelGene, GenePanelSummary } from '@/api/api';

import { normalize } from '../organizations/organizations-utils';

export type PanelNames = Pick<GenePanelSummary, 'name_en' | 'name_fr'>;

export type GeneRef = Pick<GenePanelGene, 'ensembl_id' | 'symbol'>;

export function localizedPanelName(panel: PanelNames, language: string) {
  return (language === 'fr' && panel.name_fr) || panel.name_en;
}

export function matchesPanel(panel: GenePanelSummary, search: string) {
  const term = normalize(search.trim());
  return [panel.code, panel.name_en, panel.name_fr ?? ''].some(value => normalize(value).includes(term));
}

export function matchesGene(gene: GeneRef, search: string) {
  const term = search.trim().toLowerCase();
  return gene.symbol.toLowerCase().includes(term) || gene.ensembl_id.toLowerCase().includes(term);
}
