import { type ReactNode, useId } from 'react';
import { formatDate } from 'date-fns';
import { DotIcon } from 'lucide-react';

import type { CaseSequencingExperiment, TaskOccurrenceType } from '@/api/api';
import AffectedStatusBadge, { type AffectedStatusProps } from '@/components/base/badges/affected-status-badge';
import { Badge } from '@/components/base/shadcn/badge';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/base/shadcn/select';
import { Separator } from '@/components/base/shadcn/separator';
import { Skeleton } from '@/components/base/shadcn/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/base/shadcn/tabs';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/base/shadcn/tooltip';
import { useI18n } from '@/components/hooks/i18n';
import { bySubjectFirst, getFetusRank, isPrenatalMother } from '@/components/lib/case-entity';

type SequencingVariantFiltersEntryProps = {
  caseSeqExp: CaseSequencingExperiment;
  sequencingExperiments: CaseSequencingExperiment[];
};

function SequencingVariantFiltersSelectValue({
  caseSeqExp,
  sequencingExperiments,
}: SequencingVariantFiltersEntryProps) {
  const { t } = useI18n();
  const fetusRank = getFetusRank(caseSeqExp, sequencingExperiments);

  return (
    <div className="inline-flex gap-1">
      <span className="font-bold">
        {fetusRank
          ? t('case_entity.details.fetus_numbered', { index: fetusRank })
          : t(`common.relationships.${caseSeqExp.relationship_to_proband}`)}
        {isPrenatalMother(caseSeqExp, sequencingExperiments) && ` (${t('common.relationships.mother')})`}
      </span>
      <span>
        ({t('case_entity.variants.filters.sequencing_id')} {caseSeqExp.seq_id})
      </span>
    </div>
  );
}

function SequencingVariantFiltersSelectItem({ caseSeqExp, sequencingExperiments }: SequencingVariantFiltersEntryProps) {
  const { t } = useI18n();
  return (
    <div>
      <SequencingVariantFiltersSelectValue caseSeqExp={caseSeqExp} sequencingExperiments={sequencingExperiments} />
      <div className="flex items-center text-muted-foreground color-muted text-xs">
        {t('case_entity.variants.filters.sample_submitter_id')} {caseSeqExp.sample_submitter_id}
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

type SequencingVariantFiltersOption = {
  value: string;
  tooltip?: string;
  disabled?: boolean;
};
type SequencingVariantFiltersProps = {
  sequencingExperiments?: CaseSequencingExperiment[];
  selectedSeqId?: number;
  handleChange: (value: number) => void;
  options: SequencingVariantFiltersOption[];
  isLoading: boolean;
  activeInterface: string;
  onActiveInterfaceChange: (value: string) => void;
  tasks?: TaskOccurrenceType[];
  selectedTaskId?: number;
  onTaskChange?: (value: number) => void;
  actions?: ReactNode;
};

/**
 * Api return the sequencing experiments by the following order.
 * 1. Proband first
 * 2. Every relation that has affected_status_code to affected
 * 3. Every relation that has other affected_status_code
 *
 * But the order can change if the proband doesn't have variants.
 */
function SequencingVariantFilters({
  sequencingExperiments = [],
  options,
  selectedSeqId,
  activeInterface,
  onActiveInterfaceChange,
  handleChange,
  isLoading,
  tasks = [],
  selectedTaskId,
  onTaskChange,
  actions,
}: SequencingVariantFiltersProps) {
  const { t } = useI18n();
  const descriptionBaseId = useId();

  const orderedSequencingExperiments = [...sequencingExperiments].sort(bySubjectFirst);
  const selectedSequencingExperiment = sequencingExperiments.find(seqExp => seqExp.seq_id === selectedSeqId);
  const selectedTask = tasks.find(task => task.id === selectedTaskId);
  const latestTaskId = tasks[0]?.id; // the API returns tasks ordered by created_on DESC
  const getTaskTypeLabel = (task: TaskOccurrenceType) =>
    t(`case_entity.variants.filters.task_type.${task.task_type_code}`, task.task_type_name);

  if (isLoading || sequencingExperiments.length === 0) {
    return (
      <div className="inline-flex gap-4 items-center border-b px-2 py-4">
        <Skeleton className="w-[100px] h-[28px]" />
        <Skeleton className="w-[200px] h-[28px]" />
        <Skeleton className="w-[60px] h-[28px]" />
        <Separator className="h-7" orientation="vertical" />
        <Skeleton className="w-[50px] h-[28px]" />
        <Skeleton className="w-[50px] h-[28px]" />
      </div>
    );
  }

  return (
    <div className="inline-flex gap-4 items-center border-b px-6 py-2.5">
      <Tabs id="sequencing-experiment-variant-type" value={activeInterface}>
        <TabsList className="w-full h-7">
          {options.map(({ tooltip, value, disabled }: SequencingVariantFiltersOption) => {
            const trigger = (
              <TabsTrigger
                value={value}
                disabled={disabled}
                className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-muted-foreground"
                data-cy={`tabs-trigger-${value}`}
                aria-describedby={tooltip ? `${descriptionBaseId}-${value}` : undefined}
                onClick={() => {
                  onActiveInterfaceChange(value);
                }}
              >
                {t(`case_entity.variants.filters.${value.toLowerCase()}`)}
              </TabsTrigger>
            );
            return tooltip ? (
              <Tooltip key={value}>
                <TooltipTrigger asChild>
                  <span className="inline-flex flex-1">{trigger}</span>
                </TooltipTrigger>
                <TooltipContent>{tooltip}</TooltipContent>
              </Tooltip>
            ) : (
              <span key={value} className="inline-flex flex-1">
                {trigger}
              </span>
            );
          })}
        </TabsList>
        {options.map(({ tooltip, value }: SequencingVariantFiltersOption) =>
          tooltip ? (
            <span key={value} id={`${descriptionBaseId}-${value}`} className="sr-only">
              {tooltip}
            </span>
          ) : null,
        )}
      </Tabs>
      <Separator className="h-7" orientation="vertical" />
      <div id="sequencing-experiment-seq-id">
        <Select
          value={`${selectedSeqId}`}
          onValueChange={value => {
            handleChange(Number(value));
          }}
        >
          <SelectTrigger className="min-w-[125px] max-w-[280px]" size="xs">
            <SelectValue>
              {selectedSequencingExperiment && (
                <SequencingVariantFiltersSelectValue
                  caseSeqExp={selectedSequencingExperiment}
                  sequencingExperiments={orderedSequencingExperiments}
                />
              )}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {orderedSequencingExperiments.map(seqExp => (
              <SelectItem key={`case-relation-${seqExp.seq_id}`} value={`${seqExp.seq_id}`}>
                <SequencingVariantFiltersSelectItem
                  caseSeqExp={seqExp}
                  sequencingExperiments={orderedSequencingExperiments}
                />
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {/* Task select — shown only when multiple tasks are available */}
      {tasks.length > 1 && (
        <div id="sequencing-experiment-tasks">
          <Select
            value={selectedTaskId ? `${selectedTaskId}` : undefined}
            onValueChange={value => onTaskChange?.(Number(value))}
          >
            <SelectTrigger className="min-w-[125px] max-w-xs" size="xs" data-cy="task-select">
              <SelectValue>
                {selectedTask && (
                  <span className="inline-flex items-center gap-2">
                    {formatDate(selectedTask.created_on, t('common.date.year_month_day'))}
                    <span className="text-muted-foreground truncate">{getTaskTypeLabel(selectedTask)}</span>
                  </span>
                )}
              </SelectValue>
            </SelectTrigger>
            <SelectContent className="max-w-xs">
              <SelectGroup>
                <SelectLabel className="text-muted-foreground text-xs font-medium">
                  {t('case_entity.variants.filters.select_task_label')}
                </SelectLabel>
                <SelectSeparator />
                {tasks.map(task => (
                  <SelectItem key={`task-${task.id}`} value={`${task.id}`} data-cy={`task-option-${task.id}`}>
                    <span className="inline-flex items-center gap-2">
                      {formatDate(task.created_on, t('common.date.year_month_day'))}
                      <span className="text-muted-foreground">{getTaskTypeLabel(task)}</span>
                      {task.id === latestTaskId && (
                        <Badge variant="outline" data-cy="task-latest-badge">
                          {t('case_entity.variants.filters.latest')}
                        </Badge>
                      )}
                    </span>
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      )}
      {selectedSequencingExperiment && selectedSequencingExperiment.relationship_to_proband !== 'proband' && (
        <AffectedStatusBadge status={selectedSequencingExperiment.affected_status_code as AffectedStatusProps} />
      )}
      {selectedSequencingExperiment?.sample_submitter_id && (
        <span className="text-xs">
          {t('case_entity.variants.filters.sample_id')}
          <span className="font-mono font-semibold"> {selectedSequencingExperiment.sample_submitter_id}</span>
        </span>
      )}
      {actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export default SequencingVariantFilters;
