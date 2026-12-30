import { useFormContext } from 'react-hook-form';
import { z } from 'zod';

import { FormControl, FormDescription, FormField, FormItem, FormLabel } from '@/components/base/shadcn/form';
import { Input } from '@/components/base/shadcn/input';
import { Textarea } from '@/components/base/shadcn/textarea';
import { useI18n } from '@/components/hooks/i18n';

export const informationSchema = z.object({
  name_en: z.string().trim().min(1, 'required'),
  name_fr: z.string().trim(),
  description: z.string().trim(),
});

export type InformationValues = z.infer<typeof informationSchema>;

type GenePanelFormFieldsProps = {
  schema: z.ZodObject<any>;
  /** A panel without a French label shows one label to everyone, so one field is enough. */
  hasFrenchLabel: boolean;
};

function GenePanelFormFields({ schema, hasFrenchLabel }: GenePanelFormFieldsProps) {
  const { t } = useI18n();
  const { control } = useFormContext<InformationValues>();

  return (
    <>
      <FormField
        control={control}
        schema={schema}
        name="name_en"
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              {t(hasFrenchLabel ? 'admin.gene_panels.fields.label_en' : 'admin.gene_panels.fields.label')}
            </FormLabel>
            <FormControl>
              <Input {...field} />
            </FormControl>
            {!hasFrenchLabel && <FormDescription>{t('admin.gene_panels.fields.label_hint')}</FormDescription>}
          </FormItem>
        )}
      />
      {hasFrenchLabel && (
        <FormField
          control={control}
          schema={null}
          name="name_fr"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('admin.gene_panels.fields.label_fr')}</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
            </FormItem>
          )}
        />
      )}
      <FormField
        control={control}
        schema={null}
        name="description"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t('admin.gene_panels.fields.description')}</FormLabel>
            <FormControl>
              <Textarea rows={3} placeholder={t('admin.gene_panels.fields.description_placeholder')} {...field} />
            </FormControl>
          </FormItem>
        )}
      />
    </>
  );
}
export default GenePanelFormFields;
