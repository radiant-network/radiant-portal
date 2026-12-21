import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useSWRConfig } from 'swr';

import { type CaseEntity, type CaseSequencingExperiment, CaseTasksWithOccurrencesDataTypeEnum } from '@/api/api';
import { useConfig } from '@/components/cores/applications-config';
import { useI18n } from '@/components/hooks/i18n';
import { useOccurrenceTasks } from '@/components/hooks/use-occurrence-tasks';
import { useCaseIdFromParam, useTaskIdFromSearchParam } from '@/utils/helper';

import SequencingExperimentVariantFilters from './filters/sequencing-experiment-variant-filters';
import CNVProfileButton, { CNVProfileProvider } from './germline-occurrence/cnv-profile/cnv-profile-dialog';
import CNVTab from './germline-occurrence/cnv-tab';
import SNVTab from './germline-occurrence/snv-tab';
import {
  getDefaultSeqId,
  useVariantSearchParamsEffect,
  VARIANT_SECTION_PARAM,
} from './hooks/use-variant-search-params';

export enum GermlineVariantInterface {
  SNV = 'SNV',
  CNV = 'CNV',
}

export const GERMLINE_VARIANT_SECTIONS: Record<GermlineVariantInterface, string> = {
  [GermlineVariantInterface.SNV]: 'snv',
  [GermlineVariantInterface.CNV]: 'cnv',
};

function getInterfaceFromVariantSection(section: string | null) {
  return (Object.keys(GERMLINE_VARIANT_SECTIONS) as GermlineVariantInterface[]).find(
    key => GERMLINE_VARIANT_SECTIONS[key] === section,
  );
}

type VariantTabProps = {
  caseEntity?: CaseEntity;
  isLoading: boolean;
};

function GermlineVariantsTab({ caseEntity, isLoading }: VariantTabProps) {
  const { t } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const caseId = useCaseIdFromParam();
  const [patientSelected, setPatientSelected] = useState<CaseSequencingExperiment | undefined>(undefined);

  const [seqId, setSeqId] = useState<number>(getDefaultSeqId(searchParams.get('seq_id'), caseEntity));
  const seqExpVariants = caseEntity?.sequencing_experiments.filter(seqExp => seqExp.has_variants) ?? [];
  const selectedSeqExp = seqExpVariants.find(seqExp => seqExp.seq_id === seqId);
  const [activeInterface, setActiveInterface] = useState<GermlineVariantInterface>(
    getInterfaceFromVariantSection(searchParams.get(VARIANT_SECTION_PARAM)) ??
      (selectedSeqExp && !selectedSeqExp.has_snv && selectedSeqExp.has_cnv
        ? GermlineVariantInterface.CNV
        : GermlineVariantInterface.SNV),
  );

  useEffect(() => {
    if (!selectedSeqExp) return;
    if (activeInterface === GermlineVariantInterface.SNV && !selectedSeqExp.has_snv && selectedSeqExp.has_cnv) {
      setActiveInterface(GermlineVariantInterface.CNV);
    } else if (activeInterface === GermlineVariantInterface.CNV && !selectedSeqExp.has_cnv && selectedSeqExp.has_snv) {
      setActiveInterface(GermlineVariantInterface.SNV);
    }
  }, [activeInterface, selectedSeqExp]);

  const dataType =
    activeInterface === GermlineVariantInterface.CNV
      ? CaseTasksWithOccurrencesDataTypeEnum.GermlineCnv
      : CaseTasksWithOccurrencesDataTypeEnum.GermlineSnv;
  const { tasks, isLoading: isTasksLoading } = useOccurrenceTasks(caseId, seqId, dataType);
  const selectedTaskId = useTaskIdFromSearchParam();

  const handlechange = useCallback(
    (value: number) => {
      setSeqId(value);
      setPatientSelected(seqExpVariants.find(seqExp => seqExp.seq_id === value));
    },
    [seqExpVariants],
  );

  // Reloads the CNV table, whose list and count are keyed by its app id, after a change in the profile.
  const { mutate } = useSWRConfig();
  const cnvAppId = useConfig().germline_cnv_occurrence.app_id;
  const refreshCNVTable = useCallback(
    () =>
      mutate(
        key => typeof key === 'object' && key !== null && 'id' in key && String(key.id).startsWith(`${cnvAppId}:`),
      ),
    [mutate, cnvAppId],
  );

  const handleTaskChange = useCallback(
    (value: number) => {
      searchParams.set('task_id', `${value}`);
      setSearchParams(searchParams, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  useVariantSearchParamsEffect({
    seqId,
    setSeqId,
    caseEntity,
    tasks,
    isLoading: isTasksLoading,
    variantSection: GERMLINE_VARIANT_SECTIONS[activeInterface],
  });

  return (
    <CNVProfileProvider
      caseId={caseId}
      seqId={seqId}
      taskId={selectedTaskId}
      experimentalStrategy={selectedSeqExp?.experimental_strategy_code}
      sampleId={selectedSeqExp?.sample_submitter_id}
      onOccurrenceChange={refreshCNVTable}
    >
      <div className="bg-background flex flex-col">
        <SequencingExperimentVariantFilters
          isLoading={isLoading}
          sequencingExperiments={seqExpVariants}
          selectedSeqId={seqId}
          options={[
            {
              value: GermlineVariantInterface.SNV,
              disabled: selectedSeqExp ? !selectedSeqExp.has_snv : false,
              tooltip:
                selectedSeqExp && !selectedSeqExp.has_snv
                  ? t('case_entity.variants.filters.no_snv_tooltip')
                  : undefined,
            },
            {
              value: GermlineVariantInterface.CNV,
              disabled: selectedSeqExp ? !selectedSeqExp.has_cnv : false,
              tooltip:
                selectedSeqExp && !selectedSeqExp.has_cnv
                  ? t('case_entity.variants.filters.no_cnv_tooltip')
                  : undefined,
            },
          ]}
          handleChange={handlechange}
          activeInterface={activeInterface}
          onActiveInterfaceChange={value => {
            setActiveInterface(value as GermlineVariantInterface);
          }}
          tasks={tasks}
          selectedTaskId={selectedTaskId}
          onTaskChange={handleTaskChange}
          actions={activeInterface === GermlineVariantInterface.CNV && <CNVProfileButton />}
        />
        {activeInterface == GermlineVariantInterface.SNV && (
          <SNVTab seqId={seqId} patientSelected={patientSelected} caseEntity={caseEntity} />
        )}
        {activeInterface == GermlineVariantInterface.CNV && <CNVTab seqId={seqId} caseEntity={caseEntity} />}
      </div>
    </CNVProfileProvider>
  );
}

export default GermlineVariantsTab;
