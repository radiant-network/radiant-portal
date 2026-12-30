import { X } from 'lucide-react';

import { Button } from '@/components/base/shadcn/button';
import { useI18n } from '@/components/hooks/i18n';

import GenePanelsSearch from './gene-panels-search';
import GenePanelsSelectionSummary from './gene-panels-selection-summary';

type GenePanelsFiltersProps = {
  search: string;
  onSearchChange: (value: string) => void;
  total: number;
  shown: number;
  selected: number;
  onClearSelection: () => void;
};

function GenePanelsFilters({
  search,
  onSearchChange,
  total,
  shown,
  selected,
  onClearSelection,
}: GenePanelsFiltersProps) {
  const { t } = useI18n();

  return (
    <div className="flex flex-2 flex-wrap items-center gap-3">
      <GenePanelsSearch
        value={search}
        onChange={onSearchChange}
        label={t('admin.gene_panels.list.search')}
        className="w-72"
      />
      {search.length > 0 && (
        <Button variant="link" onClick={() => onSearchChange('')} className="text-sm py-2 px-3 h-8">
          <X size={14} />
          {t('common.actions.clear')}
        </Button>
      )}
      <GenePanelsSelectionSummary
        i18nPrefix="admin.gene_panels.list"
        total={total}
        shown={shown}
        selected={selected}
        onClear={onClearSelection}
      />
    </div>
  );
}
export default GenePanelsFilters;
