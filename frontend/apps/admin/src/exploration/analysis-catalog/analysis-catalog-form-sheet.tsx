import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { z } from 'zod';

import {
  type AnalysisCatalogResult,
  AnalysisCatalogResultCaseTypeCodeEnum,
  AnalysisCatalogResultPriorityCodeEnum,
  type UpdateAnalysisCatalogRequest,
} from '@/api/api';
import MultiSelector from '@/components/base/data-entry/multi-selector/multi-selector';
import type { MultiSelectorOption } from '@/components/base/data-entry/multi-selector/multi-selector.types';
import PriorityIndicator from '@/components/base/indicators/priority-indicator';
import { Button } from '@/components/base/shadcn/button';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel } from '@/components/base/shadcn/form';
import { Input } from '@/components/base/shadcn/input';
import { Label } from '@/components/base/shadcn/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/base/shadcn/select';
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
import { analysisCatalogApi } from '@/utils/api';

import { MAX_CODE_LENGTH, ORGANIZATION_CODE_PATTERN, toCodeCharset } from '../organizations/organizations-utils';
import { useOrganizations } from '../organizations/use-organizations';

import AnalysisCatalogPhenotypesField from './analysis-catalog-phenotypes-field';
import TermAutoComplete from './term-auto-complete';

const termSchema = z.object({ id: z.string(), name: z.string().optional() });

const createFormSchema = z.object({
  code: z.string().min(1, 'required').max(MAX_CODE_LENGTH, 'max_50').regex(ORGANIZATION_CODE_PATTERN, 'invalid_code'),
  name_en: z.string().trim().min(1, 'required'),
  name_fr: z.string().trim().min(1, 'required'),
  case_type_code: z.string().min(1, 'required'),
  priority_code: z.string().min(1, 'required'),
  diagnosis_lab_codes: z.array(z.string()).min(1, 'at_least_one_lab'),
  primary_condition: termSchema.optional(),
  phenotypes: z.array(termSchema).optional(),
});

const editFormSchema = createFormSchema.extend({ code: z.string() });

type FormValues = z.infer<typeof createFormSchema>;

const EMPTY_FORM: FormValues = {
  code: '',
  name_en: '',
  name_fr: '',
  case_type_code: '',
  priority_code: AnalysisCatalogResultPriorityCodeEnum.Routine,
  diagnosis_lab_codes: [],
  primary_condition: undefined,
  phenotypes: [],
};

const ERROR_FIELDS: Record<string, { field: keyof FormValues; message: string }> = {
  diagnosis_lab_codes: { field: 'diagnosis_lab_codes', message: 'unknown_lab' },
  primary_condition: { field: 'primary_condition', message: 'unknown_condition' },
  phenotype_ids: { field: 'phenotypes', message: 'unknown_phenotype' },
};

function toFormValues(analysis: AnalysisCatalogResult): FormValues {
  return {
    code: analysis.code,
    name_en: analysis.name_en,
    name_fr: analysis.name_fr ?? '',
    case_type_code: analysis.case_type_code ?? '',
    priority_code: analysis.priority_code,
    diagnosis_lab_codes: analysis.diagnosis_labs.flatMap(lab => lab.code ?? []),
    primary_condition: analysis.primary_condition?.id
      ? { id: analysis.primary_condition.id, name: analysis.primary_condition.name }
      : undefined,
    phenotypes: analysis.phenotypes.flatMap(phenotype =>
      phenotype.id ? [{ id: phenotype.id, name: phenotype.name }] : [],
    ),
  };
}

/** The update is a full replacement: every field is sent, an empty optional one clears it. */
function toRequest(values: FormValues): UpdateAnalysisCatalogRequest {
  return {
    name_en: values.name_en,
    name_fr: values.name_fr,
    case_type_code: values.case_type_code as UpdateAnalysisCatalogRequest['case_type_code'],
    priority_code: values.priority_code as UpdateAnalysisCatalogRequest['priority_code'],
    diagnosis_lab_codes: values.diagnosis_lab_codes,
    primary_condition: values.primary_condition?.id,
    phenotype_ids: (values.phenotypes ?? []).map(phenotype => phenotype.id),
  };
}

type AnalysisCatalogFormSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  analysis?: AnalysisCatalogResult;
  onRefresh: () => void;
};

function AnalysisCatalogFormSheet({ open, onOpenChange, analysis, onRefresh }: AnalysisCatalogFormSheetProps) {
  const { t } = useI18n();
  const { tenant } = useTenant();
  const { data: organizations, isLoading: isLoadingLabs } = useOrganizations(tenant);

  const isEdit = !!analysis;
  const i18nPrefix = isEdit ? 'admin.analysis_catalog.edit' : 'admin.analysis_catalog.create';
  const formSchema = isEdit ? editFormSchema : createFormSchema;

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: EMPTY_FORM,
  });

  const labOptions = useMemo<MultiSelectorOption[]>(
    () =>
      (organizations ?? [])
        .filter(organization => organization.code && organization.category_code === 'diagnostic_laboratory')
        .map(organization => ({
          value: organization.code!,
          label: (
            <span>
              {organization.code}
              <span className="text-muted-foreground"> — {organization.name}</span>
            </span>
          ),
          badgeLabel: organization.code!,
          searchText: `${organization.code} ${organization.name ?? ''}`.toLowerCase(),
        })),
    [organizations],
  );

  useEffect(() => {
    if (!open) return;
    form.reset(analysis ? toFormValues(analysis) : EMPTY_FORM);
  }, [open, analysis, form]);

  const filterLabOption = (value: string, search: string) => {
    const option = labOptions.find(candidate => candidate.value === value);
    return String(option?.searchText ?? value).includes(search.toLowerCase()) ? 1 : 0;
  };

  const onSubmit = async (values: FormValues) => {
    try {
      if (analysis) {
        await analysisCatalogApi.updateAnalysisCatalog(tenant, analysis.code, toRequest(values));
      } else {
        await analysisCatalogApi.createAnalysisCatalog(tenant, { code: values.code, ...toRequest(values) });
      }
      toast.success(t(`${i18nPrefix}.notifications.success`));
      onRefresh();
      onOpenChange(false);
    } catch (error: any) {
      const status = error?.response?.status;
      const errorField = error?.response?.data?.detail?.field;
      if (!isEdit && status === 409 && errorField === 'code') {
        form.setError('code', { message: 'analysis_code_exists' });
        return;
      }
      if (status === 422 && ERROR_FIELDS[errorField]) {
        const { field, message } = ERROR_FIELDS[errorField];
        form.setError(field, { message });
        return;
      }
      toast.error(t(`${i18nPrefix}.notifications.errors.default`));
      onRefresh();
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex flex-col gap-0 p-0 max-sm:w-full sm:max-w-[560px]">
        <SheetHeader className="border-b p-6">
          <SheetTitle>{t(`${i18nPrefix}.title`)}</SheetTitle>
          <SheetDescription>{t('admin.analysis_catalog.form_description')}</SheetDescription>
        </SheetHeader>
        <Form {...form}>
          <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              {isEdit ? (
                <div className="space-y-2.5">
                  <Label htmlFor="analysis-catalog-code">{t('admin.analysis_catalog.fields.code')}</Label>
                  <Input id="analysis-catalog-code" value={analysis.code} readOnly disabled />
                  <p className="text-sm text-muted-foreground">{t('admin.analysis_catalog.fields.code_hint')}</p>
                </div>
              ) : (
                <FormField
                  control={form.control}
                  schema={formSchema}
                  name="code"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('admin.analysis_catalog.fields.code')}</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          maxLength={MAX_CODE_LENGTH}
                          onChange={event => field.onChange(toCodeCharset(event.target.value))}
                        />
                      </FormControl>
                      <FormDescription>{t('admin.analysis_catalog.fields.code_hint')}</FormDescription>
                    </FormItem>
                  )}
                />
              )}
              <FormField
                control={form.control}
                schema={formSchema}
                name="name_en"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('admin.analysis_catalog.fields.name_en')}</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                schema={formSchema}
                name="name_fr"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('admin.analysis_catalog.fields.name_fr')}</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                schema={formSchema}
                name="case_type_code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('admin.analysis_catalog.fields.case_type')}</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="w-full" data-cy="case-type-select">
                          <SelectValue placeholder={t('admin.analysis_catalog.fields.case_type_placeholder')} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {Object.values(AnalysisCatalogResultCaseTypeCodeEnum).map(code => (
                          <SelectItem key={code} value={code}>
                            {t(`admin.analysis_catalog.case_types.${code}`)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                schema={formSchema}
                name="priority_code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('admin.analysis_catalog.fields.priority')}</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {Object.values(AnalysisCatalogResultPriorityCodeEnum).map(code => (
                          <SelectItem key={code} value={code}>
                            <PriorityIndicator size="sm" code={code} />
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                schema={formSchema}
                name="diagnosis_lab_codes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('admin.analysis_catalog.fields.diagnosis_labs')}</FormLabel>
                    <FormControl>
                      <MultiSelector
                        options={labOptions}
                        defaultOptions={labOptions}
                        value={field.value}
                        onChange={field.onChange}
                        disabled={isLoadingLabs}
                        openOnFocus
                        hidePlaceholderWhenSelected
                        multiline
                        placeholder={t('admin.analysis_catalog.fields.diagnosis_labs_placeholder')}
                        commandProps={{ filter: filterLabOption }}
                        inputProps={{ 'aria-label': t('admin.analysis_catalog.fields.diagnosis_labs') }}
                        emptyIndicator={
                          <p className="p-2 text-center text-sm text-muted-foreground">{t('common.table.no_result')}</p>
                        }
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                schema={formSchema}
                name="primary_condition"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('admin.analysis_catalog.fields.primary_condition')}</FormLabel>
                    <FormControl>
                      <TermAutoComplete
                        ontology="mondo"
                        value={field.value}
                        onChange={field.onChange}
                        placeholder={t('admin.analysis_catalog.fields.primary_condition_placeholder')}
                        aria-label={t('admin.analysis_catalog.fields.primary_condition')}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                schema={formSchema}
                name="phenotypes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('admin.analysis_catalog.fields.phenotypes')}</FormLabel>
                    <FormDescription>{t('admin.analysis_catalog.fields.phenotypes_hint')}</FormDescription>
                    <FormControl>
                      <AnalysisCatalogPhenotypesField
                        value={field.value ?? []}
                        onChange={field.onChange}
                        aria-label={t('admin.analysis_catalog.fields.phenotypes')}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>
            <SheetFooter className="border-t p-6 flex-row justify-end space-x-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {t(`${i18nPrefix}.submit`)}
              </Button>
            </SheetFooter>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  );
}
export default AnalysisCatalogFormSheet;
