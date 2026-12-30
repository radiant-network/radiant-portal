import { ChevronDown, X } from 'lucide-react';

import type { GenePanelSummary } from '@/api/api';
import { Button } from '@/components/base/shadcn/button';
import { ButtonGroup } from '@/components/base/shadcn/button-group';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/base/shadcn/dropdown-menu';
import { Skeleton } from '@/components/base/shadcn/skeleton';
import { useI18n } from '@/components/hooks/i18n';
import { useTenant } from '@/components/hooks/use-tenant';
import { formatDate } from '@/components/lib/date';
import { thousandNumberFormat } from '@/components/lib/number-format';

import { useGenePanel } from './use-gene-panels';

type VersionOptionsProps = {
  panelId: number;
  versions: number[];
  onToggleVersion: (version: number) => void;
};

function VersionOptions({ panelId, versions, onToggleVersion }: VersionOptionsProps) {
  const { t } = useI18n();
  const { tenant } = useTenant();
  const { data: panel, error } = useGenePanel(tenant, panelId);

  if (error) return <p className="p-2 text-sm text-muted-foreground">{t('admin.gene_panels.versions.error')}</p>;
  if (!panel) return <Skeleton className="m-2 h-5 w-48" />;

  return panel.versions.map(({ version, created_on, gene_count }) => (
    <DropdownMenuCheckboxItem
      key={version}
      checked={versions.includes(version)}
      onSelect={event => event.preventDefault()}
      onCheckedChange={() => onToggleVersion(version)}
    >
      <span className="mr-3">
        v{version}
        {version === panel.version && ` (${t('admin.gene_panels.versions.current').toLowerCase()})`}
        <span className="ml-2 text-muted-foreground">
          {[
            formatDate(created_on, t('common.date.year_month_day')),
            t('admin.gene_panels.genes.total', { count: gene_count, value: thousandNumberFormat(gene_count) }),
          ].join(' · ')}
        </span>
      </span>
    </DropdownMenuCheckboxItem>
  ));
}

type GenePanelsComparePanelChipProps = {
  panel: GenePanelSummary;
  versions: number[];
  onToggleVersion: (version: number) => void;
  onRemove: () => void;
};

function GenePanelsComparePanelChip({ panel, versions, onToggleVersion, onRemove }: GenePanelsComparePanelChipProps) {
  const { t } = useI18n();

  return (
    <ButtonGroup>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="sm" variant="outline" aria-label={t('a11y.gene_panels.choose_versions', { code: panel.code })}>
            <span className="font-semibold">{panel.code}</span>
            {versions.map(version => `v${version}`).join(', ')}
            <ChevronDown />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="max-h-80 overflow-y-auto">
          <VersionOptions panelId={panel.id} versions={versions} onToggleVersion={onToggleVersion} />
        </DropdownMenuContent>
      </DropdownMenu>
      <Button
        iconOnly
        size="sm"
        variant="outline"
        aria-label={t('a11y.gene_panels.remove_panel', { code: panel.code })}
        onClick={onRemove}
      >
        <X />
      </Button>
    </ButtonGroup>
  );
}
export default GenePanelsComparePanelChip;
