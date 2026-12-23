import { type ReactNode, useId, useMemo, useState } from 'react';
import { AlertCircle, DownloadIcon, SearchIcon } from 'lucide-react';

import {
  type CoverageStatus,
  type GeneCoverageCriteria,
  type SearchCriterion,
  type SortBody,
  SortBodyOrderEnum,
} from '@/api/api';
import DataTable, { type PaginationState } from '@/components/base/data-table/data-table';
import DistributionBar, {
  type DistributionBarColor,
  type DistributionBarItem,
} from '@/components/base/distribution-bar/distribution-bar';
import DistributionFilter from '@/components/base/distribution-bar/distribution-filter';
import Empty from '@/components/base/empties/empty';
import { Button } from '@/components/base/shadcn/button';
import { Card, CardContent } from '@/components/base/shadcn/card';
import { Label } from '@/components/base/shadcn/label';
import { Separator } from '@/components/base/shadcn/separator';
import { Skeleton } from '@/components/base/shadcn/skeleton';
import { Switch } from '@/components/base/shadcn/switch';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/base/shadcn/tooltip';
import { useI18n } from '@/components/hooks/i18n';
import { thousandNumberFormat } from '@/components/lib/number-format';

import type { OpenInSample } from './table/cells/open-in-cell';
import { getGeneCoverageColumns, getGeneCoverageColumnSettings } from './table/gene-coverage-table-settings';
import { type CoverageCriteria, formatPercent } from './gene-coverage-criteria';
import GeneCoverageCriteriaControl from './gene-coverage-criteria-control';
import { useGeneCoverageList, useGeneCoverageSummary } from './use-gene-coverage';

const DEFAULT_SORTING: SortBody[] = [{ field: 'status', order: SortBodyOrderEnum.Desc }];
const PAGE_SIZE = 50;

const DISTRIBUTION: { status: CoverageStatus; color: DistributionBarColor }[] = [
  { status: 'pass', color: 'emerald' },
  { status: 'warning', color: 'amber' },
  { status: 'fail', color: 'red' },
  { status: 'unmappable', color: 'grey' },
];

function DistributionSkeleton() {
  return (
    <div className="flex flex-col gap-2.5">
      <Skeleton className="h-3 w-full" />
      <div className="flex gap-2">
        <Skeleton className="h-7 w-16" />
        <Skeleton className="h-7 w-20" />
        <Skeleton className="h-7 w-24" />
        <Skeleton className="h-7 w-16" />
        <Skeleton className="h-7 w-28" />
      </div>
    </div>
  );
}

type GeneCoverageDistributionProps = {
  hasError: boolean;
  isLoading: boolean;
  items: DistributionBarItem[];
  statuses: string[];
  onStatusesChange: (statuses: string[]) => void;
};

function GeneCoverageDistribution({
  hasError,
  isLoading,
  items,
  statuses,
  onStatusesChange,
}: GeneCoverageDistributionProps) {
  const { t } = useI18n();

  if (hasError) {
    return (
      <Empty
        size="mini"
        iconType="custom"
        icon={AlertCircle}
        title={t('common.table.has_error')}
        description={t('common.table.has_error_description')}
      />
    );
  }

  if (isLoading) return <DistributionSkeleton />;

  return (
    <div className="flex flex-col gap-2.5">
      <DistributionBar items={items} />
      <DistributionFilter
        items={items}
        value={statuses}
        onValueChange={onStatusesChange}
        allLabel={t('case_entity.qc.gene_coverage.all')}
      />
    </div>
  );
}

type GeneCoverageHeaderProps = {
  sampleSelect: ReactNode;
  total?: number;
  criteria?: CoverageCriteria;
  isSummaryShown: boolean;
};

function GeneCoverageHeader({ sampleSelect, total, criteria, isSummaryShown }: GeneCoverageHeaderProps) {
  const { t } = useI18n();

  return (
    <div className="flex flex-wrap items-center gap-3">
      {sampleSelect}
      {isSummaryShown && (
        <>
          <Separator className="h-7" orientation="vertical" />
          {total === undefined || !criteria ? (
            <Skeleton className="h-5 w-80" />
          ) : (
            <span className="flex items-baseline gap-2">
              <span className="text-lg font-semibold">
                {t('case_entity.qc.gene_coverage.genes', { count: total, value: thousandNumberFormat(total) })}
              </span>
              <span className="text-sm text-muted-foreground">
                {[
                  t('case_entity.qc.gene_coverage.all_genes'),
                  t('case_entity.qc.gene_coverage.summary_criteria', {
                    depth: criteria.depth,
                    completeness: formatPercent(t, criteria.completeness),
                  }),
                ].join(' · ')}
              </span>
            </span>
          )}
        </>
      )}
    </div>
  );
}

type GeneCoverageCardProps = {
  sample: OpenInSample;
  sampleSelect: ReactNode;
};

/** Mount it with the sample as key: every filter goes back to its default for a new sample. */
function GeneCoverageCard({ sample, sampleSelect }: GeneCoverageCardProps) {
  const { caseId, seqId } = sample;
  const { t } = useI18n();
  const switchId = useId();
  const exportReasonId = useId();
  const [chosenCriteria, setChosenCriteria] = useState<CoverageCriteria>();
  const [statuses, setStatuses] = useState<string[]>([]);
  const [showAllDepths, setShowAllDepths] = useState(false);
  const [sorting, setSorting] = useState<SortBody[]>(DEFAULT_SORTING);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: PAGE_SIZE });

  // The chosen values come from the options of the API's rule
  const requestCriteria = (chosenCriteria ?? {}) as GeneCoverageCriteria;
  const summary = useGeneCoverageSummary(caseId, seqId, requestCriteria);
  const rule = summary.data?.rule;
  const criteria = chosenCriteria ?? rule?.default;
  const statusCriteria: SearchCriterion[] =
    statuses.length > 0 ? [{ field: 'status', operator: 'in', value: statuses }] : [];
  const list = useGeneCoverageList(caseId, seqId, {
    criteria: requestCriteria,
    search_criteria: statusCriteria,
    sort: sorting,
    limit: pagination.pageSize,
    page_index: pagination.pageIndex,
  });

  const depths = useMemo(() => rule?.depths ?? [], [rule]);
  const columns = useMemo(
    () => (criteria ? getGeneCoverageColumns(t, { depths, depth: criteria.depth, showAllDepths, sample }) : []),
    [t, depths, criteria?.depth, showAllDepths, sample],
  );
  const columnSettings = useMemo(() => getGeneCoverageColumnSettings(depths), [depths]);
  const distributionItems: DistributionBarItem[] = DISTRIBUTION.map(({ status, color }) => ({
    key: status,
    label: t(`case_entity.qc.gene_coverage.status.${status}`),
    value: summary.data?.count_by_status[status] ?? 0,
    color,
  }));

  const goToFirstPage = () => setPagination(previous => ({ ...previous, pageIndex: 0 }));
  const handleCriteriaChange = (next: CoverageCriteria) => {
    const isDefault = next.depth === rule?.default.depth && next.completeness === rule?.default.completeness;
    // The default criteria go unsent, so the defaults reuse the cached first request
    setChosenCriteria(isDefault ? undefined : next);
    goToFirstPage();
  };
  const handleStatusesChange = (next: string[]) => {
    setStatuses(next);
    goToFirstPage();
  };

  // keepPreviousData keeps the last summary, and its rule, when the next criteria fail
  const isSummaryLoading = !summary.data && !summary.error;
  const hasSummaryError = !!summary.error;
  const hasNoSummary = hasSummaryError && !summary.data;
  const hasNoCoverage = summary.data?.total === 0;

  const header = (
    <GeneCoverageHeader
      sampleSelect={sampleSelect}
      total={summary.data?.total}
      criteria={criteria}
      isSummaryShown={!hasNoCoverage && !hasSummaryError}
    />
  );

  if (hasNoCoverage || hasNoSummary) {
    return (
      <Card className="border-0 rounded-none md:border md:rounded-xl">
        <CardContent className="flex flex-col gap-6">
          {header}
          {hasNoSummary ? (
            <Empty
              bordered
              iconType="custom"
              icon={AlertCircle}
              title={t('common.table.has_error')}
              description={t('common.table.has_error_description')}
            />
          ) : (
            <Empty
              bordered
              iconType="custom"
              icon={SearchIcon}
              title={t('case_entity.qc.gene_coverage.no_coverage_title')}
              description={t('case_entity.qc.gene_coverage.no_coverage_description')}
            />
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-0 rounded-none md:border md:rounded-xl">
      <CardContent className="flex flex-col gap-6">
        <div className="flex flex-col gap-4">
          {header}
          <GeneCoverageDistribution
            hasError={hasSummaryError}
            isLoading={isSummaryLoading}
            items={distributionItems}
            statuses={statuses}
            onStatusesChange={handleStatusesChange}
          />
        </div>
        {/* The table takes its column order from its first render, so it waits for the depths of the rule */}
        {rule && criteria ? (
          <div className="flex flex-col gap-3">
            <GeneCoverageCriteriaControl rule={rule} criteria={criteria} onChange={handleCriteriaChange} />
            <DataTable
              id="qc-gene-coverage"
              columns={columns}
              defaultColumnSettings={columnSettings}
              data={list.data?.list ?? []}
              total={list.data?.count ?? 0}
              hasError={!!list.error}
              loadingStates={{ total: list.isLoading, list: list.isLoading }}
              pagination={{ type: 'server', state: pagination, onPaginationChange: setPagination }}
              serverOptions={{ defaultSorting: DEFAULT_SORTING, onSortingChange: setSorting }}
              enableFullscreen
              toolbarActions={
                <>
                  <div className="flex items-center gap-2 mr-2">
                    <Switch id={switchId} size="sm" checked={showAllDepths} onCheckedChange={setShowAllDepths} />
                    <Label htmlFor={switchId}>{t('case_entity.qc.gene_coverage.show_all_depths')}</Label>
                  </div>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="inline-block">
                        <Button variant="ghost" size="sm" disabled aria-describedby={exportReasonId}>
                          <DownloadIcon />
                          {t('case_entity.qc.gene_coverage.export')}
                        </Button>
                      </span>
                    </TooltipTrigger>
                    <TooltipContent>{t('case_entity.qc.gene_coverage.export_soon')}</TooltipContent>
                  </Tooltip>
                  <span id={exportReasonId} hidden>
                    {t('case_entity.qc.gene_coverage.export_soon')}
                  </span>
                </>
              }
            />
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-14 w-72" />
            <Skeleton className="h-96 w-full" />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default GeneCoverageCard;
