import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import isEqual from 'lodash/isEqual';
import { toast } from 'sonner';

import type { GenePanelDetail } from '@/api/api';
import { Alert, AlertDescription } from '@/components/base/shadcn/alert';
import { Button } from '@/components/base/shadcn/button';
import { Form } from '@/components/base/shadcn/form';
import { Input } from '@/components/base/shadcn/input';
import { Label } from '@/components/base/shadcn/label';
import { SheetFooter } from '@/components/base/shadcn/sheet';
import { useI18n } from '@/components/hooks/i18n';
import { useTenant } from '@/components/hooks/use-tenant';
import { genePanelsApi } from '@/utils/api';

import GenePanelFormFields, { informationSchema, type InformationValues } from './gene-panel-form-fields';

type GenePanelInformationTabProps = {
  panel: GenePanelDetail;
  onClose: () => void;
  onDelete: () => void;
  onSaved: () => void;
};

function GenePanelInformationTab({ panel, onClose, onDelete, onSaved }: GenePanelInformationTabProps) {
  const { t } = useI18n();
  const { tenant } = useTenant();

  const savedValues: InformationValues = {
    name_en: panel.name_en,
    name_fr: panel.name_fr ?? '',
    description: panel.description ?? '',
  };
  const form = useForm<InformationValues>({ resolver: zodResolver(informationSchema), defaultValues: savedValues });

  const onSubmit = async (values: InformationValues) => {
    if (isEqual(values, savedValues)) {
      onClose();
      return;
    }
    try {
      await genePanelsApi.updateGenePanel(tenant, panel.id, values);
      toast.success(t('admin.gene_panels.edit.notifications.success', { code: panel.code }));
      onSaved();
      onClose();
    } catch {
      toast.error(t('admin.gene_panels.edit.notifications.errors.default'));
    }
  };

  return (
    <Form {...form}>
      <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex min-h-0 flex-1 flex-col">
        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          <div className="space-y-2.5">
            <Label htmlFor="gene-panel-code">{t('admin.gene_panels.fields.code')}</Label>
            <Input id="gene-panel-code" value={panel.code} readOnly disabled />
            <p className="text-sm text-muted-foreground">{t('admin.gene_panels.fields.code_read_only')}</p>
          </div>
          <GenePanelFormFields schema={informationSchema} hasFrenchLabel={!!panel.name_fr} />
          <Alert variant="info" bordered>
            <AlertDescription>{t('admin.gene_panels.edit.no_version')}</AlertDescription>
          </Alert>
        </div>
        <SheetFooter className="border-t p-6 flex-row items-center justify-between sm:justify-between">
          <Button type="button" variant="destructive" onClick={onDelete}>
            {t('admin.gene_panels.delete.action')}
          </Button>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {t('admin.gene_panels.edit.submit')}
            </Button>
          </div>
        </SheetFooter>
      </form>
    </Form>
  );
}
export default GenePanelInformationTab;
