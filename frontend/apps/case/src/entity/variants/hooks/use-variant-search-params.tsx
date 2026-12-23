import { useEffect } from 'react';
import { useSearchParams } from 'react-router';

import type { CaseEntity, TaskOccurrenceType } from '@/api/api';
import { CaseEntityTabs } from '@/components/cores/types/case-tabs';

/** URL param holding the active variants sub-tab, e.g. `variant_section=snv-to`. */
export const VARIANT_SECTION_PARAM = 'variant_section';

/** URL param of a gene symbol the variants table opens filtered on, e.g. `gene=BRCA1`. Read once, then removed. */
export const GENE_PARAM = 'gene';

/**
 * Utils function to setup default seqId value on load
 */
export function getDefaultSeqId(searchParamSeqId: string | null, caseEntity?: CaseEntity) {
  // only use sequencing experiments with variants
  const validSeqIds =
    caseEntity?.sequencing_experiments.filter(seqExp => seqExp.has_variants).map(seqExp => seqExp.seq_id) ?? [];

  let defaultSeqId = searchParamSeqId != null ? Number(searchParamSeqId) : -1;

  if (validSeqIds.length > 0 && !validSeqIds.includes(defaultSeqId)) {
    defaultSeqId = validSeqIds[0];
  }

  return defaultSeqId;
}

type UseVariantSearchParamsEffectProps = {
  seqId: number;
  setSeqId: (value: number) => void;
  caseEntity?: CaseEntity;
  tasks: TaskOccurrenceType[];
  isLoading: boolean;
  variantSection?: string;
};

/**
 * Loads & syncs the URL params (`seq_id`, `task_id`, `variant_section`) used to fetch the variants tab.
 * */
export function useVariantSearchParamsEffect({
  seqId,
  setSeqId,
  caseEntity,
  tasks,
  isLoading,
  variantSection,
}: UseVariantSearchParamsEffectProps) {
  const [searchParams, setSearchParams] = useSearchParams();

  // Derive the selected seqId from the case entity.
  useEffect(() => {
    const searchParamSeqId = Number(searchParams.get('seq_id'));
    const validSeqIds =
      caseEntity?.sequencing_experiments.filter(seqExp => seqExp.has_variants).map(seqExp => seqExp.seq_id) ?? [];

    if (validSeqIds.length > 0 && !validSeqIds.includes(searchParamSeqId)) {
      setSeqId(validSeqIds[0]);
    }
  }, [caseEntity]);

  // Write seq_id + task_id + variant_section together to avoid several effects racing on the URL.
  useEffect(() => {
    if (searchParams.get('tab') !== CaseEntityTabs.Variants) {
      return;
    }

    const next = new URLSearchParams(searchParams);
    next.set('seq_id', `${seqId}`);

    if (variantSection !== undefined) {
      next.set(VARIANT_SECTION_PARAM, variantSection);
    }

    // Only reconcile task_id once the task list has finished loading.
    if (!isLoading) {
      if (tasks.length === 0) {
        next.delete('task_id');
      } else {
        const validTaskIds = tasks.map(task => task.id);
        if (!validTaskIds.includes(Number(next.get('task_id')))) {
          next.set('task_id', `${tasks[0].id}`);
        }
      }
    }

    if (next.toString() !== searchParams.toString()) {
      setSearchParams(next, { replace: true });
    }
  }, [seqId, tasks, isLoading, variantSection, searchParams.get('tab')]);
}
