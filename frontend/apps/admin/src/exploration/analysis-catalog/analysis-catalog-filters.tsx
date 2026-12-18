import { Search, X } from 'lucide-react';

import { Button } from '@/components/base/shadcn/button';
import { Input } from '@/components/base/shadcn/input';
import { useI18n } from '@/components/hooks/i18n';

type AnalysisCatalogFiltersProps = {
  search: string;
  onSearchChange: (value: string) => void;
};

function AnalysisCatalogFilters({ search, onSearchChange }: AnalysisCatalogFiltersProps) {
  const { t } = useI18n();

  return (
    <div className="flex flex-2 flex-wrap items-center gap-3">
      <Input
        size="sm"
        startIcon={Search}
        placeholder={t('admin.analysis_catalog.filters.search_placeholder')}
        aria-label={t('admin.analysis_catalog.filters.search_placeholder')}
        value={search}
        onChange={e => onSearchChange(e.target.value)}
        className="w-72"
      />
      {search.length > 0 && (
        <Button variant="link" onClick={() => onSearchChange('')} className="text-sm py-2 px-3 h-8">
          <X size={14} />
          {t('common.actions.clear')}
        </Button>
      )}
    </div>
  );
}
export default AnalysisCatalogFilters;
