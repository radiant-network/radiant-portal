import { Plus } from 'lucide-react';

import UploadIdDialog, { type UploadIdEntry } from '@/components/base/dialog/upload-id-dialog';
import { Button, type ButtonProps } from '@/components/base/shadcn/button';
import { useI18n } from '@/components/hooks/i18n';
import { useTenant } from '@/components/hooks/use-tenant';
import { genePanelsApi } from '@/utils/api';

import type { GeneRef } from './gene-panels-utils';

type GenePanelUploadDialogProps = {
  onAdd: (genes: GeneRef[]) => void;
  variant?: ButtonProps['variant'];
};

function GenePanelUploadDialog({ onAdd, variant = 'outline' }: GenePanelUploadDialogProps) {
  const { t } = useI18n();
  const { tenant } = useTenant();

  const matchIdentifiers = async (inputs: string[]) => {
    const { data } = await genePanelsApi.matchGenePanelGenes(tenant, { inputs });
    const matched = new Map<string, UploadIdEntry>();
    data.matched.forEach(({ entry, genes }) =>
      genes.forEach(({ ensembl_id, symbol }) => {
        if (!matched.has(ensembl_id)) matched.set(ensembl_id, { entry, symbol, ensembl_gene_id: ensembl_id });
      }),
    );
    return { matched: [...matched.values()], unmatched: data.unmatched };
  };

  return (
    <UploadIdDialog
      variant="symbol"
      trigger={
        <Button type="button" size="sm" variant={variant}>
          <Plus />
          {t('admin.gene_panels.genes.add')}
        </Button>
      }
      matchIdentifiers={matchIdentifiers}
      onSubmit={matched =>
        onAdd(matched.map(({ ensembl_gene_id, symbol }) => ({ ensembl_id: ensembl_gene_id, symbol })))
      }
      defaultSummaryOpen
    />
  );
}
export default GenePanelUploadDialog;
