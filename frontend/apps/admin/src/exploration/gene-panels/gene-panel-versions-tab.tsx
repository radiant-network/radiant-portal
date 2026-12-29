import { useState } from 'react';
import { Blend, Download } from 'lucide-react';

import type { GenePanelDetail, GenePanelVersion } from '@/api/api';
import { Badge } from '@/components/base/shadcn/badge';
import { Checkbox } from '@/components/base/shadcn/checkbox';
import { useI18n } from '@/components/hooks/i18n';
import { formatDate } from '@/components/lib/date';
import { thousandNumberFormat } from '@/components/lib/number-format';
import { cn } from '@/components/lib/utils';

import GenePanelChanges from './gene-panel-changes';
import GenePanelReadFooter from './gene-panel-read-footer';
import GenePanelsSelectionSummary from './gene-panels-selection-summary';
import GenePanelsToolbarButton from './gene-panels-toolbar-button';
import type { PanelVersionRef } from './gene-panels-utils';
import { useGenePanelsExport } from './use-gene-panels-export';

type VersionCardProps = {
  version: GenePanelVersion;
  isCurrent: boolean;
  isSelected: boolean;
  onToggle: () => void;
};

function VersionCard({ version, isCurrent, isSelected, onToggle }: VersionCardProps) {
  const { t } = useI18n();

  const publication = [formatDate(version.created_on, t('common.date.year_month_day')), version.author]
    .filter(Boolean)
    .join(' · ');

  return (
    <li className={cn('space-y-2 rounded-md border p-4', isCurrent && 'border-primary', isSelected && 'bg-muted')}>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Checkbox
          checked={isSelected}
          aria-label={t('a11y.gene_panels.select_version', { version: version.version })}
          onCheckedChange={onToggle}
        />
        <span className="font-semibold">v{version.version}</span>
        {isCurrent && <Badge>{t('admin.gene_panels.versions.current')}</Badge>}
        <Badge variant="secondary">
          {t('admin.gene_panels.genes.total', {
            count: version.gene_count,
            value: thousandNumberFormat(version.gene_count),
          })}
        </Badge>
        <span className="text-muted-foreground">{publication}</span>
      </div>
      <p className="whitespace-pre-line text-sm">{version.note}</p>
      {(version.added.length > 0 || version.removed.length > 0) && (
        <GenePanelChanges added={version.added} removed={version.removed} />
      )}
    </li>
  );
}

type GenePanelVersionsTabProps = {
  panel: GenePanelDetail;
  canManage: boolean;
  onClose: () => void;
  onDelete: () => void;
  onCompare: (sets: PanelVersionRef[]) => void;
};

function GenePanelVersionsTab({ panel, canManage, onClose, onDelete, onCompare }: GenePanelVersionsTabProps) {
  const { t } = useI18n();
  const exportPanels = useGenePanelsExport();
  const [selected, setSelected] = useState<number[]>([]);

  const selectedVersions = [...selected].sort((a, b) => a - b);
  const isAllSelected = panel.versions.length > 0 && selected.length === panel.versions.length;

  const toggleVersion = (version: number) =>
    setSelected(selected.includes(version) ? selected.filter(value => value !== version) : [...selected, version]);

  return (
    <>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Checkbox
              checked={isAllSelected}
              aria-label={t('a11y.gene_panels.select_all_versions')}
              onCheckedChange={() => setSelected(isAllSelected ? [] : panel.versions.map(({ version }) => version))}
            />
            <GenePanelsSelectionSummary
              i18nPrefix="admin.gene_panels.versions"
              total={panel.versions.length}
              selected={selected.length}
              onClear={() => setSelected([])}
            />
          </div>
          <div className="flex items-center gap-2">
            <GenePanelsToolbarButton
              onClick={() => onCompare(selectedVersions.map(version => ({ panelId: panel.id, version })))}
              disabledReason={selected.length < 2 ? t('admin.gene_panels.versions.select_two') : undefined}
            >
              <Blend />
              {t('admin.gene_panels.compare.action')}
            </GenePanelsToolbarButton>
            <GenePanelsToolbarButton
              onClick={() => exportPanels([{ panel_id: panel.id, versions: selectedVersions }])}
              disabledReason={selected.length === 0 ? t('admin.gene_panels.versions.select_one') : undefined}
            >
              <Download />
              {t('admin.gene_panels.export.action')}
            </GenePanelsToolbarButton>
          </div>
        </div>
        <ol className="space-y-3">
          {panel.versions.map(version => (
            <VersionCard
              key={version.version}
              version={version}
              isCurrent={version.version === panel.version}
              isSelected={selected.includes(version.version)}
              onToggle={() => toggleVersion(version.version)}
            />
          ))}
        </ol>
      </div>
      <GenePanelReadFooter canManage={canManage} onClose={onClose} onDelete={onDelete} />
    </>
  );
}
export default GenePanelVersionsTab;
