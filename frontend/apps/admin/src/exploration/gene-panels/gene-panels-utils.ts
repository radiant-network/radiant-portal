import type { GenePanelGene, GenePanelHgncChange, GenePanelSummary } from '@/api/api';

import { MAX_CODE_LENGTH, normalize, toCodeCharset } from '../organizations/organizations-utils';

export const PANEL_CODE_PATTERN = /^[A-Z][A-Z0-9_-]*$/;

/** From this number of removed genes, the publication warns that the list may be incomplete. */
export const REMOVED_GENES_WARNING = 10;

const DUPLICATE_SUFFIX = '_COPIE';

export type PanelNames = Pick<GenePanelSummary, 'name_en' | 'name_fr'>;

export type PanelVersionRef = {
  panelId: number;
  version: number;
};

export type GeneRef = Pick<GenePanelGene, 'ensembl_id' | 'symbol'>;

/** Unsaved edition of a gene list, relative to the current version. */
export type GeneChanges = {
  added: GeneRef[];
  removedIds: string[];
};

export const NO_CHANGES: GeneChanges = { added: [], removedIds: [] };

export type ComparedGene = GeneRef & {
  presence: boolean[];
  count: number;
};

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

/** Genes added to and removed from `current`, and the resulting list. A change that `current` already holds is left out. */
export function applyChanges<T extends GeneRef>(current: T[], changes: GeneChanges) {
  const currentIds = new Set(current.map(gene => gene.ensembl_id));
  const removedIds = new Set(changes.removedIds);
  const added = changes.added.filter(gene => !currentIds.has(gene.ensembl_id));
  const removed = current.filter(gene => removedIds.has(gene.ensembl_id));
  const kept = current.filter(gene => !removedIds.has(gene.ensembl_id));
  return { added: sortGenes(added), removed: sortGenes(removed), genes: sortGenes<GeneRef>([...kept, ...added]) };
}

export function addGenes(current: GeneRef[], changes: GeneChanges, genes: GeneRef[]) {
  const listedIds = new Set(applyChanges(current, changes).genes.map(gene => gene.ensembl_id));
  const newGenes = genes.filter(gene => !listedIds.has(gene.ensembl_id));
  const newIds = new Set(newGenes.map(gene => gene.ensembl_id));
  const restoredIds = new Set(changes.removedIds.filter(id => newIds.has(id)));
  return {
    changes: {
      added: [...changes.added, ...newGenes.filter(gene => !restoredIds.has(gene.ensembl_id))],
      removedIds: changes.removedIds.filter(id => !restoredIds.has(id)),
    },
    addedCount: newGenes.length,
  };
}

export function removeGenes(changes: GeneChanges, ids: string[]): GeneChanges {
  const addedIds = new Set(changes.added.map(gene => gene.ensembl_id));
  const removedIds = new Set(ids);
  return {
    added: changes.added.filter(gene => !removedIds.has(gene.ensembl_id)),
    removedIds: [...changes.removedIds, ...ids.filter(id => !addedIds.has(id))],
  };
}

/** One row per gene of any of the lists, with the lists that contain it. */
export function compareGenes(lists: GeneRef[][]): ComparedGene[] {
  const rows = new Map<string, ComparedGene>();
  lists.forEach((genes, index) =>
    genes.forEach(({ ensembl_id, symbol }) => {
      const row = rows.get(ensembl_id) ?? { ensembl_id, symbol, presence: lists.map(() => false), count: 0 };
      if (!row.presence[index]) row.count += 1;
      row.presence[index] = true;
      rows.set(ensembl_id, row);
    }),
  );
  return sortGenes([...rows.values()]);
}

/** Checks or unchecks a version of a panel, keeping the versions of a panel side by side in ascending order. */
export function toggleComparedVersion(sets: PanelVersionRef[], { panelId, version }: PanelVersionRef) {
  const versions = sets.filter(set => set.panelId === panelId).map(set => set.version);
  const nextVersions = versions.includes(version)
    ? versions.filter(candidate => candidate !== version)
    : [...versions, version].sort((a, b) => a - b);
  const position = versions.length > 0 ? sets.findIndex(set => set.panelId === panelId) : sets.length;
  const others = sets.filter(set => set.panelId !== panelId);
  return [
    ...others.slice(0, position),
    ...nextVersions.map(next => ({ panelId, version: next })),
    ...others.slice(position),
  ];
}

const hgncKey = (gene: GeneRef) => `${gene.ensembl_id}/${gene.symbol}`;

export type HgncChanges = {
  ofGene: (gene: GeneRef) => GenePanelHgncChange | undefined;
  countOfPanel: (panelId: number) => number;
};

export function indexHgncChanges(changes: GenePanelHgncChange[]): HgncChanges {
  const byGene = new Map(changes.map(change => [hgncKey(change), change]));
  const counts = new Map<number, number>();
  changes.flatMap(change => change.panel_ids).forEach(id => counts.set(id, (counts.get(id) ?? 0) + 1));
  return { ofGene: gene => byGene.get(hgncKey(gene)), countOfPanel: panelId => counts.get(panelId) ?? 0 };
}
