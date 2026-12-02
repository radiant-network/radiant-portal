import type { TFunction } from 'i18next';

import type { CaseTask } from '@/api/api';
import BadgeCell from '@/components/base/data-table/cells/badge-cell';
import BadgeListCell from '@/components/base/data-table/cells/badge-list-cell';
import DateCell from '@/components/base/data-table/cells/date-cell';
import { createAppColumnHelper, type TableColumnDef } from '@/components/base/data-table/data-table';
import TooltipHeader from '@/components/base/data-table/headers/table-tooltip-header';

const columnHelper = createAppColumnHelper<CaseTask>();

function getBioinformaticsColumns(t: TFunction<string, undefined>) {
  return [
    columnHelper.accessor('id', {
      cell: info => info.getValue(),
      header: t('case_entity.details.task_id'),
      maxSize: 80,
    }),
    columnHelper.accessor('type_code', {
      id: 'type_name',
      cell: info => (
        <BadgeCell variant="secondary">
          {info.getValue() && t(`common.task_type.${info.getValue()}`, info.getValue())}
        </BadgeCell>
      ),
      header: t('case_entity.details.type'),
      maxSize: 200,
    }),
    columnHelper.accessor('patients', {
      cell: info => (
        <BadgeListCell
          variant="outline"
          badges={info.getValue()?.map((code: string) => t(`common.relationships.${code}`, code))}
        />
      ),
      header: t('case_entity.details.patient'),
      minSize: 164,
    }),
    columnHelper.accessor('created_on', {
      cell: info => <DateCell date={info.getValue()} />,
      header: () => (
        <TooltipHeader tooltip={t('case_entity.details.date_format_tooltip')}>
          {t('case_entity.details.created_on_female')}
        </TooltipHeader>
      ),
      size: 80,
    }),
  ] as TableColumnDef<CaseTask, any>[];
}

export { getBioinformaticsColumns };
