import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

import { Badge } from '@/components/base/shadcn/badge';
import { Button } from '@/components/base/shadcn/button';
import { useI18n } from '@/components/hooks/i18n';
import { thousandNumberFormat } from '@/components/lib/number-format';

import type { GeneRef } from './gene-panels-utils';

type GenePanelChangeCountsProps = {
  addedCount: number;
  removedCount: number;
};

export function GenePanelChangeCounts({ addedCount, removedCount }: GenePanelChangeCountsProps) {
  const { t } = useI18n();

  return (
    <span className="flex items-center gap-1.5">
      <Badge variant="green">
        {t('admin.gene_panels.genes.added', { count: addedCount, value: thousandNumberFormat(addedCount) })}
      </Badge>
      <Badge variant="red">
        {t('admin.gene_panels.genes.removed', { count: removedCount, value: thousandNumberFormat(removedCount) })}
      </Badge>
    </span>
  );
}

type GeneBadgesProps = {
  title: string;
  genes: GeneRef[];
  variant: 'green' | 'red';
};

function GeneBadges({ title, genes, variant }: GeneBadgesProps) {
  const { t } = useI18n();

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{title}</p>
      {genes.length === 0 ? (
        <span className="text-sm text-muted-foreground">{t('common.components.empty_cell')}</span>
      ) : (
        <ul className="flex max-h-60 flex-wrap gap-1 overflow-y-auto">
          {genes.map(gene => (
            <li key={gene.ensembl_id}>
              <Badge variant={variant}>{gene.symbol}</Badge>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type GenePanelChangesProps = {
  added: GeneRef[];
  removed: GeneRef[];
};

function GenePanelChanges({ added, removed }: GenePanelChangesProps) {
  const { t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <GenePanelChangeCounts addedCount={added.length} removedCount={removed.length} />
        <Button type="button" variant="link" size="xs" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
          {t('admin.gene_panels.details')}
          {isOpen ? <ChevronDown /> : <ChevronRight />}
        </Button>
      </div>
      {isOpen && (
        <div className="grid gap-4 sm:grid-cols-2">
          <GeneBadges
            title={t('admin.gene_panels.genes.added_title', { value: thousandNumberFormat(added.length) })}
            genes={added}
            variant="green"
          />
          <GeneBadges
            title={t('admin.gene_panels.genes.removed_title', { value: thousandNumberFormat(removed.length) })}
            genes={removed}
            variant="red"
          />
        </div>
      )}
    </div>
  );
}
export default GenePanelChanges;
