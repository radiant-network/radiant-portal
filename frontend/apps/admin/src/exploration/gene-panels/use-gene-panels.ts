import { useCallback, useMemo } from 'react';
import useSWR, { useSWRConfig } from 'swr';

import type { ApiError, GenePanelDetail, GenePanelSummary, GenePanelVersionGene } from '@/api/api';
import { tenantGenePanelsKey } from '@/components/base/query-builder/hooks/use-tenant-gene-panels';
import { genePanelsApi } from '@/utils/api';

import type { PanelVersionRef } from './gene-panels-utils';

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

/** Reloads everything read about the panels, the panel names of the variant filters included. */
export function useRefreshGenePanels(tenant: string) {
  const { mutate } = useSWRConfig();

  return useCallback(
    () =>
      mutate(
        key =>
          typeof key === 'string' &&
          (key === tenantGenePanelsKey(tenant) || (key.startsWith(keyPrefix(tenant)) && !key.includes('/versions/'))),
      ),
    [mutate, tenant],
  );
}
