import { useId } from 'react';
import { InfoIcon, RotateCcwIcon } from 'lucide-react';

import type { GeneCoverageAppliedRule } from '@/api/api';
import { Button } from '@/components/base/shadcn/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/base/shadcn/select';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/base/shadcn/tooltip';
import { useI18n } from '@/components/hooks/i18n';

import { type CoverageCriteria, formatPercent, getStatusLegend } from './gene-coverage-criteria';

type GeneCoverageCriteriaControlProps = {
  rule: GeneCoverageAppliedRule;
  criteria: CoverageCriteria;
  onChange: (criteria: CoverageCriteria) => void;
};

function GeneCoverageCriteriaControl({ rule, criteria, onChange }: GeneCoverageCriteriaControlProps) {
  const { t } = useI18n();
  const legendId = useId();
  const depthLabelId = useId();
  const depthValueId = useId();
  const completenessLabelId = useId();
  const completenessValueId = useId();
  const legend = getStatusLegend(t, rule, criteria);
  const isDefault = criteria.depth === rule.default.depth && criteria.completeness === rule.default.completeness;

  return (
    <div className="flex flex-col gap-2">
      <span className="flex items-center gap-1.5 text-sm font-medium leading-none">
        {t('case_entity.qc.gene_coverage.criteria')}
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              className="text-muted-foreground"
              aria-label={t('a11y.gene_coverage.legend')}
              aria-describedby={legendId}
            >
              <InfoIcon className="size-3.5" />
            </button>
          </TooltipTrigger>
          <TooltipContent className="max-w-xs">
            <span className="flex flex-col gap-0.5">
              {legend.map(line => (
                <span key={line}>{line}</span>
              ))}
            </span>
          </TooltipContent>
        </Tooltip>
        <span id={legendId} hidden>
          {legend.join(' ')}
        </span>
      </span>
      <div className="flex flex-wrap items-center gap-2">
        <Select value={String(criteria.depth)} onValueChange={value => onChange({ ...criteria, depth: Number(value) })}>
          <SelectTrigger size="sm" className="w-auto gap-1.5" aria-labelledby={`${depthLabelId} ${depthValueId}`}>
            <span id={depthLabelId} className="text-muted-foreground">
              {t('case_entity.qc.gene_coverage.depth')}
            </span>
            <SelectValue id={depthValueId} />
          </SelectTrigger>
          <SelectContent>
            {rule.depths.map(depth => (
              <SelectItem key={depth} value={String(depth)}>
                {t('case_entity.qc.gene_coverage.depth_value', { depth })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={String(criteria.completeness)}
          onValueChange={value => onChange({ ...criteria, completeness: Number(value) })}
        >
          <SelectTrigger
            size="sm"
            className="w-auto gap-1.5"
            aria-labelledby={`${completenessLabelId} ${completenessValueId}`}
          >
            <span id={completenessLabelId} className="text-muted-foreground">
              {t('case_entity.qc.gene_coverage.completeness')}
            </span>
            <SelectValue id={completenessValueId} />
          </SelectTrigger>
          <SelectContent>
            {rule.completeness_options.map(completeness => (
              <SelectItem key={completeness} value={String(completeness)}>
                {formatPercent(t, completeness)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {!isDefault && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="link" size="sm" onClick={() => onChange(rule.default)}>
                <RotateCcwIcon />
                {t('case_entity.qc.gene_coverage.reset')}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {t('case_entity.qc.gene_coverage.reset_tooltip', {
                depth: rule.default.depth,
                completeness: formatPercent(t, rule.default.completeness),
              })}
            </TooltipContent>
          </Tooltip>
        )}
      </div>
    </div>
  );
}

export default GeneCoverageCriteriaControl;
