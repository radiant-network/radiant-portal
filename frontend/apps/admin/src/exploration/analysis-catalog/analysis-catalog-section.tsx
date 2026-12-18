import { useMemo, useState } from 'react';
import { Trans } from 'react-i18next';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';

import type { AnalysisCatalogResult } from '@/api/api';
import DataTable from '@/components/base/data-table/data-table';
import { alertDialog } from '@/components/base/dialog/alert-dialog-store';
import { Button } from '@/components/base/shadcn/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/base/shadcn/card';
import { Skeleton } from '@/components/base/shadcn/skeleton';
import { useI18n } from '@/components/hooks/i18n';
import { useTenant } from '@/components/hooks/use-tenant';
import { analysisCatalogApi } from '@/utils/api';

import { normalize } from '../organizations/organizations-utils';

import AnalysisCatalogFilters from './analysis-catalog-filters';
import AnalysisCatalogFormSheet from './analysis-catalog-form-sheet';
import { analysisCatalogDefaultSettings, getAnalysisCatalogColumns } from './analysis-catalog-table-settings';
import { localizedAnalysisName } from './analysis-catalog-utils';
import { useAnalysisCatalog } from './use-analysis-catalog';

export default function AnalysisCatalogSection() {
  const { t, language } = useI18n();
  const { tenant } = useTenant();
  const [search, setSearch] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editedAnalysis, setEditedAnalysis] = useState<AnalysisCatalogResult>();

  const { data: analyses, error, isLoading, mutate } = useAnalysisCatalog(tenant);

  const openDeleteConfirm = (analysis: AnalysisCatalogResult) =>
    alertDialog.open({
      type: 'error',
      title: t('admin.analysis_catalog.delete.title'),
      description: (
        <Trans
          i18nKey="admin.analysis_catalog.delete.body"
          values={{ name: localizedAnalysisName(analysis, language) }}
          components={{ b: <strong /> }}
        />
      ),
      cancelProps: { children: t('common.cancel') },
      actionProps: {
        variant: 'destructive',
        dataCy: 'delete-analysis-confirm-button',
        children: t('admin.analysis_catalog.delete.submit'),
        onClick: async () => {
          try {
            await analysisCatalogApi.deleteAnalysisCatalog(tenant, analysis.code);
            toast.success(t('admin.analysis_catalog.delete.notifications.success'));
            mutate();
          } catch (error: any) {
            toast.error(
              t(
                error?.response?.status === 409
                  ? 'admin.analysis_catalog.delete.notifications.errors.in_use'
                  : 'admin.analysis_catalog.delete.notifications.errors.default',
              ),
            );
            mutate();
          }
        },
      },
    });

  const columns = useMemo(
    () => getAnalysisCatalogColumns(t, { onEdit: setEditedAnalysis, onDelete: openDeleteConfirm }),
    [t],
  );

  const filteredAnalyses = useMemo(() => {
    const term = normalize(search.trim());
    return (analyses ?? []).filter(
      analysis =>
        !term ||
        [analysis.code, analysis.name_en, analysis.name_fr ?? ''].some(value => normalize(value).includes(term)),
    );
  }, [analyses, search]);

  return (
    <Card className="min-h-64">
      <CardHeader>
        <CardTitle size="xl">
          {isLoading ? (
            <Skeleton className="h-5 w-40" />
          ) : (
            t('admin.analysis_catalog.count', { count: filteredAnalyses.length })
          )}
        </CardTitle>
        <CardDescription>{t('admin.analysis_catalog.subtitle')}</CardDescription>
        <CardAction>
          <Button onClick={() => setIsCreateOpen(true)}>
            <Plus />
            {t('admin.analysis_catalog.add')}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-2">
        <DataTable
          id="admin-analysis-catalog"
          columns={columns}
          data={filteredAnalyses}
          defaultColumnSettings={analysisCatalogDefaultSettings}
          TableFilters={<AnalysisCatalogFilters search={search} onSearchChange={setSearch} />}
          loadingStates={{ total: isLoading, list: isLoading }}
          hasError={!!error}
          pagination={{ type: 'hidden' }}
          total={filteredAnalyses.length}
          enableColumnOrdering
          enableFullscreen
          tableIndexResultPosition="hidden"
        />
        {isCreateOpen && (
          <AnalysisCatalogFormSheet open={isCreateOpen} onOpenChange={setIsCreateOpen} onRefresh={() => mutate()} />
        )}
        {editedAnalysis && (
          <AnalysisCatalogFormSheet
            open={!!editedAnalysis}
            onOpenChange={() => setEditedAnalysis(undefined)}
            analysis={editedAnalysis}
            onRefresh={() => mutate()}
          />
        )}
      </CardContent>
    </Card>
  );
}
