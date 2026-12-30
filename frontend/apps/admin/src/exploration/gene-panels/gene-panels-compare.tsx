import { useMemo, useState } from 'react';
import type { TFunction } from 'i18next';
import { ChevronLeft, Download } from 'lucide-react';

import type { GenePanelSummary } from '@/api/api';
import { createAppColumnHelper, type TableColumnDef } from '@/components/base/data-table/data-table';
import DisplayTable from '@/components/base/data-table/display-table';
import Empty from '@/components/base/empties/empty';
import { Alert, AlertDescription } from '@/components/base/shadcn/alert';
import { Button } from '@/components/base/shadcn/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/base/shadcn/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/base/shadcn/tabs';
import { useI18n } from '@/components/hooks/i18n';
import { useTenant } from '@/components/hooks/use-tenant';
import { thousandNumberFormat } from '@/components/lib/number-format';

import GenePanelPresenceCell from './cells/gene-panel-presence-cell';
import GenePanelsComparePanelChip from './gene-panels-compare-panel-chip';
import GenePanelsComparePicker from './gene-panels-compare-picker';
import GenePanelsSearch from './gene-panels-search';
import GenePanelsSelectionSummary from './gene-panels-selection-summary';
import GenePanelsToolbarButton from './gene-panels-toolbar-button';
import {
  type ComparedGene,
  compareGenes,
  matchesGene,
  type PanelVersionRef,
  toggleComparedVersion,
} from './gene-panels-utils';
import { useComparedGenes } from './use-gene-panels';
import { toExportItems, useGenePanelsExport } from './use-gene-panels-export';

const ROWS_STEP = 200;
const MAX_CHIPS = 8;

type GeneFilter = 'all' | 'common' | 'differences';

const columnHelper = createAppColumnHelper<ComparedGene>();

type ComparedList = {
  name: string;
  geneCount: number;
};

function getCompareColumns(t: TFunction<string, undefined>, lists: ComparedList[]) {
  return [
    columnHelper.accessor('symbol', {
      header: t('admin.gene_panels.genes.symbol'),
      cell: info => <span className="font-semibold">{info.getValue()}</span>,
    }),
    columnHelper.accessor('ensembl_id', {
      header: t('admin.gene_panels.genes.ensembl_id'),
      cell: info => <span className="font-mono text-xs">{info.getValue()}</span>,
    }),
    ...lists.map(({ name, geneCount }, index) =>
      columnHelper.accessor(row => row.presence[index], {
        id: name,
        header: () => (
          <span className="flex flex-col">
            {name}
            <span className="text-xs font-normal text-muted-foreground">
              {t('admin.gene_panels.genes.total', { count: geneCount, value: thousandNumberFormat(geneCount) })}
            </span>
          </span>
        ),
        cell: info => <GenePanelPresenceCell isPresent={info.getValue()} />,
      }),
    ),
    columnHelper.accessor('count', {
      header: t('admin.gene_panels.compare.presence'),
      cell: info => `${info.getValue()}/${lists.length}`,
    }),
  ] as TableColumnDef<ComparedGene, any>[];
}

type GenePanelsCompareProps = {
  panels: GenePanelSummary[];
  sets: PanelVersionRef[];
  onSetsChange: (sets: PanelVersionRef[]) => void;
  onBack: () => void;
};

function GenePanelsCompare({ panels, sets, onSetsChange, onBack }: GenePanelsCompareProps) {
  const { t } = useI18n();
  const { tenant } = useTenant();
  const exportPanels = useGenePanelsExport();
  const { data: geneLists, error, isLoading } = useComparedGenes(tenant, sets);

  const [filter, setFilter] = useState<GeneFilter>('all');
  const [search, setSearch] = useState('');
  const [rowsLimit, setRowsLimit] = useState(ROWS_STEP);
  const [isEveryChipShown, setIsEveryChipShown] = useState(false);

  const comparedIds = [...new Set(sets.map(set => set.panelId))];
  const comparedPanels = comparedIds.flatMap(id => panels.find(panel => panel.id === id) ?? []);
  const shownPanels = isEveryChipShown ? comparedPanels : comparedPanels.slice(0, MAX_CHIPS);
  const hiddenPanelsCount = comparedPanels.length - MAX_CHIPS;

  const rows = useMemo(() => compareGenes(geneLists ?? []), [geneLists]);
  const commonCount = rows.filter(row => row.count === sets.length).length;
  const counts: Record<GeneFilter, number> = {
    all: rows.length,
    common: commonCount,
    differences: rows.length - commonCount,
  };

  const shownRows = useMemo(
    () =>
      rows.filter(row => {
        const isCommon = row.count === row.presence.length;
        return (filter === 'all' || (filter === 'common') === isCommon) && matchesGene(row, search);
      }),
    [rows, filter, search],
  );
  const visibleRows = useMemo(() => shownRows.slice(0, rowsLimit), [shownRows, rowsLimit]);
  const hiddenRowsCount = shownRows.length - visibleRows.length;

  const columns = useMemo(
    () =>
      getCompareColumns(
        t,
        sets.map(({ panelId, version }, index) => ({
          name: `${panels.find(panel => panel.id === panelId)?.code ?? panelId} v${version}`,
          geneCount: geneLists?.[index]?.length ?? 0,
        })),
      ),
    [t, sets, panels, geneLists],
  );

  const handleAdd = (added: GenePanelSummary[]) =>
    onSetsChange([
      ...sets,
      ...added
        .filter(panel => !comparedIds.includes(panel.id))
        .map(panel => ({ panelId: panel.id, version: panel.version })),
    ]);

  const handleRemove = (panelIds: number[]) => onSetsChange(sets.filter(set => !panelIds.includes(set.panelId)));

  return (
    <Card className="min-h-64">
      <CardHeader>
        <CardTitle size="xl" className="flex items-center gap-2">
          <Button size="sm" variant="ghost" onClick={onBack}>
            <ChevronLeft />
            {t('admin.sections.gene_panels')}
          </Button>
          {t('admin.gene_panels.compare.title')}
        </CardTitle>
        <CardDescription>{t('admin.gene_panels.compare.subtitle')}</CardDescription>
        <CardAction>
          <GenePanelsToolbarButton
            onClick={() => exportPanels(toExportItems(sets))}
            disabledReason={sets.length === 0 ? t('admin.gene_panels.compare.none') : undefined}
          >
            <Download />
            {t('admin.gene_panels.export.action')}
          </GenePanelsToolbarButton>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <GenePanelsComparePicker
            panels={panels.filter(panel => panel.version > 0)}
            comparedIds={comparedIds}
            onAdd={handleAdd}
            onRemove={handleRemove}
          />
          {shownPanels.map(panel => (
            <GenePanelsComparePanelChip
              key={panel.id}
              panel={panel}
              versions={sets.filter(set => set.panelId === panel.id).map(set => set.version)}
              onToggleVersion={version => onSetsChange(toggleComparedVersion(sets, { panelId: panel.id, version }))}
              onRemove={() => handleRemove([panel.id])}
            />
          ))}
          {hiddenPanelsCount > 0 && (
            <Button size="xs" variant="link" onClick={() => setIsEveryChipShown(!isEveryChipShown)}>
              {isEveryChipShown
                ? t('common.facets.buttons.show_less')
                : t('common.facets.buttons.show_more', { value: hiddenPanelsCount })}
            </Button>
          )}
        </div>
        {error && (
          <Alert variant="error" bordered>
            <AlertDescription>{t('admin.gene_panels.genes.error')}</AlertDescription>
          </Alert>
        )}
        {sets.length === 0 ? (
          <Empty
            bordered
            showIcon={false}
            size="mini"
            title={t('admin.gene_panels.compare.none')}
            description={t('admin.gene_panels.compare.none_description')}
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Tabs value={filter} onValueChange={value => setFilter(value as GeneFilter)}>
                <TabsList>
                  {(['all', 'common', 'differences'] as const).map(value => (
                    <TabsTrigger key={value} value={value}>
                      {t(`admin.gene_panels.compare.filters.${value}`, { value: thousandNumberFormat(counts[value]) })}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
              <GenePanelsSearch value={search} onChange={setSearch} label={t('admin.gene_panels.genes.search')} />
            </div>
            <GenePanelsSelectionSummary
              i18nPrefix="admin.gene_panels.genes"
              total={rows.length}
              shown={shownRows.length}
            />
            <DisplayTable
              data={visibleRows}
              columns={columns}
              loading={isLoading}
              fullHeight
              dataCy="gene-panels-compare"
            />
            {hiddenRowsCount > 0 && (
              <Button size="xs" variant="link" className="px-0" onClick={() => setRowsLimit(rowsLimit + ROWS_STEP)}>
                {t('common.facets.buttons.show_more', { value: thousandNumberFormat(hiddenRowsCount) })}
              </Button>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
export default GenePanelsCompare;
