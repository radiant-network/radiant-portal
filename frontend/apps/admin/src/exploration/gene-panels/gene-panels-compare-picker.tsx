import { useState } from 'react';
import { CirclePlus } from 'lucide-react';

import type { GenePanelSummary } from '@/api/api';
import CheckboxFilter from '@/components/base/checkboxes/checkbox-filter';
import { Badge } from '@/components/base/shadcn/badge';
import { Button } from '@/components/base/shadcn/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/base/shadcn/popover';
import { Separator } from '@/components/base/shadcn/separator';
import { useI18n } from '@/components/hooks/i18n';

import GenePanelsSearch from './gene-panels-search';
import { localizedPanelName, matchesPanel } from './gene-panels-utils';

type GenePanelsComparePickerProps = {
  panels: GenePanelSummary[];
  comparedIds: number[];
  onAdd: (panels: GenePanelSummary[]) => void;
  onRemove: (panelIds: number[]) => void;
};

function GenePanelsComparePicker({ panels, comparedIds, onAdd, onRemove }: GenePanelsComparePickerProps) {
  const { t, language } = useI18n();
  const [search, setSearch] = useState('');

  const shownPanels = panels.filter(panel => matchesPanel(panel, search));
  const isAllCompared = shownPanels.length > 0 && shownPanels.every(panel => comparedIds.includes(panel.id));

  return (
    <Popover onOpenChange={() => setSearch('')}>
      <PopoverTrigger asChild>
        <Button size="sm" variant="outline" className="border-dashed">
          <CirclePlus />
          {t('admin.gene_panels.compare.panels')}
          {comparedIds.length > 0 && <Badge variant="secondary">{comparedIds.length}</Badge>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-96 space-y-3">
        <GenePanelsSearch
          value={search}
          onChange={setSearch}
          label={t('admin.gene_panels.compare.search_panel')}
          className="w-full"
        />
        {shownPanels.length > 0 ? (
          <>
            <CheckboxFilter
              fluid
              label={t('admin.gene_panels.compare.select_all')}
              checked={isAllCompared}
              onCheckedChange={() => (isAllCompared ? onRemove(shownPanels.map(({ id }) => id)) : onAdd(shownPanels))}
            />
            <Separator />
            <div className="max-h-72 space-y-3 overflow-y-auto">
              {shownPanels.map(panel => (
                <CheckboxFilter
                  key={panel.id}
                  fluid
                  label={panel.code}
                  description={localizedPanelName(panel, language)}
                  checked={comparedIds.includes(panel.id)}
                  onCheckedChange={() => (comparedIds.includes(panel.id) ? onRemove([panel.id]) : onAdd([panel]))}
                />
              ))}
            </div>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">{t('common.table.no_result')}</p>
        )}
      </PopoverContent>
    </Popover>
  );
}
export default GenePanelsComparePicker;
