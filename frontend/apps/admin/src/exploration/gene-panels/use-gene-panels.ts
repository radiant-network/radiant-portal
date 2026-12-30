import { useMemo } from 'react';
import useSWR from 'swr';

import type { ApiError, GenePanelDetail, GenePanelSummary, GenePanelVersionGene } from '@/api/api';
import { genePanelsApi } from '@/utils/api';

const SWR_OPTIONS = { revalidateOnFocus: false, shouldRetryOnError: false };

const keyPrefix = (tenant: string) => `gene-panels-${tenant}/`;

export function useGenePanels(tenant: string) {
  return useSWR<GenePanelSummary[], ApiError>(
    `${keyPrefix(tenant)}list`,
    () => genePanelsApi.listGenePanels(tenant).then(response => response.data),
    SWR_OPTIONS,
  );
}

/** Symbol of the searched gene in each panel whose current version contains it, by panel id. */
export function useGenePanelsOfGene(tenant: string, gene: string) {
  const { data } = useSWR<GenePanelSummary[], ApiError>(
    gene ? `${keyPrefix(tenant)}gene/${gene}` : null,
    () => genePanelsApi.listGenePanels(tenant, gene).then(response => response.data),
    SWR_OPTIONS,
  );
  return useMemo(() => new Map((data ?? []).map(panel => [panel.id, panel.matched_gene ?? gene])), [data, gene]);
}

export function useGenePanel(tenant: string, panelId: number) {
  return useSWR<GenePanelDetail, ApiError>(
    `${keyPrefix(tenant)}${panelId}`,
    () => genePanelsApi.getGenePanel(tenant, panelId).then(response => response.data),
    SWR_OPTIONS,
  );
}

/** A version never changes: its genes are requested once. A panel without version has none. */
export function useGenePanelVersionGenes(tenant: string, panelId: number, version: number) {
  return useSWR<GenePanelVersionGene[], ApiError>(
    version > 0 ? `${keyPrefix(tenant)}${panelId}/versions/${version}` : null,
    () => genePanelsApi.getGenePanelVersionGenes(tenant, panelId, version).then(response => response.data),
    { ...SWR_OPTIONS, revalidateIfStale: false },
  );
}
