import type { GenePanelDetail } from '@/api/api';
import { useI18n } from '@/components/hooks/i18n';

import { localizedPanelName } from './gene-panels-utils';

type GenePanelReadOnlyInformationProps = {
  panel: GenePanelDetail;
};

function GenePanelReadOnlyInformation({ panel }: GenePanelReadOnlyInformationProps) {
  const { t, language } = useI18n();

  const rows = [
    { label: t('admin.gene_panels.fields.code'), value: panel.code },
    { label: t('admin.gene_panels.fields.label'), value: localizedPanelName(panel, language) },
    { label: t('admin.gene_panels.fields.description'), value: panel.description },
  ];

  return (
    <dl className="flex-1 space-y-6 overflow-y-auto p-6">
      {rows.map(({ label, value }) => (
        <div key={label} className="space-y-1">
          <dt className="text-sm font-medium">{label}</dt>
          <dd className="whitespace-pre-line text-sm text-muted-foreground">
            {value || t('common.components.empty_cell')}
          </dd>
        </div>
      ))}
    </dl>
  );
}
export default GenePanelReadOnlyInformation;
