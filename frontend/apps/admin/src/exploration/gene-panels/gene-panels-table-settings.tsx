import type { TFunction } from 'i18next';

import type { GenePanelSummary } from '@/api/api';
import DateCell from '@/components/base/data-table/cells/date-cell';
import {
  type ColumnSettings,
  createAppColumnHelper,
  createColumnSettings,
  type TableColumnDef,
} from '@/components/base/data-table/data-table';

import GenePanelActionsCell, { type GenePanelActions } from './cells/gene-panel-actions-cell';
import GenePanelGeneCountCell from './cells/gene-panel-gene-count-cell';
import GenePanelLastVersionCell from './cells/gene-panel-last-version-cell';
import GenePanelNameCell from './cells/gene-panel-name-cell';
import GenePanelVersionCell from './cells/gene-panel-version-cell';
import type { HgncChanges } from './gene-panels-utils';

export type ListedGenePanel = GenePanelSummary & { searchedGene?: string };

const columnHelper = createAppColumnHelper<ListedGenePanel>();

type GenePanelsColumnsOptions = {
  canManage: boolean;
  hgncChanges: HgncChanges;
  actions: GenePanelActions;
};

export function getGenePanelsColumns(
  t: TFunction<string, undefined>,
  { canManage, hgncChanges, actions }: GenePanelsColumnsOptions,
) {
  return [
    columnHelper.accessor(row => row.code, {
      id: 'panel',
      cell: info => (
        <GenePanelNameCell
          panel={info.row.original}
          matchedGene={info.row.original.searchedGene}
          hgncChangesCount={hgncChanges.countOfPanel(info.row.original.id)}
          onOpen={() => actions.onOpen(info.row.original, canManage ? 'information' : 'genes')}
        />
      ),
      header: t('admin.gene_panels.table.panel'),
      size: 400,
      minSize: 240,
      sortDescFirst: false,
    }),
    columnHelper.accessor(row => row.gene_count, {
      id: 'genes',
      cell: info => (
        <GenePanelGeneCountCell
          count={info.getValue()}
          code={info.row.original.code}
          onOpen={() => actions.onOpen(info.row.original, 'genes')}
        />
      ),
      header: t('admin.gene_panels.table.genes'),
      size: 100,
      minSize: 80,
      enableSorting: false,
    }),
    columnHelper.accessor(row => row.version, {
      id: 'version',
      cell: info => (
        <GenePanelVersionCell
          version={info.getValue()}
          code={info.row.original.code}
          onOpen={() => actions.onOpen(info.row.original, 'versions')}
        />
      ),
      header: t('admin.gene_panels.table.version'),
      size: 100,
      minSize: 80,
      enableSorting: false,
    }),
    columnHelper.accessor(row => row.version_date, {
      id: 'last_version',
      cell: info => <GenePanelLastVersionCell date={info.getValue()} author={info.row.original.version_author} />,
      header: t('admin.gene_panels.table.last_version'),
      size: 180,
      minSize: 120,
      enableSorting: false,
    }),
    columnHelper.accessor(row => row.created_on, {
      id: 'created_on',
      cell: info => <DateCell date={info.getValue()} />,
      header: t('admin.gene_panels.table.created_on'),
      size: 140,
      minSize: 120,
      sortUndefined: 'last',
      sortDescFirst: false,
    }),
    columnHelper.display({
      id: 'actions',
      cell: info => <GenePanelActionsCell panel={info.row.original} canManage={canManage} actions={actions} />,
      header: '',
      size: 56,
      minSize: 56,
      enableSorting: false,
      enablePinning: false,
    }),
  ] as TableColumnDef<ListedGenePanel, any>[];
}

export const genePanelsDefaultSettings: ColumnSettings[] = createColumnSettings([
  { id: 'panel', visible: true, fixed: true, label: 'admin.gene_panels.table.panel' },
  { id: 'genes', visible: true, label: 'admin.gene_panels.table.genes' },
  { id: 'version', visible: true, label: 'admin.gene_panels.table.version' },
  { id: 'last_version', visible: true, label: 'admin.gene_panels.table.last_version' },
  { id: 'created_on', visible: true, label: 'admin.gene_panels.table.created_on' },
  { id: 'actions', visible: true, fixed: true },
]);
