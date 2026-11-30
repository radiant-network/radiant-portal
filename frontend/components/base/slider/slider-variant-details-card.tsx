/* eslint-disable complexity */
import { type ReactNode, useCallback } from 'react';
import { Link } from 'react-router';
import { ArrowUpRight, AudioLines, Diamond, Flame } from 'lucide-react';

import type { OmimGenePanel, VepImpact } from '@/api/api';
import ClassificationBadge from '@/components/base/badges/classification-badge';
import CmcTierBadge from '@/components/base/badges/cmc-tier-badge';
import ShapeDiamondIcon from '@/components/base/icons/shape-diamond-icon';
import ConsequenceIndicator from '@/components/base/indicators/consequence-indicator';
import EmptyField from '@/components/base/information/empty-field';
import ExpandableList from '@/components/base/list/expandable-list';
import AnchorLink from '@/components/base/navigation/anchor-link';
import { Badge } from '@/components/base/shadcn/badge';
import { Button } from '@/components/base/shadcn/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/base/shadcn/tooltip';
import { DescriptionRow, DescriptionSection } from '@/components/base/slider/description';
import SliderCard from '@/components/base/slider/slider-card';
import AminoAcidChange from '@/components/base/variant/amino-acid-change';
import TranscriptIdLink from '@/components/base/variant/transcript-id-link';
import { CaseEntityCasesTabs } from '@/components/cores/types/case-tabs';
import { VariantEntityTabs } from '@/components/cores/types/variant-tabs';
import { useI18n } from '@/components/hooks/i18n';
import { useLocalPath } from '@/components/hooks/use-local-path';
import {
  getDbSnpUrl,
  getEnsemblUrl,
  getFranklinSnvUrl,
  getGnomadVariantUrl,
  getOmimOrgUrl,
} from '@/components/lib/external-links';
import { toExponentialNotation, toExponentialNotationAtThreshold } from '@/components/lib/number-format';
import { cn } from '@/components/lib/utils';

const MAX_CLINICAL_ASSOCIATION = 3;

type SliderVariantType = {
  type: 'somatic' | 'germline';
};

type SliderVariantDetailsCardProps = ClinicalAssociationCardProps &
  PredictionCardProps &
  SliderVariantType &
  GeneCardProps & {
    chromosome?: string;
    start?: number;
    end?: number;
  };

/**
 * Props are volontary used instead of GermlineSnvOccurrence and SomaticSnvOccurrence.
 * To prevent relentless type checking in the code. It lead to more props but it's still easier
 * to read.
 */
const SliderVariantDetailsCard = ({
  type,
  chromosome,
  start,
  end,
  symbol,
  aa_change,
  vep_impact,
  picked_consequences,
  dna_change,
  transcript_id,
  is_mane_select,
  is_canonical,
  exon_rank,
  exon_total,
  rsnumber,
  omim_conditions,
  locus_id,
  germline_pc_wgs_affected,
  germline_pn_wgs_affected,
  germline_pf_wgs_affected,
  germline_pc_wgs_not_affected,
  germline_pn_wgs_not_affected,
  germline_pf_wgs_not_affected,
  germline_pc_wxs_affected,
  germline_pn_wxs_affected,
  germline_pf_wxs_affected,
  germline_pc_wxs_not_affected,
  germline_pn_wxs_not_affected,
  germline_pf_wxs_not_affected,
  somatic_pc_to_wgs,
  somatic_pn_to_wgs,
  somatic_pf_to_wgs,
  somatic_pc_tn_wgs,
  somatic_pn_tn_wgs,
  somatic_pf_tn_wgs,
  somatic_pc_to_wxs,
  somatic_pn_to_wxs,
  somatic_pf_to_wxs,
  somatic_pc_tn_wxs,
  somatic_pn_tn_wxs,
  somatic_pf_tn_wxs,
  cadd_phred,
  cadd_score,
  lrt_pred,
  dann_score,
  lrt_score,
  sift_pred,
  sift_score,
  fathmm_pred,
  fathmm_score,
  revel_score,
  polyphen2_hvar_pred,
  polyphen2_hvar_score,
  clinvar,
  exomiser_acmg_classification_counts,
  interpretation_classification_counts,
  gnomad_pli,
  gnomad_loeuf,
  ensembl_gene_id,
  spliceai_type,
  spliceai_ds,
  hgvsg,
  gnomad_v3_af,
  locus,
  locusId,
  hotspot,
  cmc_sample_mutated,
  cmc_sample_ratio,
  cmc_tier,
  cmc_mutation_url,
}: SliderVariantDetailsCardProps) => {
  const { t } = useI18n();

  return (
    <SliderCard
      icon={AudioLines}
      title={t('preview_sheet.variant_details.title')}
      actions={
        <div className="flex gap-2">
          {chromosome != undefined && start != undefined && end != undefined && (
            <Button variant="outline" size="xs" asChild>
              <a
                href={`https://genome.ucsc.edu/cgi-bin/hgTracks?db=hg38&lastVirtModeType=default&lastVirtModeExtraState=&virtModeType=default&virtMode=0&nonVirtPosition=&position=chr${chromosome}%3A${start}-${end}`}
                target="_blank"
                rel="noreferrer"
              >
                {t('preview_sheet.variant_details.actions.ucsc')}
                <ArrowUpRight />
              </a>
            </Button>
          )}
          {rsnumber !== undefined && rsnumber.length > 0 && (
            <Button variant="outline" size="xs" asChild>
              <a
                href={`https://www.ncbi.nlm.nih.gov/research/litvar2/docsum?text=${rsnumber}`}
                target="_blank"
                rel="noreferrer"
              >
                {t('preview_sheet.variant_details.actions.litvar')} <ArrowUpRight />
              </a>
            </Button>
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <GeneCard
          symbol={symbol}
          aa_change={aa_change}
          ensembl_gene_id={ensembl_gene_id}
          vep_impact={vep_impact}
          picked_consequences={picked_consequences}
          dna_change={dna_change}
          transcript_id={transcript_id}
          is_mane_select={is_mane_select}
          is_canonical={is_canonical}
          exon_rank={exon_rank}
          exon_total={exon_total}
          rsnumber={rsnumber}
        />
        <PredictionCard
          type={type}
          germline_pc_wgs_affected={germline_pc_wgs_affected}
          germline_pn_wgs_affected={germline_pn_wgs_affected}
          germline_pf_wgs_affected={germline_pf_wgs_affected}
          germline_pc_wgs_not_affected={germline_pc_wgs_not_affected}
          germline_pn_wgs_not_affected={germline_pn_wgs_not_affected}
          germline_pf_wgs_not_affected={germline_pf_wgs_not_affected}
          germline_pc_wxs_affected={germline_pc_wxs_affected}
          germline_pn_wxs_affected={germline_pn_wxs_affected}
          germline_pf_wxs_affected={germline_pf_wxs_affected}
          germline_pc_wxs_not_affected={germline_pc_wxs_not_affected}
          germline_pn_wxs_not_affected={germline_pn_wxs_not_affected}
          germline_pf_wxs_not_affected={germline_pf_wxs_not_affected}
          somatic_pc_to_wgs={somatic_pc_to_wgs}
          somatic_pn_to_wgs={somatic_pn_to_wgs}
          somatic_pf_to_wgs={somatic_pf_to_wgs}
          somatic_pc_tn_wgs={somatic_pc_tn_wgs}
          somatic_pn_tn_wgs={somatic_pn_tn_wgs}
          somatic_pf_tn_wgs={somatic_pf_tn_wgs}
          somatic_pc_to_wxs={somatic_pc_to_wxs}
          somatic_pn_to_wxs={somatic_pn_to_wxs}
          somatic_pf_to_wxs={somatic_pf_to_wxs}
          somatic_pc_tn_wxs={somatic_pc_tn_wxs}
          somatic_pn_tn_wxs={somatic_pn_tn_wxs}
          somatic_pf_tn_wxs={somatic_pf_tn_wxs}
          cadd_phred={cadd_phred}
          cadd_score={cadd_score}
          dann_score={dann_score}
          lrt_pred={lrt_pred}
          lrt_score={lrt_score}
          sift_pred={sift_pred}
          sift_score={sift_score}
          fathmm_pred={fathmm_pred}
          fathmm_score={fathmm_score}
          revel_score={revel_score}
          polyphen2_hvar_pred={polyphen2_hvar_pred}
          polyphen2_hvar_score={polyphen2_hvar_score}
          clinvar={clinvar}
          exomiser_acmg_classification_counts={exomiser_acmg_classification_counts}
          interpretation_classification_counts={interpretation_classification_counts}
          gnomad_pli={gnomad_pli}
          gnomad_loeuf={gnomad_loeuf}
          ensembl_gene_id={ensembl_gene_id}
          spliceai_type={spliceai_type}
          spliceai_ds={spliceai_ds}
          hgvsg={hgvsg}
          gnomad_v3_af={gnomad_v3_af}
          locus={locus}
          locusId={locusId}
          hotspot={hotspot}
          cmc_sample_mutated={cmc_sample_mutated}
          cmc_sample_ratio={cmc_sample_ratio}
          cmc_tier={cmc_tier}
          cmc_mutation_url={cmc_mutation_url}
        />
        <ClinicalAssociationCard omim_conditions={omim_conditions} locus_id={locus_id} />
      </div>
    </SliderCard>
  );
};

type ClinicalAssociationCardProps = {
  locus_id?: string;
  omim_conditions?: OmimGenePanel[];
};
export const ClinicalAssociationCard = ({ omim_conditions, locus_id }: ClinicalAssociationCardProps) => {
  const { t } = useI18n();
  const localPath = useLocalPath();

  const clinicalAssociationTitle = t('common.no_data_available');

  const omimCode = useCallback(
    (oc: string[]) =>
      oc.map((ic: string) => (
        <Badge variant="outline" key={ic}>
          {ic}
        </Badge>
      )),
    [],
  );

  const clinicalAssociationValue: ReactNode[] = [];
  omim_conditions?.forEach((oc, index) => {
    if (index > MAX_CLINICAL_ASSOCIATION) return;

    if (index === MAX_CLINICAL_ASSOCIATION) {
      clinicalAssociationValue.push(
        <AnchorLink
          key="see-more"
          component={Link}
          to={localPath(`/variants/entity/${locus_id}?tab=${VariantEntityTabs.EvidenceAndConditions}`)}
          className="justify-start"
          size="sm"
        >
          <span className="max-w-72 overflow-hidden text-ellipsis">{t('common.actions.see_more')}</span>
        </AnchorLink>,
      );
      return;
    }

    clinicalAssociationValue.push(
      <DescriptionRow
        key={oc.omim_phenotype_id}
        label={
          oc.panel ? (
            <AnchorLink href={`https://www.omim.org/entry/${oc.omim_phenotype_id}`} target="_blank" size="sm">
              {oc.panel}
            </AnchorLink>
          ) : (
            clinicalAssociationTitle
          )
        }
      >
        {oc.inheritance_code ? (
          <div className="flex items-center gap-1">{omimCode(oc.inheritance_code)}</div>
        ) : (
          <EmptyField />
        )}
      </DescriptionRow>,
    );
  });

  return (
    <div className="rounded-md border border-border p-3">
      <DescriptionSection
        title={t('preview_sheet.variant_details.sections.clinical_associations.title')}
        fullWidth={false}
      >
        {clinicalAssociationValue.length ? (
          clinicalAssociationValue
        ) : (
          <div className="text-muted-foreground text-xs">
            {t('preview_sheet.variant_details.sections.clinical_associations.no_data')}
          </div>
        )}
      </DescriptionSection>
    </div>
  );
};

type PredictionCardProps = SliderVariantType & {
  germline_pc_wgs_affected?: number;
  germline_pn_wgs_affected?: number;
  germline_pf_wgs_affected?: number;
  germline_pc_wgs_not_affected?: number;
  germline_pn_wgs_not_affected?: number;
  germline_pf_wgs_not_affected?: number;
  germline_pc_wxs_affected?: number;
  germline_pn_wxs_affected?: number;
  germline_pf_wxs_affected?: number;
  germline_pc_wxs_not_affected?: number;
  germline_pn_wxs_not_affected?: number;
  germline_pf_wxs_not_affected?: number;
  somatic_pc_to_wgs?: number;
  somatic_pn_to_wgs?: number;
  somatic_pf_to_wgs?: number;
  somatic_pc_tn_wgs?: number;
  somatic_pn_tn_wgs?: number;
  somatic_pf_tn_wgs?: number;
  somatic_pc_to_wxs?: number;
  somatic_pn_to_wxs?: number;
  somatic_pf_to_wxs?: number;
  somatic_pc_tn_wxs?: number;
  somatic_pn_tn_wxs?: number;
  somatic_pf_tn_wxs?: number;
  cadd_phred?: number;
  cadd_score?: number;
  dann_score?: number;
  lrt_pred?: string;
  lrt_score?: number;
  sift_pred?: string;
  sift_score?: number;
  fathmm_pred?: string;
  fathmm_score?: number;
  revel_score?: number;
  polyphen2_hvar_pred?: string;
  polyphen2_hvar_score?: number;
  clinvar?: string[];
  exomiser_acmg_classification_counts?: Record<string, number>;
  interpretation_classification_counts?: Record<string, number>;
  gnomad_pli?: number;
  gnomad_loeuf?: number;
  ensembl_gene_id?: string;
  spliceai_type?: string[];
  spliceai_ds?: number;
  hgvsg?: string;
  gnomad_v3_af?: number;
  locus?: string;
  locusId?: string;
  hotspot?: boolean;
  cmc_sample_mutated?: number;
  cmc_sample_ratio?: number;
  cmc_tier?: string;
  cmc_mutation_url?: string;
};
export const PredictionCard = ({
  type,
  germline_pc_wgs_affected,
  germline_pn_wgs_affected,
  germline_pf_wgs_affected,
  germline_pc_wgs_not_affected,
  germline_pn_wgs_not_affected,
  germline_pf_wgs_not_affected,
  germline_pc_wxs_affected,
  germline_pn_wxs_affected,
  germline_pf_wxs_affected,
  germline_pc_wxs_not_affected,
  germline_pn_wxs_not_affected,
  germline_pf_wxs_not_affected,
  somatic_pc_to_wgs,
  somatic_pn_to_wgs,
  somatic_pf_to_wgs,
  somatic_pc_tn_wgs,
  somatic_pn_tn_wgs,
  somatic_pf_tn_wgs,
  somatic_pc_to_wxs,
  somatic_pn_to_wxs,
  somatic_pf_to_wxs,
  somatic_pc_tn_wxs,
  somatic_pn_tn_wxs,
  somatic_pf_tn_wxs,
  cadd_phred,
  cadd_score,
  lrt_pred,
  dann_score,
  lrt_score,
  sift_pred,
  sift_score,
  fathmm_pred,
  fathmm_score,
  revel_score,
  polyphen2_hvar_pred,
  polyphen2_hvar_score,
  clinvar,
  exomiser_acmg_classification_counts,
  interpretation_classification_counts,
  gnomad_pli,
  gnomad_loeuf,
  ensembl_gene_id,
  spliceai_type,
  spliceai_ds,
  hgvsg,
  gnomad_v3_af,
  locus,
  locusId,
  hotspot,
  cmc_sample_mutated,
  cmc_sample_ratio,
  cmc_tier,
  cmc_mutation_url,
}: PredictionCardProps) => {
  const { t } = useI18n();
  const localPath = useLocalPath();

  const renderNetworkFrequency = (pc?: number, pn?: number, pf?: number, href?: string) =>
    pc && pn && pf ? (
      <AnchorLink size="sm" href={href} target="_blank" mono>
        {pc} / {pn} ({pf.toExponential(2)})
      </AnchorLink>
    ) : (
      <EmptyField />
    );
  const variantCasesHref = localPath(`/variants/entity/${locusId}?tab=${VariantEntityTabs.Cases}`);
  const variantOtherCasesHref = localPath(
    `/variants/entity/${locusId}?tab=${VariantEntityTabs.Cases}&cases=${CaseEntityCasesTabs.OtherCases}`,
  );

  // Frequencies differ from somatic to germline
  const frequencies = [];
  if (type == 'somatic') {
    const somaticNetworkFrequencies = [
      { key: 'to', sequencingType: 'WGS', pc: somatic_pc_to_wgs, pn: somatic_pn_to_wgs, pf: somatic_pf_to_wgs },
      { key: 'tn', sequencingType: 'WGS', pc: somatic_pc_tn_wgs, pn: somatic_pn_tn_wgs, pf: somatic_pf_tn_wgs },
      { key: 'to', sequencingType: 'WXS', pc: somatic_pc_to_wxs, pn: somatic_pn_to_wxs, pf: somatic_pf_to_wxs },
      { key: 'tn', sequencingType: 'WXS', pc: somatic_pc_tn_wxs, pn: somatic_pn_tn_wxs, pf: somatic_pf_tn_wxs },
    ];
    somaticNetworkFrequencies.forEach(({ key, sequencingType, pc, pn, pf }) => {
      frequencies.push(
        <DescriptionRow
          key={`${key}-${sequencingType}`}
          label={t(`preview_sheet.variant_details.sections.frequencies.${key}_sequencing`, { sequencingType })}
        >
          {renderNetworkFrequency(pc, pn, pf, variantOtherCasesHref)}
        </DescriptionRow>,
      );
    });
    // COSMIC
    frequencies.push(
      <DescriptionRow
        key="cosmic"
        label={
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="inline-flex gap-1 items-center">
                {t('preview_sheet.variant_details.sections.frequencies.cosmic')}
                <span className="sr-only">
                  {t('preview_sheet.variant_details.sections.frequencies.cosmic_tooltip')}
                </span>
              </span>
            </TooltipTrigger>
            <TooltipContent>{t('preview_sheet.variant_details.sections.frequencies.cosmic_tooltip')}</TooltipContent>
          </Tooltip>
        }
      >
        {cmc_sample_mutated ? (
          <span className="inline-flex gap-1 font-mono text-sm">
            {cmc_mutation_url ? (
              <AnchorLink
                size="sm"
                href={cmc_mutation_url}
                target="_blank"
                mono
                aria-label={t('a11y.cmc.open_cosmic', { count: cmc_sample_mutated })}
              >
                {cmc_sample_mutated}
              </AnchorLink>
            ) : (
              cmc_sample_mutated
            )}
            {cmc_sample_ratio && `(${toExponentialNotation(cmc_sample_ratio)})`}
          </span>
        ) : (
          <EmptyField />
        )}
      </DescriptionRow>,
    );
  } else {
    const germlineNetworkFrequencies = [
      {
        sequencingType: 'WGS',
        affected: { pc: germline_pc_wgs_affected, pn: germline_pn_wgs_affected, pf: germline_pf_wgs_affected },
        nonAffected: {
          pc: germline_pc_wgs_not_affected,
          pn: germline_pn_wgs_not_affected,
          pf: germline_pf_wgs_not_affected,
        },
      },
      {
        sequencingType: 'WXS',
        affected: { pc: germline_pc_wxs_affected, pn: germline_pn_wxs_affected, pf: germline_pf_wxs_affected },
        nonAffected: {
          pc: germline_pc_wxs_not_affected,
          pn: germline_pn_wxs_not_affected,
          pf: germline_pf_wxs_not_affected,
        },
      },
    ];
    germlineNetworkFrequencies.forEach(({ sequencingType, affected, nonAffected }) => {
      frequencies.push(
        <DescriptionRow
          key={`affected-${sequencingType}`}
          label={
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="inline-flex gap-1 items-center">
                  {t('preview_sheet.variant_details.sections.frequencies.affected_sequencing', { sequencingType })}
                  <ShapeDiamondIcon className="size-[13px] text-red-500" />
                  <span className="sr-only">{t('occurrence_expand.frequencies.affected_tooltip')}</span>
                </span>
              </TooltipTrigger>
              <TooltipContent>{t('occurrence_expand.frequencies.affected_tooltip')}</TooltipContent>
            </Tooltip>
          }
        >
          {renderNetworkFrequency(affected.pc, affected.pn, affected.pf, variantCasesHref)}
        </DescriptionRow>,
        <DescriptionRow
          key={`non-affected-${sequencingType}`}
          label={
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="inline-flex gap-1 items-center">
                  {t('preview_sheet.variant_details.sections.frequencies.non_affected_sequencing', { sequencingType })}
                  <Diamond className="size-[13px] text-green-500" />
                  <span className="sr-only">{t('occurrence_expand.frequencies.non_affected_tooltip')}</span>
                </span>
              </TooltipTrigger>
              <TooltipContent>{t('occurrence_expand.frequencies.non_affected_tooltip')}</TooltipContent>
            </Tooltip>
          }
        >
          {renderNetworkFrequency(nonAffected.pc, nonAffected.pn, nonAffected.pf, variantCasesHref)}
        </DescriptionRow>,
      );
    });

    // GnomAD
    frequencies.push(
      <DescriptionRow key="gnomad" label={t('preview_sheet.variant_details.sections.frequencies.gnomad')}>
        {gnomad_v3_af ? (
          <AnchorLink size="sm" href={locus ? getGnomadVariantUrl(locus) : undefined} target="_blank" mono>
            {toExponentialNotation(gnomad_v3_af)}
          </AnchorLink>
        ) : (
          <EmptyField />
        )}
      </DescriptionRow>,
    );
  }

  // functional scores
  const functionalScores = [];

  // cadd phred
  if (cadd_phred) {
    functionalScores.push(
      <DescriptionRow key="cadd-phred" label={t('occurrence_expand.functional_scores.cadd_phred')}>
        <span className="font-mono">{cadd_phred.toExponential(2)}</span>
      </DescriptionRow>,
    );
  }

  // cadd score
  if (cadd_score) {
    functionalScores.push(
      <DescriptionRow key="cadd-raw" label={t('occurrence_expand.functional_scores.cadd_raw')}>
        <span className="font-mono">{cadd_score.toExponential(2)}</span>
      </DescriptionRow>,
    );
  }

  // DANN score
  if (dann_score) {
    functionalScores.push(
      <DescriptionRow key="dann" label={t('occurrence_expand.functional_scores.dann')}>
        <span className="font-mono">{dann_score}</span>
      </DescriptionRow>,
    );
  }

  // LRT score
  if (lrt_score) {
    functionalScores.push(
      <DescriptionRow key="lrt" label={t('occurrence_expand.functional_scores.lrt')}>
        <span className="font-mono">
          {t(`common.facets.values.lrt_pred.${lrt_pred?.toLowerCase()}`) || lrt_pred}
          {lrt_score && ` (${lrt_score})`}
        </span>
      </DescriptionRow>,
    );
  }

  // sift
  if (sift_pred) {
    functionalScores.push(
      <DescriptionRow key="sift" label={t('occurrence_expand.functional_scores.sift')}>
        <span className="font-mono">
          {t(`common.facets.values.sift_pred.${sift_pred?.toLowerCase()}`) || sift_pred}
          {sift_score && ` (${sift_score})`}
        </span>
      </DescriptionRow>,
    );
  }

  // fathmm
  if (fathmm_pred) {
    functionalScores.push(
      <DescriptionRow key="fathmm" label={t('occurrence_expand.functional_scores.fathmm')}>
        <span className="font-mono">
          {t(`common.facets.values.fathmm_pred.${fathmm_pred?.toLowerCase()}`) || fathmm_pred}
          {fathmm_score && ` (${fathmm_score})`}
        </span>
      </DescriptionRow>,
    );
  }

  // revel score
  if (revel_score) {
    functionalScores.push(
      <DescriptionRow key="revel" label={t('occurrence_expand.functional_scores.revel')}>
        <span className="font-mono">{revel_score}</span>
      </DescriptionRow>,
    );
  }

  // PolyPhen-2 HVAR
  if (polyphen2_hvar_pred) {
    functionalScores.push(
      <DescriptionRow key="polyphen2-hvar" label={t('occurrence_expand.functional_scores.polyphen2_hvar')}>
        <span className="font-mono">
          {t(`common.facets.values.polyphen2_hvar_pred.${polyphen2_hvar_pred?.toLowerCase()}`) || polyphen2_hvar_pred}
          {polyphen2_hvar_score && ` (${polyphen2_hvar_score})`}
        </span>
      </DescriptionRow>,
    );
  }

  // Classification
  const classification = [];

  // clinvar
  if ((clinvar ?? []).length) {
    classification.push(
      <DescriptionRow key="clinvar" label={t('preview_sheet.variant_details.sections.classification.clinvar')}>
        <div className="flex gap-1">
          {(clinvar ?? []).map(key => (
            <ClassificationBadge key={key} value={key} abbreviated />
          ))}
        </div>
      </DescriptionRow>,
    );
  }

  // cosmic
  if (cmc_tier) {
    classification.push(
      <DescriptionRow key="cosmic" label={t('preview_sheet.variant_details.sections.classification.cosmic')}>
        <CmcTierBadge value={cmc_tier} href={locus ? getFranklinSnvUrl(locus) : undefined} />
      </DescriptionRow>,
    );
  }

  // hotspot
  if (hotspot) {
    classification.push(
      <DescriptionRow key="hotspot" label={t('preview_sheet.variant_details.sections.classification.hotspot')}>
        <div className="flex gap-1">
          <Flame
            className={cn({ 'text-indicator-red fill-indicator-red': hotspot, 'text-muted-foreground/40': !hotspot })}
            size={16}
          />
        </div>
      </DescriptionRow>,
    );
  }

  if (Object.keys(exomiser_acmg_classification_counts ?? {}).length) {
    classification.push(
      <DescriptionRow key="exomiser" label={t('preview_sheet.variant_details.sections.classification.exomiser')}>
        <div className="flex gap-1">
          {Object.entries(exomiser_acmg_classification_counts ?? {}).map(([key, count]) => (
            <ClassificationBadge key={key} value={key} count={count} abbreviated />
          ))}
        </div>
      </DescriptionRow>,
    );
  }

  return (
    <div className="@container/prediction-card rounded-md border border-border p-3 w-full">
      <div className="flex flex-col @md/prediction-card:flex-row @md/prediction-card:flex-wrap gap-4 @md/prediction-card:gap-20">
        <div className="flex flex-1 flex-col gap-4">
          <DescriptionSection title={t('preview_sheet.variant_details.sections.interpretations.title')}>
            {Object.keys(interpretation_classification_counts ?? {}).length ? (
              <DescriptionRow label={t('preview_sheet.variant_details.sections.interpretations.my_network')}>
                <div className="flex gap-1">
                  {Object.entries(interpretation_classification_counts ?? {}).map(([key, count]) => (
                    <ClassificationBadge
                      key={key}
                      value={key}
                      count={count}
                      abbreviated
                      isSomatic={type === 'somatic'}
                    />
                  ))}
                </div>
              </DescriptionRow>
            ) : (
              <span className="text-muted-foreground text-xs">
                {t('preview_sheet.variant_details.sections.interpretations.no_data')}
              </span>
            )}
          </DescriptionSection>
          <DescriptionSection title={t('preview_sheet.variant_details.sections.classification.title')}>
            {classification.length > 0 ? (
              classification.map(element => element)
            ) : (
              <span className="text-muted-foreground text-xs">
                {t('preview_sheet.variant_details.sections.classification.no_data')}
              </span>
            )}
          </DescriptionSection>
          <DescriptionSection title={t('preview_sheet.variant_details.sections.gene.title')}>
            <DescriptionRow label={t('occurrence_expand.gene.pli')}>
              {gnomad_pli ? (
                <AnchorLink
                  href={`https://gnomad.broadinstitute.org/gene/${ensembl_gene_id}?dataset=gnomad_r2_1`}
                  target="_blank"
                  size="sm"
                  mono
                >
                  {toExponentialNotationAtThreshold(gnomad_pli)}
                </AnchorLink>
              ) : (
                <EmptyField />
              )}
            </DescriptionRow>
            <DescriptionRow label={t('occurrence_expand.gene.loeuf')}>
              {gnomad_loeuf ? (
                <AnchorLink
                  href={`https://gnomad.broadinstitute.org/gene/${ensembl_gene_id}?dataset=gnomad_r2_1`}
                  target="_blank"
                  size="sm"
                  mono
                >
                  {toExponentialNotationAtThreshold(gnomad_loeuf)}
                </AnchorLink>
              ) : (
                <EmptyField />
              )}
            </DescriptionRow>
            <DescriptionRow label={t('occurrence_expand.gene.splice_ai')}>
              {spliceai_type ? (
                <div className="flex gap-1">
                  <AnchorLink
                    href={`https://spliceailookup.broadinstitute.org/#variant=${hgvsg}&hg=38`}
                    target="_blank"
                    size="sm"
                    mono
                  >
                    {spliceai_ds}
                  </AnchorLink>

                  {spliceai_type.map(v => (
                    <Badge key={v} variant="outline">
                      {v}
                    </Badge>
                  ))}
                </div>
              ) : (
                <EmptyField />
              )}
            </DescriptionRow>
          </DescriptionSection>
        </div>
        <div className="flex flex-1 flex-col gap-4">
          <DescriptionSection title={t('preview_sheet.variant_details.sections.frequencies.title')}>
            {frequencies.map(element => element)}
          </DescriptionSection>
          <DescriptionSection title={t('preview_sheet.variant_details.sections.functional_scores.title')}>
            <ExpandableList
              className="w-full"
              items={functionalScores}
              visibleCount={4}
              size="lg"
              emptyMessage={
                <div className="text-muted-foreground text-xs">
                  {t('preview_sheet.variant_details.sections.functional_scores.no_data')}
                </div>
              }
            />
          </DescriptionSection>
        </div>
      </div>
    </div>
  );
};

type GeneCardProps = {
  symbol?: string;
  aa_change?: string;
  ensembl_gene_id?: string;
  vep_impact?: VepImpact;
  picked_consequences?: string[];
  dna_change?: string;
  transcript_id?: string;
  is_mane_select?: boolean;
  is_canonical?: boolean;
  exon_rank?: number;
  exon_total?: number;
  rsnumber?: string;
};
export const GeneCard = ({
  symbol,
  aa_change,
  ensembl_gene_id,
  vep_impact,
  picked_consequences,
  dna_change,
  transcript_id,
  is_mane_select,
  is_canonical,
  exon_rank,
  exon_total,
  rsnumber,
}: GeneCardProps) => {
  const { t } = useI18n();
  const pickedConsequence = picked_consequences?.[0];
  const hasGene = !!symbol;

  return (
    <div className="@container/gene-card rounded-md border border-border p-3">
      <div className="flex flex-col @md/gene-card:flex-row @md/gene-card:flex-wrap gap-4 @md/gene-card:gap-20 w-full">
        {hasGene && (
          <div className="flex flex-1 flex-col grow gap-2 min-w-0">
            <AnchorLink
              className="font-semibold text-lg"
              external
              href={getOmimOrgUrl({ symbol: symbol! })}
              target="_blank"
            >
              {symbol}
            </AnchorLink>
            {aa_change && <AminoAcidChange value={aa_change} className="font-semibold text-sm" />}
            {ensembl_gene_id && (
              <AnchorLink target="_blank" className="text-sm" external href={getEnsemblUrl(ensembl_gene_id)}>
                {t('preview_sheet.variant_details.actions.ensembl')}
              </AnchorLink>
            )}
          </div>
        )}
        <div className={cn('flex flex-col gap-2', { 'flex-1 grow': hasGene })}>
          {vep_impact && pickedConsequence && (
            <DescriptionRow label={t('preview_sheet.variant_details.sections.gene_card.consequence')}>
              <ConsequenceIndicator vepImpact={vep_impact} consequence={pickedConsequence} size="sm" />
            </DescriptionRow>
          )}
          {dna_change && (
            <DescriptionRow label={t('preview_sheet.variant_details.sections.gene_card.cdna_change')}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="font-mono min-w-0 max-w-48 truncate">{dna_change}</div>
                </TooltipTrigger>
                <TooltipContent className="font-mono break-all">{dna_change}</TooltipContent>
              </Tooltip>
            </DescriptionRow>
          )}
          {transcript_id && (
            <DescriptionRow label={t('preview_sheet.variant_details.sections.gene_card.transcript_id')}>
              <TranscriptIdLink
                transcriptId={transcript_id}
                isManeSelect={is_mane_select}
                isManePlus={false}
                isCanonical={is_canonical}
                linkClassName="text-primary"
              />
            </DescriptionRow>
          )}
          {exon_rank && exon_total && (
            <DescriptionRow label={t('preview_sheet.variant_details.sections.gene_card.exon')}>
              <div className="font-mono">
                {exon_rank}/{exon_total}
              </div>
            </DescriptionRow>
          )}
          {rsnumber && (
            <DescriptionRow label={t('preview_sheet.variant_details.sections.gene_card.dbsnp_id')}>
              <AnchorLink href={getDbSnpUrl(rsnumber)} mono size="sm" target="_blank" rel="noreferrer">
                {rsnumber}
              </AnchorLink>
            </DescriptionRow>
          )}
        </div>
      </div>
    </div>
  );
};

export default SliderVariantDetailsCard;
