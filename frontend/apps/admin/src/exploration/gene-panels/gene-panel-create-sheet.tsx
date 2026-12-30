import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';

import type { GenePanelSummary } from '@/api/api';
import { Badge } from '@/components/base/shadcn/badge';
import { Button } from '@/components/base/shadcn/button';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel } from '@/components/base/shadcn/form';
import { Input } from '@/components/base/shadcn/input';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/base/shadcn/sheet';
import { useI18n } from '@/components/hooks/i18n';
import { useTenant } from '@/components/hooks/use-tenant';
import { thousandNumberFormat } from '@/components/lib/number-format';
import { genePanelsApi } from '@/utils/api';

import { MAX_CODE_LENGTH } from '../organizations/organizations-utils';

import GenePanelFormFields, { informationSchema } from './gene-panel-form-fields';
import GenePanelUploadDialog from './gene-panel-upload-dialog';
import { type GeneRef, PANEL_CODE_PATTERN, sortGenes, toDuplicateCode, toPanelCode } from './gene-panels-utils';
import { useGenePanelVersionGenes } from './use-gene-panels';

const geneSchema = z.object({ ensembl_id: z.string(), symbol: z.string() });

function buildFormSchema(panels: GenePanelSummary[]) {
  const usedCodes = new Set(panels.map(panel => panel.code.toUpperCase()));
  return informationSchema.extend({
    code: z
      .string()
      .min(1, 'required')
      .max(MAX_CODE_LENGTH, 'max_50')
      .regex(PANEL_CODE_PATTERN, 'invalid_code')
      .refine(code => !usedCodes.has(code), 'panel_code_exists'),
    genes: z.array(geneSchema).min(1, 'at_least_one_gene'),
  });
}

type FormValues = z.infer<ReturnType<typeof buildFormSchema>>;

type GenePanelCreateSheetProps = {
  panels: GenePanelSummary[];
  /** Panel to duplicate. */
  source?: GenePanelSummary;
  onClose: () => void;
  onSaved: () => void;
};

function GenePanelCreateSheet({ panels, source, onClose, onSaved }: GenePanelCreateSheetProps) {
  const { t } = useI18n();
  const { tenant } = useTenant();
  const { data: sourceGenes, error: sourceError } = useGenePanelVersionGenes(
    tenant,
    source && { panelId: source.id, version: source.version },
  );

  const formSchema = buildFormSchema(panels);
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      code: source ? toDuplicateCode(source.code) : '',
      name_en: source ? t('admin.gene_panels.duplicate.label', { label: source.name_en }) : '',
      name_fr: source?.name_fr ? t('admin.gene_panels.duplicate.label', { label: source.name_fr }) : '',
      description: source?.description ?? '',
      genes: [],
    },
  });
  const isLoadingSource = !!source && !sourceGenes && !sourceError;

  const getEmptyMessage = () => {
    if (isLoadingSource) return t('admin.gene_panels.genes.loading');
    if (sourceError) return t('admin.gene_panels.genes.error');
    return t('admin.gene_panels.genes.none');
  };

  useEffect(() => {
    if (sourceGenes) {
      form.setValue(
        'genes',
        sourceGenes.map(({ ensembl_id, symbol }) => ({ ensembl_id, symbol })),
      );
    }
  }, [sourceGenes]);

  const setGenes = (genes: GeneRef[]) =>
    form.setValue('genes', sortGenes(genes), { shouldDirty: true, shouldValidate: genes.length > 0 });

  const handleAddGenes = (genes: GeneRef[]) => {
    const listed = form.getValues('genes');
    const listedIds = new Set(listed.map(gene => gene.ensembl_id));
    const newGenes = genes.filter(gene => !listedIds.has(gene.ensembl_id));
    setGenes([...listed, ...newGenes]);
    if (newGenes.length < genes.length) {
      toast.info(t('admin.gene_panels.genes.already_listed', { count: genes.length - newGenes.length }));
    }
  };

  const onSubmit = async ({ genes, ...values }: FormValues) => {
    try {
      const { data } = await genePanelsApi.createGenePanel(tenant, {
        ...values,
        gene_ids: genes.map(gene => gene.ensembl_id),
        note: source?.version
          ? t('admin.gene_panels.duplicate.note', { code: source.code, version: source.version })
          : t('admin.gene_panels.create.note'),
        source_panel_id: source?.id,
      });
      toast.success(t('admin.gene_panels.create.notifications.success', { code: values.code }));
      if (!data.filters_refreshed) toast.warning(t('admin.gene_panels.filters_not_refreshed'));
      onSaved();
      onClose();
    } catch (error: any) {
      const { status, data } = error?.response ?? {};
      if (status === 409 && data?.detail?.field === 'code') {
        form.setError('code', { message: 'panel_code_exists' });
        return;
      }
      toast.error(
        t(
          status === 422 && data?.detail?.gene_ids
            ? 'admin.gene_panels.genes.unknown'
            : 'admin.gene_panels.create.notifications.errors.default',
          { genes: data?.detail?.gene_ids?.join(', ') },
        ),
      );
    }
  };

  return (
    <Sheet open onOpenChange={onClose}>
      <SheetContent side="right" className="flex flex-col gap-0 p-0 max-sm:w-full sm:max-w-3xl">
        <SheetHeader className="border-b p-6">
          <SheetTitle>{t('admin.gene_panels.create.title')}</SheetTitle>
          <SheetDescription>{t('admin.gene_panels.create.description')}</SheetDescription>
        </SheetHeader>
        <Form {...form}>
          <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              <FormField
                control={form.control}
                schema={formSchema}
                name="code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('admin.gene_panels.fields.code')}</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        maxLength={MAX_CODE_LENGTH}
                        onChange={event => field.onChange(toPanelCode(event.target.value))}
                      />
                    </FormControl>
                    <FormDescription>{t('admin.gene_panels.fields.code_hint')}</FormDescription>
                  </FormItem>
                )}
              />
              <GenePanelFormFields schema={formSchema} hasFrenchLabel={!!source?.name_fr} />
              <FormField
                control={form.control}
                schema={formSchema}
                name="genes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('admin.gene_panels.fields.genes')}</FormLabel>
                    <FormDescription>{t('admin.gene_panels.fields.genes_hint')}</FormDescription>
                    <FormControl>
                      <div role="group" aria-label={t('admin.gene_panels.fields.genes')} className="space-y-3">
                        <div className="flex items-center gap-3">
                          <GenePanelUploadDialog onAdd={handleAddGenes} />
                          {field.value.length > 0 && (
                            <>
                              <Badge variant="secondary">
                                {t('admin.gene_panels.genes.total', {
                                  count: field.value.length,
                                  value: thousandNumberFormat(field.value.length),
                                })}
                              </Badge>
                              <Button type="button" variant="link" size="xs" onClick={() => setGenes([])}>
                                {t('admin.gene_panels.genes.remove_all')}
                              </Button>
                            </>
                          )}
                        </div>
                        {field.value.length > 0 ? (
                          <ul className="flex max-h-80 flex-wrap gap-1.5 overflow-y-auto">
                            {field.value.map(gene => (
                              <li key={gene.ensembl_id}>
                                <Badge variant="secondary">
                                  {gene.symbol}
                                  <button
                                    type="button"
                                    className="cursor-pointer opacity-65 hover:opacity-100"
                                    aria-label={t('a11y.gene_panels.remove_gene', { symbol: gene.symbol })}
                                    onClick={() =>
                                      setGenes(field.value.filter(({ ensembl_id }) => ensembl_id !== gene.ensembl_id))
                                    }
                                  >
                                    <X />
                                  </button>
                                </Badge>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
                            {getEmptyMessage()}
                          </p>
                        )}
                      </div>
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>
            <SheetFooter className="border-t p-6 flex-row justify-end space-x-2">
              <Button type="button" variant="outline" onClick={onClose}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting || isLoadingSource}>
                {t('admin.gene_panels.create.submit')}
              </Button>
            </SheetFooter>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  );
}
export default GenePanelCreateSheet;
