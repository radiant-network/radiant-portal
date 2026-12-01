import type { TFunction } from 'i18next';

import type { Transcript } from '@/api/api';
import ConsequenceIndicator from '@/components/base/indicators/consequence-indicator';
import EmptyField from '@/components/base/information/empty-field';
import ExpandableList from '@/components/base/list/expandable-list';
import TruncatedTextTooltip from '@/components/base/tooltips/truncated-text-tooltip';
import AminoAcidChange from '@/components/base/variant/amino-acid-change';
import TranscriptIdLink from '@/components/base/variant/transcript-id-link';
import { useI18n } from '@/components/hooks/i18n';

interface TranscriptDetailsProps {
  data: Transcript;
}

function TranscriptDetails({ data }: TranscriptDetailsProps) {
  const { t } = useI18n();
  return (
    <div className="flex [&>div]:p-2 [&>div]:flex-1">
      <div className="space-y-2">
        {data.transcript_id && (
          <TranscriptIdLink
            transcriptId={data.transcript_id}
            linkClassName="font-medium"
            isCanonical={data.is_canonical}
            isManePlus={data.is_mane_plus}
            isManeSelect={data.is_mane_select}
          />
        )}
        <div className="flex flex-col gap-2 text-muted-foreground text-xs font-mono">
          <span>
            {data.exon_rank && data.exon_total ? (
              t('variant.exon_value', { rank: data.exon_rank, total: data.exon_total })
            ) : (
              <>
                {t('variant.exon_label')} <EmptyField />
              </>
            )}
          </span>
          {data.dna_change && (
            <TruncatedTextTooltip
              text={data.dna_change}
              className="font-mono max-w-56"
              contentClassName="font-mono break-all"
            />
          )}
          {data.aa_change && (
            <AminoAcidChange
              value={data.aa_change}
              description={t('variant_entity.transcripts.amino_acid_substitution')}
              className="max-w-56"
            />
          )}
        </div>
      </div>
      <div>
        <div className="flex items-center gap-2">
          <div className="">
            <ConsequenceIndicator vepImpact={data.vep_impact!} consequence={data.consequences?.[0] || ''} size="sm" />
          </div>
        </div>
      </div>
      <div>
        <ExpandableList
          items={getPredictionList(data, t)}
          visibleCount={2}
          emptyMessage={<span className="text-xs text-muted-foreground">{t('variant.predictions.no_prediction')}</span>}
        />
      </div>
      <div className="text-sm">
        {data.phyloP17way_primate ? (
          <>
            <span className="text-muted-foreground">{t('variant.predictions.phylop17way')}:</span>{' '}
            {data.phyloP17way_primate}
          </>
        ) : (
          <EmptyField />
        )}
      </div>
    </div>
  );
}

const getPredictionList = (data: Transcript, t: TFunction<string, undefined>) => {
  const predictions: { key: string; label: string; value: string }[] = [];
  const empties: { key: string; label: string }[] = [];

  // sift
  if (data.sift_pred && data.sift_score !== undefined) {
    const siftPref = t(`common.facets.values.sift_pred.${data.sift_pred.toLowerCase()}`);
    predictions.push({
      key: 'sift',
      label: t('variant.predictions.sift'),
      value: `${siftPref} (${data?.sift_score})`,
    });
  } else {
    empties.push({
      key: 'sift',
      label: t('variant.predictions.sift'),
    });
  }

  // fathmm
  if (data.fathmm_pred && data.fathmm_score !== undefined) {
    const fatmmPref = t(`common.facets.values.fathmm_pred.${data.fathmm_pred.toLowerCase()}`);
    predictions.push({
      key: 'fathmm',
      label: t('variant.predictions.fathmm'),
      value: `${fatmmPref} (${data?.fathmm_score})`,
    });
  } else {
    empties.push({
      key: 'fathmm',
      label: t('variant.predictions.fathmm'),
    });
  }

  // caddraw
  if (data.cadd_score) {
    predictions.push({
      key: 'caddraw',
      label: t('variant.predictions.cadd_raw'),
      value: `${data.cadd_score}`,
    });
  } else {
    empties.push({
      key: 'caddraw',
      label: t('variant.predictions.cadd_raw'),
    });
  }

  // caddphred
  if (data.cadd_phred) {
    predictions.push({
      key: 'caddphred',
      label: t('variant.predictions.cadd_phred'),
      value: `${data.cadd_phred}`,
    });
  } else {
    empties.push({
      key: 'caddphred',
      label: t('variant.predictions.cadd_phred'),
    });
  }

  // dann
  if (data.dann_score) {
    predictions.push({
      key: 'dann',
      label: t('variant.predictions.dann'),
      value: `${data.dann_score}`,
    });
  } else {
    empties.push({
      key: 'dann',
      label: t('variant.predictions.dann'),
    });
  }

  // lrt
  if (data?.lrt_pred && data.lrt_score !== undefined) {
    const lrtPred = t(`common.facets.values.lrt_pred.${data.lrt_pred.toLowerCase()}`);
    predictions.push({
      key: 'lrt',
      label: t('variant.predictions.lrt'),
      value: `${lrtPred} (${data?.lrt_score})`,
    });
  } else {
    empties.push({
      key: 'lrt',
      label: t('variant.predictions.lrt'),
    });
  }

  // revel
  if (data.revel_score) {
    predictions.push({
      key: 'revel',
      label: t('variant.predictions.revel'),
      value: `${data.revel_score}`,
    });
  } else {
    empties.push({
      key: 'revel',
      label: t('variant.predictions.revel'),
    });
  }

  // polyphen2_hvar
  if (data.polyphen2_hvar_pred && data.polyphen2_hvar_score !== undefined) {
    const hvarPred = t(`common.facets.values.polyphen2_hvar_pred.${data.polyphen2_hvar_pred.toLowerCase()}`);
    predictions.push({
      key: 'polyphen2_hvar',
      label: t('variant.predictions.polyphen2hvar'),
      value: `${hvarPred} ${data.polyphen2_hvar_score}`,
    });
  } else {
    empties.push({
      key: 'polyphen2_hvar',
      label: t('variant.predictions.polyphen2hvar'),
    });
  }

  return [
    ...predictions.map(({ key, label, value }) => (
      <div key={`psl-${key}`} className="flex gap-2 items-center">
        <span className="text-muted-foreground">{label}:</span>
        <span>{value}</span>
      </div>
    )),
    ...empties.map(({ key, label }) => (
      <div key={`psl-${key}`} className="flex gap-2 items-center">
        <span className="text-muted-foreground">{label}:</span>-
      </div>
    )),
  ];
};

export default TranscriptDetails;
