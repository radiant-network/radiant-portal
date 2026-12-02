import { type ComponentProps, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import type { TFunction } from 'i18next';
import { ArrowUpRightIcon, FileIcon } from 'lucide-react';

import type { CaseTask } from '@/api/api';
import type { TableColumnDef } from '@/components/base/data-table/data-table';
import { createAppColumnHelper } from '@/components/base/data-table/data-table';
import DisplayTable from '@/components/base/data-table/display-table';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTrigger,
} from '@/components/base/shadcn/alert-dialog';
import { Button } from '@/components/base/shadcn/button';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/base/shadcn/card';
import { CaseEntityTabs } from '@/components/cores/types/case-tabs';
import { useI18n } from '@/components/hooks/i18n';

import { getBioinformaticsColumns } from './tables/bioinformatics-table-settings';

const columnHelper = createAppColumnHelper<CaseTask>();

function getColumns(t: TFunction<string, undefined>, tasks: CaseTask[], hasViewAll: boolean) {
  const columns = getBioinformaticsColumns(t);

  if (hasViewAll) {
    columns.push(
      columnHelper.display({
        id: 'action',
        header: () => <AlertDialogBioinformaticsCard tasks={tasks} />,
        size: 64,
      }) as TableColumnDef<CaseTask, any>,
    );
  }

  return columns;
}

type BioinformaticsCardProps = ComponentProps<'div'> & {
  tasks: CaseTask[];
};

function BioinformaticsCard({ tasks, ...props }: BioinformaticsCardProps) {
  const { t } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const columns = useMemo(() => getColumns(t, tasks, false), [t, tasks]);

  return (
    <Card data-cy="bioinformatics-card" {...props}>
      <CardHeader bordered className="pb-4">
        <CardTitle size="xl">{t('case_entity.details.bioinformatics')}</CardTitle>
        <CardAction className="-my-1.5 sm:row-span-1 sm:self-center">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              searchParams.set('tab', CaseEntityTabs.Files);
              setSearchParams(searchParams, { replace: true });
            }}
          >
            <FileIcon /> {t('case_entity.details.view_files')} <ArrowUpRightIcon />
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <DisplayTable data={tasks} columns={columns} dataCy="bioinformatics-table" />
      </CardContent>
    </Card>
  );
}

function AlertDialogBioinformaticsCard({ tasks }: BioinformaticsCardProps) {
  const { t } = useI18n();
  const columns = useMemo(() => getColumns(t, tasks, false), [t, tasks]);

  return (
    <AlertDialog>
      <AlertDialogTrigger>
        <Button size="sm" variant="outline">
          {t('common.view_all')}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="min-w-auto md:min-w-[800px]">
        <AlertDialogHeader>{t('case_entity.details.bioinformatics')}</AlertDialogHeader>
        <AlertDialogDescription>
          <DisplayTable data={tasks} columns={columns} />
        </AlertDialogDescription>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('common.close')}</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export default BioinformaticsCard;
