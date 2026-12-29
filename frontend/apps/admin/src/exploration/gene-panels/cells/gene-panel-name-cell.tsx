import { Check } from 'lucide-react';

import type { GenePanelSummary } from '@/api/api';
import AnchorLink from '@/components/base/navigation/anchor-link';
import { Badge } from '@/components/base/shadcn/badge';
import { useI18n } from '@/components/hooks/i18n';

import { localizedPanelName } from '../gene-panels-utils';

type GenePanelNameCellProps = {
  panel: GenePanelSummary;
  /** Gene that the list was searched for and that the panel contains. */
  matchedGene?: string;
  hgncChangesCount: number;
  onOpen: () => void;
};

function GenePanelNameCell({ panel, matchedGene, hgncChangesCount, onOpen }: GenePanelNameCellProps) {
  const { t, language } = useI18n();

  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-2">
        <AnchorLink component="button" size="sm" className="w-fit font-semibold" onClick={onOpen}>
          {panel.code}
        </AnchorLink>
        {matchedGene && (
          <Badge variant="green">
            <Check />
            {t('admin.gene_panels.list.contains', { symbol: matchedGene })}
          </Badge>
        )}
        {hgncChangesCount > 0 && (
          <Badge variant="amber">{t('admin.gene_panels.hgnc.changes', { count: hgncChangesCount })}</Badge>
        )}
      </div>
      <span className="truncate text-sm text-muted-foreground">{localizedPanelName(panel, language)}</span>
    </div>
  );
}
export default GenePanelNameCell;
