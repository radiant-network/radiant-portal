import type { TFunction } from 'i18next';
import { DotIcon } from 'lucide-react';

import type { CaseSequencingExperiment } from '@/api/api';
import AffectedStatusBadge, { type AffectedStatusProps } from '@/components/base/badges/affected-status-badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/base/shadcn/select';
import { useI18n } from '@/components/hooks/i18n';
import { bySubjectFirst, getFetusRank, isPrenatalMother } from '@/components/lib/case-entity';

/** Which ID follows the relationship in the closed select; the other one goes on the option's second line. */
export type SequencingExperimentSelectLabel = 'seq_id' | 'sample_id';

function getRelationship(
  t: TFunction<string, undefined>,
  caseSeqExp: CaseSequencingExperiment,
  sequencingExperiments: CaseSequencingExperiment[],
) {
  const fetusRank = getFetusRank(caseSeqExp, sequencingExperiments);
  const relationship = fetusRank
    ? t('case_entity.details.fetus_numbered', { index: fetusRank })
    : t(`common.relationships.${caseSeqExp.relationship_to_proband}`);

  return isPrenatalMother(caseSeqExp, sequencingExperiments)
    ? `${relationship} (${t('common.relationships.mother')})`
    : relationship;
}

function getId(
  t: TFunction<string, undefined>,
  caseSeqExp: CaseSequencingExperiment,
  labelBy: SequencingExperimentSelectLabel,
) {
  return labelBy === 'seq_id'
    ? `(${t('case_entity.variants.filters.sequencing_id')} ${caseSeqExp.seq_id})`
    : `(${caseSeqExp.sample_submitter_id})`;
}

type EntryProps = {
  caseSeqExp: CaseSequencingExperiment;
  sequencingExperiments: CaseSequencingExperiment[];
  labelBy: SequencingExperimentSelectLabel;
};

function SelectedValue({ caseSeqExp, sequencingExperiments, labelBy }: EntryProps) {
  const { t } = useI18n();

  return (
    <div className="inline-flex gap-1">
      <span className="font-bold">{getRelationship(t, caseSeqExp, sequencingExperiments)}</span>
      <span>{getId(t, caseSeqExp, labelBy)}</span>
    </div>
  );
}

function OptionContent({ caseSeqExp, sequencingExperiments, labelBy }: EntryProps) {
  const { t } = useI18n();

  return (
    <div>
      <SelectedValue caseSeqExp={caseSeqExp} sequencingExperiments={sequencingExperiments} labelBy={labelBy} />
      <div className="flex items-center text-muted-foreground color-muted text-xs">
        {labelBy === 'seq_id'
          ? `${t('case_entity.variants.filters.sample_submitter_id')} ${caseSeqExp.sample_submitter_id}`
          : `${t('case_entity.variants.filters.sequencing_id')} ${caseSeqExp.seq_id}`}
        {caseSeqExp.affected_status_code && (
          <>
            <DotIcon />
            <AffectedStatusBadge status={caseSeqExp.affected_status_code as AffectedStatusProps} />
          </>
        )}
      </div>
    </div>
  );
}

type SequencingExperimentSelectProps = {
  sequencingExperiments: CaseSequencingExperiment[];
  value?: number;
  onChange: (seqId: number) => void;
  labelBy: SequencingExperimentSelectLabel;
  size?: 'xs' | 'sm';
  className?: string;
};

function SequencingExperimentSelect({
  sequencingExperiments,
  value,
  onChange,
  labelBy,
  size = 'xs',
  className,
}: SequencingExperimentSelectProps) {
  const { t } = useI18n();
  const ordered = [...sequencingExperiments].sort(bySubjectFirst);
  const selected = sequencingExperiments.find(seqExp => seqExp.seq_id === value);
  const ariaLabel = selected
    ? t('a11y.sample_select.label', {
        sample: `${getRelationship(t, selected, ordered)} ${getId(t, selected, labelBy)}`,
      })
    : t('a11y.sample_select.empty');

  return (
    <Select value={`${value}`} onValueChange={next => onChange(Number(next))}>
      <SelectTrigger className={className} size={size} aria-label={ariaLabel}>
        <SelectValue>
          {selected && <SelectedValue caseSeqExp={selected} sequencingExperiments={ordered} labelBy={labelBy} />}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {ordered.map(seqExp => (
          <SelectItem key={`case-relation-${seqExp.seq_id}`} value={`${seqExp.seq_id}`}>
            <OptionContent caseSeqExp={seqExp} sequencingExperiments={ordered} labelBy={labelBy} />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export default SequencingExperimentSelect;
