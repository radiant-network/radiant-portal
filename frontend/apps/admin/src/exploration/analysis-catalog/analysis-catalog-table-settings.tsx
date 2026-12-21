import type { TFunction } from 'i18next';

import type { AnalysisCatalogResult } from '@/api/api';
import PhenotypeConditionLinkCell from '@/components/base/data-table/cells/phenotype-condition-link-cell';
import PriorityIndicatorCell from '@/components/base/data-table/cells/priority-indicator-cell';
import TextCell from '@/components/base/data-table/cells/text-cell';
import {
  type ColumnSettings,
  createAppColumnHelper,
  createColumnSettings,
  type TableColumnDef,
} from '@/components/base/data-table/data-table';

import AnalysisCatalogActionsCell from './cells/analysis-catalog-actions-cell';
import AnalysisCatalogCaseTypeCell from './cells/analysis-catalog-case-type-cell';
import AnalysisCatalogLabsCell from './cells/analysis-catalog-labs-cell';
import AnalysisCatalogNameCell from './cells/analysis-catalog-name-cell';
import AnalysisCatalogPhenotypesCell from './cells/analysis-catalog-phenotypes-cell';

const columnHelper = createAppColumnHelper<AnalysisCatalogResult>();

type AnalysisCatalogColumnsActions = {
  onEdit: (analysis: AnalysisCatalogResult) => void;
  onDelete: (analysis: AnalysisCatalogResult) => void;
};

export function getAnalysisCatalogColumns(t: TFunction<string, undefined>, actions: AnalysisCatalogColumnsActions) {
  return [
    columnHelper.accessor(row => row.code, {
      id: 'analysis',
      cell: info => <AnalysisCatalogNameCell analysis={info.row.original} onEdit={actions.onEdit} />,
      header: t('admin.analysis_catalog.table.analysis'),
      size: 320,
      minSize: 200,
      enableSorting: false,
    }),
    columnHelper.accessor(row => row.case_type_code, {
      id: 'case_type',
      cell: info => <AnalysisCatalogCaseTypeCell code={info.getValue()} />,
      header: t('admin.analysis_catalog.table.case_type'),
      size: 120,
      minSize: 100,
      enableSorting: false,
    }),
    columnHelper.accessor(row => row.primary_condition?.id, {
      id: 'primary_condition',
      cell: info => (
        <PhenotypeConditionLinkCell code={info.getValue()} name={info.row.original.primary_condition?.name} />
      ),
      header: t('admin.analysis_catalog.table.primary_condition'),
      size: 240,
      minSize: 120,
      enableSorting: false,
    }),
    columnHelper.accessor(row => row.priority_code, {
      id: 'priority',
      cell: info => <PriorityIndicatorCell code={info.getValue()} />,
      header: t('admin.analysis_catalog.table.priority'),
      size: 110,
      minSize: 90,
      enableSorting: false,
    }),
    columnHelper.accessor(row => row.diagnosis_labs, {
      id: 'diagnosis_labs',
      cell: info => <AnalysisCatalogLabsCell labs={info.getValue()} />,
      header: t('admin.analysis_catalog.table.diagnosis_labs'),
      size: 180,
      minSize: 120,
      enableSorting: false,
    }),
    columnHelper.accessor(row => row.panel?.name, {
      id: 'panel',
      cell: info => <TextCell>{info.getValue()}</TextCell>,
      header: t('admin.analysis_catalog.table.panel'),
      size: 200,
      minSize: 120,
      enableSorting: false,
    }),
    columnHelper.accessor(row => row.phenotypes, {
      id: 'phenotypes',
      cell: info => <AnalysisCatalogPhenotypesCell phenotypes={info.getValue()} />,
      header: t('admin.analysis_catalog.table.phenotypes'),
      size: 140,
      minSize: 120,
      enableSorting: false,
    }),
    columnHelper.display({
      id: 'actions',
      cell: info => (
        <AnalysisCatalogActionsCell analysis={info.row.original} onEdit={actions.onEdit} onDelete={actions.onDelete} />
      ),
      header: '',
      size: 56,
      minSize: 56,
      enableSorting: false,
      enablePinning: false,
    }),
  ] as TableColumnDef<AnalysisCatalogResult, any>[];
}

export const analysisCatalogDefaultSettings: ColumnSettings[] = createColumnSettings([
  { id: 'analysis', visible: true, fixed: true, label: 'admin.analysis_catalog.table.analysis' },
  { id: 'case_type', visible: true, label: 'admin.analysis_catalog.table.case_type' },
  { id: 'primary_condition', visible: true, label: 'admin.analysis_catalog.table.primary_condition' },
  { id: 'priority', visible: true, label: 'admin.analysis_catalog.table.priority' },
  { id: 'diagnosis_labs', visible: true, label: 'admin.analysis_catalog.table.diagnosis_labs' },
  { id: 'panel', visible: true, label: 'admin.analysis_catalog.table.panel' },
  { id: 'phenotypes', visible: true, label: 'admin.analysis_catalog.table.phenotypes' },
  { id: 'actions', visible: true, fixed: true },
]);
