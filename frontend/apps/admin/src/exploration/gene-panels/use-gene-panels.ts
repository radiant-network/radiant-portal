import { useCallback, useMemo } from 'react';
import useSWR, { useSWRConfig } from 'swr';

import type { ApiError, GenePanelDetail, GenePanelHgncChange, GenePanelSummary, GenePanelVersionGene } from '@/api/api';
import { tenantGenePanelsKey } from '@/components/base/query-builder/hooks/use-tenant-gene-panels';
import { genePanelsApi } from '@/utils/api';

import { indexHgncChanges, type PanelVersionRef } from './gene-panels-utils';

const SWR_OPTIONS = { revalidateOnFocus: false, shouldRetryOnError: false };

const keyPrefix = (tenant: string) => `gene-panels-${tenant}/`;

const versionGenesKey = (tenant: string, { panelId, version }: PanelVersionRef) =>
  `${keyPrefix(tenant)}${panelId}/versions/${version}`;

async function fetchVersionGenes(tenant: string, { panelId, version }: PanelVersionRef) {
  if (version === 0) return [];
  const response = await genePanelsApi.getGenePanelVersionGenes(tenant, panelId, version);
  return response.data;
}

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

/** A version never changes: its genes are requested once. */
export function useGenePanelVersionGenes(tenant: string, ref?: PanelVersionRef) {
  return useSWR<GenePanelVersionGene[], ApiError>(
    ref ? versionGenesKey(tenant, ref) : null,
    () => fetchVersionGenes(tenant, ref!),
    { ...SWR_OPTIONS, revalidateIfStale: false },
  );
}

/** Genes of each version, in order. Only the ones not in the cache are requested. */
export function useComparedGenes(tenant: string, sets: PanelVersionRef[]) {
  const { cache, mutate } = useSWRConfig();

  const loadGenes = async (ref: PanelVersionRef) => {
    const key = versionGenesKey(tenant, ref);
    const cached = cache.get(key)?.data as GenePanelVersionGene[] | undefined;
    if (cached) return cached;
    const genes = await fetchVersionGenes(tenant, ref);
    await mutate(key, genes, { revalidate: false });
    return genes;
  };

  return useSWR<GenePanelVersionGene[][], ApiError>(
    `${keyPrefix(tenant)}compare/${sets.map(({ panelId, version }) => `${panelId}:${version}`).join(',')}`,
    () => Promise.all(sets.map(loadGenes)),
    { ...SWR_OPTIONS, revalidateIfStale: false },
  );
}

export function useGenePanelHgncChanges(tenant: string) {
  const { data } = useSWR<GenePanelHgncChange[], ApiError>(
    `${keyPrefix(tenant)}hgnc_changes`,
    () => genePanelsApi.listGenePanelHgncChanges(tenant).then(response => response.data),
    SWR_OPTIONS,
  );
  return useMemo(() => indexHgncChanges(data ?? []), [data]);
}

/** Reloads everything read about the panels, the panel names of the variant filters included. */
export function useRefreshGenePanels(tenant: string) {
  const { mutate } = useSWRConfig();

  return useCallback(
    () =>
      mutate(
        key =>
          typeof key === 'string' &&
          (key === tenantGenePanelsKey(tenant) ||
            (key.startsWith(keyPrefix(tenant)) && !/\/(versions|compare)\//.test(key))),
      ),
    [mutate, tenant],
  );
}
