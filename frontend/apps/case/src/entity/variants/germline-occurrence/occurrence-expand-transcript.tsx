import type { ExpandedGermlineSNVOccurrence, GermlineSNVOccurrence } from '@/api/api';
import ConsequenceIndicator from '@/components/base/indicators/consequence-indicator';
import AnchorLink from '@/components/base/navigation/anchor-link';
import { Separator } from '@/components/base/shadcn/separator';
import AminoAcidChange from '@/components/base/variant/amino-acid-change';
import TranscriptIdLink from '@/components/base/variant/transcript-id-link';
import { useI18n } from '@/components/hooks/i18n';
import { getDbSnpUrl, getEnsemblGeneUrl, getOmimOrgUrl } from '@/components/lib/external-links';

type OccurrenceExpandTranscriptProps = {
  occurrence: GermlineSNVOccurrence;
  expandedOccurrence: ExpandedGermlineSNVOccurrence;
};

export default function OccurrenceExpandTranscript({
  occurrence,
  expandedOccurrence,
}: OccurrenceExpandTranscriptProps) {
  const { t } = useI18n();

  return (
    <div className="flex flex-wrap items-center gap-3">
      {expandedOccurrence.symbol && (
        <div className="flex items-center gap-2">
          {expandedOccurrence.symbol && (
            <AnchorLink
              size="sm"
              variant="primary"
              href={getOmimOrgUrl({ symbol: expandedOccurrence.symbol })}
              target="_blank"
            >
              {expandedOccurrence.symbol}
            </AnchorLink>
          )}
          <div>
            {'('}
            <AnchorLink size="xs" variant="primary" href={getEnsemblGeneUrl(expandedOccurrence.symbol)} target="_blank">
              {'Ensembl'}
            </AnchorLink>
            {')'}
          </div>
          <Separator orientation="vertical" className="h-5" />
        </div>
      )}
      {occurrence?.transcript_id && (
        <>
          <TranscriptIdLink
            transcriptId={occurrence.transcript_id}
            isCanonical={occurrence.is_canonical}
            isManeSelect={occurrence.is_mane_select}
            isManePlus={occurrence.is_mane_plus}
            linkClassName="text-sm text-primary"
          />
          <Separator orientation="vertical" className="h-5" />
        </>
      )}
      {expandedOccurrence.exon_rank && expandedOccurrence.exon_total && (
        <>
          <div>
            {t('variant.exon_value', { rank: expandedOccurrence.exon_rank, total: expandedOccurrence.exon_total })}
          </div>
          <Separator orientation="vertical" className="h-5" />
        </>
      )}
      {expandedOccurrence.dna_change && (
        <>
          {expandedOccurrence.dna_change}
          <Separator orientation="vertical" className="h-5" />
        </>
      )}
      {occurrence.picked_consequences && occurrence.vep_impact && (
        <div className="flex items-center gap-2 min-w-0 max-w-full">
          <ConsequenceIndicator
            vepImpact={occurrence.vep_impact}
            consequence={occurrence.picked_consequences[0]}
            size="sm"
          />
          {occurrence.aa_change && (
            <>
              -
              <AminoAcidChange value={occurrence.aa_change} className="font-sans" />
            </>
          )}
        </div>
      )}
      {expandedOccurrence.rsnumber && (
        <>
          <Separator orientation="vertical" className="h-5" />
          <AnchorLink href={getDbSnpUrl(expandedOccurrence.rsnumber)} target="_blank" rel="noreferrer" size="sm">
            {expandedOccurrence.rsnumber}
          </AnchorLink>
        </>
      )}
    </div>
  );
}
