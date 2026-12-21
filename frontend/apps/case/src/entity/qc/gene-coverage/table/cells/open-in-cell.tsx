import { useId, useState } from 'react';

import type { GeneCoverage } from '@/api/api';
import IGVDialog from '@/components/base/igv/igv-dialog';
import { Button } from '@/components/base/shadcn/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/base/shadcn/tooltip';
import { CaseEntityTabs } from '@/components/cores/types/case-tabs';
import { useI18n } from '@/components/hooks/i18n';
import { useLocalPath } from '@/components/hooks/use-local-path';

import { GERMLINE_VARIANT_SECTIONS, GermlineVariantInterface } from '../../../../variants/germline-variants-tab';
import { GENE_PARAM, VARIANT_SECTION_PARAM } from '../../../../variants/hooks/use-variant-search-params';

export type OpenInSample = {
  caseId: number;
  seqId: number;
  isSomatic: boolean;
  hasSnv: boolean;
  hasCnv: boolean;
  hasIgvFiles: boolean;
};

// TODO: drop once the gene coverage API returns the gene position and the client is regenerated
export type PositionedGeneCoverage = GeneCoverage & { start?: number; end?: number };

type OpenInCellProps = {
  gene: PositionedGeneCoverage;
  sample: OpenInSample;
};

const LINK_CLASS = 'h-auto p-0';

function Separator() {
  return <span aria-hidden>·</span>;
}

type DisabledTargetProps = {
  label: string;
  ariaLabel: string;
  reason: string;
};

function DisabledTarget({ label, ariaLabel, reason }: DisabledTargetProps) {
  const reasonId = useId();
  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="inline-block">
            <Button
              variant="link"
              size="xs"
              className={LINK_CLASS}
              disabled
              aria-label={ariaLabel}
              aria-describedby={reasonId}
            >
              {label}
            </Button>
          </span>
        </TooltipTrigger>
        <TooltipContent>{reason}</TooltipContent>
      </Tooltip>
      <span id={reasonId} hidden>
        {reason}
      </span>
    </>
  );
}

function OpenInCell({ gene, sample }: OpenInCellProps) {
  const { t } = useI18n();
  const localPath = useLocalPath();
  const [igvOpen, setIgvOpen] = useState(false);
  const { symbol, chromosome, start, end } = gene;
  const hasSymbol = !symbol.startsWith('ENSG');
  const hasPosition = chromosome !== undefined && start !== undefined && end !== undefined;

  const variantsPath = (variantInterface: GermlineVariantInterface) => {
    const params = new URLSearchParams({
      tab: CaseEntityTabs.Variants,
      seq_id: `${sample.seqId}`,
      [VARIANT_SECTION_PARAM]: GERMLINE_VARIANT_SECTIONS[variantInterface],
      [GENE_PARAM]: symbol,
    });
    return localPath(`/case/entity/${sample.caseId}?${params}`);
  };

  const variantsDisabledReason = (variantInterface: GermlineVariantInterface, hasVariants: boolean) => {
    if (sample.isSomatic) return t('case_entity.qc.gene_coverage.open_in.somatic');
    if (!hasVariants) return t(`case_entity.variants.filters.no_${variantInterface.toLowerCase()}_tooltip`);
    if (!hasSymbol) return t('case_entity.qc.gene_coverage.open_in.no_symbol');
    return undefined;
  };

  const variantsTarget = (variantInterface: GermlineVariantInterface, hasVariants: boolean) => {
    const label = variantInterface;
    const ariaLabel = t(`a11y.gene_coverage.open_${variantInterface.toLowerCase()}`, { gene: symbol });
    const reason = variantsDisabledReason(variantInterface, hasVariants);
    if (reason) {
      return <DisabledTarget label={label} ariaLabel={ariaLabel} reason={reason} />;
    }
    return (
      <Button variant="link" size="xs" className={LINK_CLASS} asChild>
        <a href={variantsPath(variantInterface)} target="_blank" rel="noreferrer" aria-label={ariaLabel}>
          {label}
        </a>
      </Button>
    );
  };

  const igvAriaLabel = t('a11y.gene_coverage.open_igv', { gene: symbol });
  const igvDisabledReason = !sample.hasIgvFiles
    ? t('variant.actions.open_in_igv_disabled_tooltip')
    : t('case_entity.qc.gene_coverage.open_in.no_position');

  return (
    <span className="flex items-center gap-1">
      {variantsTarget(GermlineVariantInterface.SNV, sample.hasSnv)}
      <Separator />
      {variantsTarget(GermlineVariantInterface.CNV, sample.hasCnv)}
      <Separator />
      {sample.hasIgvFiles && hasPosition ? (
        <>
          <Button
            variant="link"
            size="xs"
            className={LINK_CLASS}
            aria-label={igvAriaLabel}
            onClick={() => setIgvOpen(true)}
          >
            IGV
          </Button>
          {igvOpen && (
            <IGVDialog
              context="cnv"
              open={igvOpen}
              setOpen={setIgvOpen}
              caseId={sample.caseId}
              seqId={sample.seqId}
              locus={symbol}
              chromosome={chromosome}
              start={start}
              end={end}
            />
          )}
        </>
      ) : (
        <DisabledTarget label="IGV" ariaLabel={igvAriaLabel} reason={igvDisabledReason} />
      )}
    </span>
  );
}

export default OpenInCell;
