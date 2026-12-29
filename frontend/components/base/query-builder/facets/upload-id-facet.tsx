import { UploadIcon } from 'lucide-react';

import { type GeneResult, SqonOpEnum } from '@/api/api';
import UploadIdDialog, { type UploadIdMatches } from '@/components/base/dialog/upload-id-dialog';
import { Button } from '@/components/base/shadcn/button';
import { useI18n } from '@/components/hooks/i18n';
import { useTenant } from '@/components/hooks/use-tenant';
import { genesApi } from '@/utils/api';

import { QBActionType, useQBDispatch } from '../hooks/use-query-builder';

type UploadIdModalProps = {
  variant: string;
};

function toMatches(identifiers: string[], genes: GeneResult[]): UploadIdMatches {
  const findIdentifier = (...names: (string | undefined)[]) => {
    const lowerCaseNames = names.map(name => name?.toLowerCase());
    return identifiers.find(identifier => lowerCaseNames.includes(identifier.toLowerCase()));
  };
  const matchedNames = new Set(
    genes.flatMap(gene => [gene.symbol?.toLowerCase(), gene.ensembl_gene_id?.toLowerCase()].filter(Boolean)),
  );

  return {
    matched: genes.map(gene => ({
      entry: findIdentifier(gene.symbol, gene.ensembl_gene_id) ?? gene.symbol ?? '',
      symbol: gene.symbol ?? '',
      ensembl_gene_id: gene.ensembl_gene_id ?? '',
    })),
    unmatched: [...new Set(identifiers)].filter(identifier => !matchedNames.has(identifier.toLowerCase())),
  };
}

function UploadIdModal({ variant }: UploadIdModalProps) {
  const { t } = useI18n();
  const { tenant } = useTenant();
  const dispatch = useQBDispatch();

  const matchIdentifiers = async (identifiers: string[]) => {
    const response = await genesApi.geneSearch(tenant, { inputs: identifiers });
    return toMatches(identifiers, response.data);
  };

  return (
    <UploadIdDialog
      variant={variant}
      trigger={
        <Button size="sm" className="w-full mb-2" data-cy={`upload-list-button-${variant}`}>
          <UploadIcon />
          {t(`common.upload_id.${variant}.button`)}
        </Button>
      }
      matchIdentifiers={matchIdentifiers}
      onSubmit={matched =>
        dispatch({
          type: QBActionType.ADD_OR_UPDATE_FACET_PILL,
          payload: {
            content: {
              field: variant,
              value: matched.map(item => item.symbol),
            },
            op: SqonOpEnum.In,
          },
        })
      }
    />
  );
}
export default UploadIdModal;
