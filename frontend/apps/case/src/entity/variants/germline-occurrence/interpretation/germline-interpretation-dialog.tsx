import { type ReactNode, useCallback, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { SquarePen } from 'lucide-react';
import { toast } from 'sonner';
import useSWRMutation from 'swr/mutation';

import type {
  CaseEntity,
  CaseSequencingExperiment,
  ExpandedGermlineSNVOccurrence,
  InterpretationGermline,
} from '@/api/api';
import { alertDialog } from '@/components/base/dialog/alert-dialog-store';
import { Button } from '@/components/base/shadcn/button';
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/base/shadcn/dialog';
import {
  ClinicalAssociationCard,
  GeneCard,
  PredictionCard,
} from '@/components/base/slider/slider-variant-details-card';
import { Spinner } from '@/components/base/spinner';
import { useI18n } from '@/components/hooks/i18n';
import { useTenant } from '@/components/hooks/use-tenant';
import { caseApi, interpretationApi, occurrencesApi } from '@/utils/api';
import { useCaseIdFromParam, useSeqIdFromSearchParam } from '@/utils/helper';

import { SELECTED_VARIANT_PARAM } from '../../constants';
import InterpretationVariantHeader from '../../interpretation/header';
import InterpretationLastUpdatedBanner from '../../interpretation/last-updated-banner';
import type { Interpretation, InterpretationDialogMode, InterpretationFormRef } from '../../interpretation/types';
import { useCaseVariantPermissions } from '../../use-case-variant-permissions';

import GermlineInterpretationForm from './germline-interpretation-form';
import GermlineInterpretationView from './germline-interpretation-view';

type GermlineInterpretationDialogProps = {
  locusId: string;
  taskId: number;
  transcriptId?: string;
  patientId?: number;
  handleSaveCallback?: () => void;
  renderTrigger: (handleOpen: () => void) => ReactNode;
  mode?: InterpretationDialogMode;
};

type CaseEntityInput = {
  key: string;
  caseId: number;
};

type InterpretationGermlineInput = {
  caseId: string;
  seqId: string;
  locusId: string;
  transcriptId: string;
};

type ExpandGermlineInput = {
  caseId: number;
  seqId: number;
  taskId: number;
  locusId: string;
};

type GermlineInterpretationFormInput = {
  caseId: string;
  seqId: string;
  locusId: string;
  transcriptId: string;
  interpretationGermline: InterpretationGermline;
};

async function fetchCaseEntity(_url: string, { arg }: { arg: CaseEntityInput }, tenant: string) {
  const response = await caseApi.caseEntity(tenant, arg.caseId);
  return response.data;
}

async function fetchInterpretationGermline(
  _url: string,
  { arg }: { arg: InterpretationGermlineInput },
  tenant: string,
) {
  const response = await interpretationApi.getInterpretationGermline(
    tenant,
    arg.caseId,
    arg.seqId,
    arg.locusId,
    arg.transcriptId,
  );
  return response.data;
}

async function fetchExpandedGermlineSNVOccurrence(_url: string, { arg }: { arg: ExpandGermlineInput }, tenant: string) {
  const response = await occurrencesApi.getExpandedGermlineSNVOccurrence(
    tenant,
    arg.caseId,
    arg.seqId,
    arg.taskId,
    arg.locusId,
  );
  return response.data;
}

async function saveGermlineInterpretation(
  _url: string,
  { arg }: { arg: GermlineInterpretationFormInput },
  tenant: string,
) {
  const response = await interpretationApi.postInterpretationGermline(
    tenant,
    arg.caseId,
    arg.seqId,
    arg.locusId,
    arg.transcriptId,
    arg.interpretationGermline,
  );
  return response.data;
}

function GermlineInterpretationDialog({
  locusId,
  taskId,
  transcriptId,
  patientId,
  handleSaveCallback,
  renderTrigger,
  mode = 'edit',
}: GermlineInterpretationDialogProps) {
  const { t } = useI18n();
  const { tenant } = useTenant();
  const { canInterpret } = useCaseVariantPermissions();
  const [searchParams, setSearchParams] = useSearchParams();
  const [open, setOpen] = useState(false);
  const [isReadOnly, setIsReadOnly] = useState(mode === 'view');
  const [isDirty, setIsDirty] = useState(false);
  const germlineFormRef = useRef<InterpretationFormRef>(null);
  const caseId = useCaseIdFromParam();
  const seqId = useSeqIdFromSearchParam();

  const caseEntity = useSWRMutation<CaseEntity, any, string, CaseEntityInput>('case-entity', (url, opts) =>
    fetchCaseEntity(url, opts, tenant),
  );

  const occurrenceExpand = useSWRMutation<ExpandedGermlineSNVOccurrence, any, string, ExpandGermlineInput>(
    `form-somatic-expand-${caseId}-${locusId}-${seqId}`,
    (url, opts) => fetchExpandedGermlineSNVOccurrence(url, opts, tenant),
  );

  const interpretation = useSWRMutation<Interpretation, any, string, InterpretationGermlineInput>(
    `form-somatic-interpretation-${seqId}-${locusId}-${transcriptId}`,
    (url, opts) => fetchInterpretationGermline(url, opts, tenant),
  );

  const fetchInterpretation = () =>
    interpretation.trigger({
      caseId: caseId.toString(),
      seqId: seqId.toString(),
      locusId,
      transcriptId: transcriptId ?? '',
    });

  const saveInterpretation = useSWRMutation<InterpretationGermline, any, string, GermlineInterpretationFormInput>(
    `save-germline-interpretation-${seqId}-${locusId}-${transcriptId}`,
    (url, opts) => saveGermlineInterpretation(url, opts, tenant),
    {
      onSuccess: () => {
        if (mode === 'view') {
          setIsReadOnly(true);
          setIsDirty(false);
          fetchInterpretation();
        } else {
          setOpen(false);
        }
        handleSaveCallback && handleSaveCallback();

        if (mode === 'create') {
          toast.success(t('variant.interpretation_form.notification.success.title'), {
            action: {
              label: t('variant.interpretation_form.notification.success.button'),
              onClick: () => {
                searchParams.set(SELECTED_VARIANT_PARAM, locusId);
                setSearchParams(searchParams);
              },
            },
            closeButton: true,
          });
          return;
        }
        toast.success(t('variant.interpretation_form.notification.success.title'));
      },
      onError: () => {
        setOpen(false);
        toast.error(t('variant.interpretation_form.notification.error.title'), {
          description: t('variant.interpretation_form.notification.error.text'),
          closeButton: true,
        });
      },
    },
  );

  const relationshipToProband = useMemo(
    () =>
      caseEntity.data?.sequencing_experiments.find((caseSeqEx: CaseSequencingExperiment) => caseSeqEx.seq_id === seqId)
        ?.relationship_to_proband,
    [caseEntity.data],
  );

  const isLoading = useMemo(
    () => interpretation.isMutating || occurrenceExpand?.isMutating,
    [interpretation.isMutating, occurrenceExpand?.isMutating],
  );

  const handleSave = useCallback(() => {
    germlineFormRef.current?.submit();
  }, [germlineFormRef]);

  const handleCancelEdit = () => {
    setIsDirty(false);
    setIsReadOnly(true);
  };

  const handleOpen = () => {
    setOpen(true);
    setIsReadOnly(mode === 'view');
    caseEntity.trigger({ key: 'case-entity', caseId });
    fetchInterpretation();
    occurrenceExpand.trigger({
      caseId,
      seqId,
      taskId,
      locusId,
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {renderTrigger(handleOpen)}
      <DialogContent
        size="lg"
        onEscapeKeyDown={e => {
          if (!isReadOnly) e.preventDefault();
        }}
        onInteractOutside={e => {
          if ((e.target as Element | null)?.closest('[role="alertdialog"]')) e.preventDefault();
        }}
        variant="stickyBoth"
        className="overflow-hidden flex flex-col"
      >
        <DialogHeader>
          <DialogTitle>
            <InterpretationVariantHeader
              case_type={caseEntity.data?.case_type}
              patientId={patientId}
              locus_id={occurrenceExpand?.data?.locus_id}
              hgvsg={occurrenceExpand?.data?.hgvsg}
              relationship_to_proband={relationshipToProband}
              seqId={seqId}
            />
          </DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <DialogBody className="flex items-center justify-center">
            <Spinner size={32} />
          </DialogBody>
        ) : (
          <>
            <DialogBody className="flex-1 min-h-0 overflow-y-auto space-y-6 max-h-none">
              <div className="grid gap-6 grid-cols-12">
                <div className="rounded-sm col-span-7 border bg-muted-subdued overflow-hidden">
                  <InterpretationLastUpdatedBanner
                    updated_by_name={interpretation.data?.updated_by_name}
                    updated_at={interpretation.data?.updated_at}
                  />
                  <div className="p-6">
                    {isReadOnly ? (
                      <GermlineInterpretationView interpretation={interpretation.data} />
                    ) : (
                      <GermlineInterpretationForm
                        ref={germlineFormRef}
                        interpretation={interpretation.data}
                        saveInterpretation={interpretation =>
                          saveInterpretation.trigger({
                            caseId: caseId.toString(),
                            seqId: seqId.toString(),
                            locusId,
                            transcriptId: transcriptId ?? '',
                            interpretationGermline: interpretation,
                          })
                        }
                        onDirtyChange={setIsDirty}
                      />
                    )}
                  </div>
                </div>
                <div className="col-span-5 flex flex-col gap-3">
                  <GeneCard
                    symbol={occurrenceExpand?.data?.symbol}
                    aa_change={occurrenceExpand?.data?.aa_change}
                    ensembl_gene_id={occurrenceExpand?.data?.ensembl_gene_id}
                    vep_impact={occurrenceExpand?.data?.vep_impact}
                    picked_consequences={occurrenceExpand?.data?.picked_consequences}
                    dna_change={occurrenceExpand?.data?.dna_change}
                    transcript_id={occurrenceExpand?.data?.transcript_id}
                    is_mane_select={occurrenceExpand?.data?.is_mane_select}
                    is_canonical={occurrenceExpand?.data?.is_canonical}
                    exon_rank={occurrenceExpand?.data?.exon_rank}
                    exon_total={occurrenceExpand?.data?.exon_total}
                    rsnumber={occurrenceExpand?.data?.rsnumber}
                  />
                  <PredictionCard
                    type="germline"
                    germline_pc_wgs_affected={occurrenceExpand?.data?.germline_pc_wgs_affected}
                    germline_pn_wgs_affected={occurrenceExpand?.data?.germline_pn_wgs_affected}
                    germline_pf_wgs_affected={occurrenceExpand?.data?.germline_pf_wgs_affected}
                    germline_pc_wgs_not_affected={occurrenceExpand?.data?.germline_pc_wgs_not_affected}
                    germline_pn_wgs_not_affected={occurrenceExpand?.data?.germline_pn_wgs_not_affected}
                    germline_pf_wgs_not_affected={occurrenceExpand?.data?.germline_pf_wgs_not_affected}
                    germline_pc_wxs_affected={occurrenceExpand?.data?.germline_pc_wxs_affected}
                    germline_pn_wxs_affected={occurrenceExpand?.data?.germline_pn_wxs_affected}
                    germline_pf_wxs_affected={occurrenceExpand?.data?.germline_pf_wxs_affected}
                    germline_pc_wxs_not_affected={occurrenceExpand?.data?.germline_pc_wxs_not_affected}
                    germline_pn_wxs_not_affected={occurrenceExpand?.data?.germline_pn_wxs_not_affected}
                    germline_pf_wxs_not_affected={occurrenceExpand?.data?.germline_pf_wxs_not_affected}
                    cadd_phred={occurrenceExpand?.data?.cadd_phred}
                    cadd_score={occurrenceExpand?.data?.cadd_score}
                    dann_score={occurrenceExpand?.data?.dann_score}
                    lrt_pred={occurrenceExpand?.data?.lrt_pred}
                    lrt_score={occurrenceExpand?.data?.lrt_score}
                    sift_pred={occurrenceExpand?.data?.sift_pred}
                    sift_score={occurrenceExpand?.data?.sift_score}
                    fathmm_pred={occurrenceExpand?.data?.fathmm_pred}
                    fathmm_score={occurrenceExpand?.data?.fathmm_score}
                    revel_score={occurrenceExpand?.data?.revel_score}
                    polyphen2_hvar_pred={occurrenceExpand?.data?.polyphen2_hvar_pred}
                    polyphen2_hvar_score={occurrenceExpand?.data?.polyphen2_hvar_score}
                    clinvar={occurrenceExpand?.data?.clinvar}
                    exomiser_acmg_classification_counts={occurrenceExpand?.data?.exomiser_acmg_classification_counts}
                    interpretation_classification_counts={occurrenceExpand?.data?.interpretation_classification_counts}
                    gnomad_pli={occurrenceExpand?.data?.gnomad_pli}
                    gnomad_loeuf={occurrenceExpand?.data?.gnomad_loeuf}
                    ensembl_gene_id={occurrenceExpand?.data?.ensembl_gene_id}
                    spliceai_type={occurrenceExpand?.data?.spliceai_type}
                    spliceai_ds={occurrenceExpand?.data?.spliceai_ds}
                    hgvsg={occurrenceExpand?.data?.hgvsg}
                    gnomad_v3_af={occurrenceExpand?.data?.gnomad_v3_af}
                    locus={occurrenceExpand?.data?.locus}
                    locusId={locusId}
                  />
                  <ClinicalAssociationCard
                    omim_conditions={occurrenceExpand?.data?.omim_conditions}
                    locus_id={locusId}
                  />
                </div>
              </div>
            </DialogBody>
            <DialogFooter>
              {isReadOnly ? (
                <>
                  <DialogClose asChild>
                    <Button variant="outline">{t('common.close')}</Button>
                  </DialogClose>
                  {canInterpret && (
                    <Button onClick={() => setIsReadOnly(false)}>
                      <SquarePen />
                      {t('common.edit')}
                    </Button>
                  )}
                </>
              ) : (
                <>
                  {mode === 'view' ? (
                    <Button variant="outline" onClick={handleCancelEdit}>
                      {t('variant.interpretation_form.cancel_text')}
                    </Button>
                  ) : (
                    <DialogClose asChild>
                      <Button variant="outline">{t('variant.interpretation_form.cancel_text')}</Button>
                    </DialogClose>
                  )}
                  <Button
                    type="submit"
                    color="primary"
                    loading={saveInterpretation.isMutating}
                    onClick={() => {
                      // Do not warn use if the interpretation is created. Only show if edited
                      if (mode === 'create') {
                        handleSave();
                        return;
                      }
                      alertDialog.open({
                        type: 'warning',
                        title: t('variant.interpretation_form.alert.title'),
                        description: t('variant.interpretation_form.alert.description'),
                        actionProps: {
                          children: t('variant.interpretation_form.alert.save'),
                          onClick: e => {
                            e.preventDefault();
                            handleSave();
                          },
                        },
                        cancelProps: {
                          children: t('variant.interpretation_form.alert.cancel'),
                        },
                      });
                    }}
                    disabled={!isDirty}
                  >
                    {t('variant.interpretation_form.ok_text')}
                  </Button>
                </>
              )}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
export default GermlineInterpretationDialog;
