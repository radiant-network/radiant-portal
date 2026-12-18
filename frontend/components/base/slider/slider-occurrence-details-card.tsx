/* eslint-disable complexity */
import { useId, useState } from 'react';
import { FlipVertical2, Users } from 'lucide-react';

import TransmissionModeBadge, { getTransmissionModeList } from '@/components/base/badges/transmission-mode-badge';
import PedigreeFemaleNotAffectedIcon from '@/components/base/icons/pedigree-female-not-affected-icon';
import PedigreeMaleNotAffectedIcon from '@/components/base/icons/pedigree-male-not-affected-icon';
import IGVDialog from '@/components/base/igv/igv-dialog';
import GenotypeQualityIndicator from '@/components/base/indicators/genotype-quality-indicator';
import { Badge } from '@/components/base/shadcn/badge';
import { Button } from '@/components/base/shadcn/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/base/shadcn/tooltip';
import { DescriptionRow, DescriptionSection } from '@/components/base/slider/description';
import SliderCard from '@/components/base/slider/slider-card';
import { useI18n } from '@/components/hooks/i18n';
import { thousandNumberFormat } from '@/components/lib/number-format';
import { replaceUnderscore, titleCase } from '@/components/lib/string-format';

import EmptyField from '../information/empty-field';

type SliderOccurrenceDetailsCardProps = {
  caseId: number;
  seqId: number;
  locus: string;
  start?: number;
  chromosome?: string;
  zygosity?: string;
  transmission?: string;
  parental_origin?: string;
  genotype_quality?: number;
  filter?: string;
  quality_depth?: number;
  relationshipToProband?: string;
  father_calls?: number[];
  mother_calls?: number[];
  ad_alt?: number;
  ad_total?: number;
  sq?: number;
  aq?: number;
  has_igv_files?: boolean;
  somatic?: boolean;
  /** `trio`: the germline card of a case, with the pedigree on the left when there is one */
  layout?: 'default' | 'trio';
  pedigree?: React.ReactNode;
};

const INHERITANCE_KEYS = 'preview_sheet.occurrence_details.sections.inheritance';
const METRICS_KEYS = 'preview_sheet.occurrence_details.sections.metrics';

const PARENTAL_ORIGINS = [
  'denovo',
  'mother',
  'father',
  'both',
  'ambiguous',
  'possible_denovo',
  'possible_mother',
  'possible_father',
  'unknown',
];

const cleanCode = (value: string) => titleCase(replaceUnderscore(value));

function getParentalOriginLabel(value: string, t: (key: string) => string) {
  const key = value.toLowerCase();
  return PARENTAL_ORIGINS.includes(key) ? t(`${INHERITANCE_KEYS}.parental_origin_values.${key}`) : cleanCode(value);
}

function TransmissionModeValue({ value }: { value?: string }) {
  const { t } = useI18n();
  if (!value) return <EmptyField />;
  if (!getTransmissionModeList(t).some(mode => mode.value === value)) {
    return <Badge variant="outline">{cleanCode(value)}</Badge>;
  }
  return <TransmissionModeBadge value={value} variant="outline" />;
}

function getFilterValue(filter: string | undefined, t: (key: string) => string): React.ReactNode {
  if (!filter) return <EmptyField />;

  if (filter === 'PASS') {
    return <Badge variant="green">{t('common.filter.pass')}</Badge>;
  }
  return <Badge variant="red">{t('common.filter.fail')}</Badge>;
}

function getGenotypeQuality(genotypeQuality?: number): React.ReactNode {
  if (!genotypeQuality || genotypeQuality <= 0) return <EmptyField />;

  return <GenotypeQualityIndicator value={genotypeQuality} />;
}

const SliderOccurrenceDetailsCard = ({
  caseId,
  seqId,
  locus,
  start,
  chromosome,
  zygosity,
  transmission,
  parental_origin,
  genotype_quality,
  quality_depth,
  relationshipToProband,
  filter,
  father_calls,
  mother_calls,
  ad_alt,
  ad_total,
  sq,
  aq,
  has_igv_files = false,
  somatic = false,
  layout = 'default',
  pedigree,
}: SliderOccurrenceDetailsCardProps) => {
  const { t } = useI18n();
  const igvDisabledReasonId = useId();
  const [igvOpen, setIGVOpen] = useState<boolean>(false);

  const filterValue = getFilterValue(filter, t);

  let actions = undefined;
  if (has_igv_files && start && chromosome) {
    actions = (
      <IGVDialog
        context="snv"
        open={igvOpen}
        setOpen={setIGVOpen}
        caseId={caseId}
        seqId={seqId}
        locus={locus}
        start={start}
        chromosome={chromosome}
        renderTrigger={handleOpen => (
          <Button variant="outline" size="xs" onClick={handleOpen}>
            <FlipVertical2 />
            {t('preview_sheet.occurrence_details.actions.view_in_igv')}
          </Button>
        )}
      />
    );
  } else {
    actions = (
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="inline-block">
            <Button variant="outline" size="xs" disabled aria-describedby={igvDisabledReasonId}>
              <FlipVertical2 />
              {t('preview_sheet.occurrence_details.actions.view_in_igv')}
            </Button>
            <span id={igvDisabledReasonId} hidden>
              {t('variant.actions.open_in_igv_disabled_tooltip')}
            </span>
          </span>
        </TooltipTrigger>
        <TooltipContent>{t('variant.actions.open_in_igv_disabled_tooltip')}</TooltipContent>
      </Tooltip>
    );
  }

  const inheritanceSection = (
    <DescriptionSection
      title={t('preview_sheet.occurrence_details.sections.inheritance.title')}
      values={[zygosity, transmission, parental_origin]}
    >
      <DescriptionRow label={t('preview_sheet.occurrence_details.sections.inheritance.zygosity')}>
        {zygosity ? <Badge variant="outline">{zygosity}</Badge> : <EmptyField />}
      </DescriptionRow>
      <DescriptionRow label={t('preview_sheet.occurrence_details.sections.inheritance.inheritance')}>
        <TransmissionModeValue value={transmission} />
      </DescriptionRow>
      <DescriptionRow label={t('preview_sheet.occurrence_details.sections.inheritance.parental_origin')}>
        {parental_origin ? (
          <Badge variant="outline">{getParentalOriginLabel(parental_origin, t)}</Badge>
        ) : (
          <EmptyField />
        )}
      </DescriptionRow>
    </DescriptionSection>
  );

  // only proband has father and mother call
  const familySection = relationshipToProband === 'proband' && (
    <DescriptionSection title={t('preview_sheet.occurrence_details.sections.family.title')}>
      <DescriptionRow
        label={
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="inline-flex gap-1 items-center">
                {t('preview_sheet.occurrence_details.sections.family.father_genotype')}{' '}
                <PedigreeMaleNotAffectedIcon size={13} />
                <span className="sr-only">
                  {father_calls && father_calls[0] > 0
                    ? t('preview_sheet.occurrence_details.sections.family.affected_tooltip')
                    : t('preview_sheet.occurrence_details.sections.family.not_affected_tooltip')}
                </span>
              </span>
            </TooltipTrigger>
            <TooltipContent>
              {father_calls && father_calls[0] > 0
                ? t('preview_sheet.occurrence_details.sections.family.affected_tooltip')
                : t('preview_sheet.occurrence_details.sections.family.not_affected_tooltip')}
            </TooltipContent>
          </Tooltip>
        }
      >
        {father_calls ? <span className="font-mono">{`${father_calls[0]}/${father_calls[1]}`}</span> : <EmptyField />}
      </DescriptionRow>
      <DescriptionRow
        label={
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="inline-flex gap-1 items-center">
                {t('preview_sheet.occurrence_details.sections.family.mother_genotype')}{' '}
                <PedigreeFemaleNotAffectedIcon size={13} />
                <span className="sr-only">
                  {mother_calls && mother_calls[0] > 0
                    ? t('preview_sheet.occurrence_details.sections.family.affected_tooltip')
                    : t('preview_sheet.occurrence_details.sections.family.not_affected_tooltip')}
                </span>
              </span>
            </TooltipTrigger>
            <TooltipContent>
              {mother_calls && mother_calls[0] > 0
                ? t('preview_sheet.occurrence_details.sections.family.affected_tooltip')
                : t('preview_sheet.occurrence_details.sections.family.not_affected_tooltip')}
            </TooltipContent>
          </Tooltip>
        }
      >
        {mother_calls ? <span className="font-mono">{`${mother_calls[0]}/${mother_calls[1]}`}</span> : <EmptyField />}
      </DescriptionRow>
    </DescriptionSection>
  );

  const metricsSection = (
    <div className="flex flex-col gap-4 grow max-w-full sm:max-w-72 min-w-56">
      <DescriptionSection
        title={t(`${METRICS_KEYS}.title`)}
        values={[ad_alt, ad_total, genotype_quality, filter, sq, aq]}
      >
        <DescriptionRow label={t('preview_sheet.occurrence_details.sections.metrics.quality_depth')}>
          {quality_depth ? <span className="font-mono">{thousandNumberFormat(quality_depth)}</span> : <EmptyField />}
        </DescriptionRow>
        <DescriptionRow label={t('preview_sheet.occurrence_details.sections.metrics.allele_depth_alt')}>
          {ad_alt ? <span className="font-mono">{thousandNumberFormat(ad_alt)}</span> : <EmptyField />}
        </DescriptionRow>
        <DescriptionRow label={t('preview_sheet.occurrence_details.sections.metrics.total_depth_alt_ref')}>
          {ad_total ? <span className="font-mono">{thousandNumberFormat(ad_total)}</span> : <EmptyField />}
        </DescriptionRow>
        {somatic && (
          <>
            <DescriptionRow label={t('preview_sheet.occurrence_details.sections.metrics.sq')}>
              {sq ? <span className="font-mono">{thousandNumberFormat(sq)}</span> : <EmptyField />}
            </DescriptionRow>
            <DescriptionRow label={t('preview_sheet.occurrence_details.sections.metrics.aq')}>
              {aq ? <span className="font-mono">{thousandNumberFormat(aq)}</span> : <EmptyField />}
            </DescriptionRow>
          </>
        )}
        {genotype_quality !== undefined && genotype_quality !== null && (
          <DescriptionRow label={t('preview_sheet.occurrence_details.sections.metrics.genotype_quality')}>
            {getGenotypeQuality(genotype_quality)}
          </DescriptionRow>
        )}
        <DescriptionRow label={t('preview_sheet.occurrence_details.sections.metrics.filter')}>
          {filterValue}
        </DescriptionRow>
      </DescriptionSection>
    </div>
  );

  if (!somatic && layout === 'trio') {
    // The pedigree shows zygosity and genotype quality per member: the lists repeat them only without it.
    const trioInheritance = (
      <DescriptionSection title={t(`${INHERITANCE_KEYS}.title`)}>
        {!pedigree && (
          <DescriptionRow label={t(`${INHERITANCE_KEYS}.zygosity`)}>
            {zygosity ? <Badge variant="outline">{zygosity}</Badge> : <EmptyField />}
          </DescriptionRow>
        )}
        <DescriptionRow label={t(`${INHERITANCE_KEYS}.mode`)}>
          <TransmissionModeValue value={transmission} />
        </DescriptionRow>
        <DescriptionRow label={t(`${INHERITANCE_KEYS}.origin`)}>
          {parental_origin ? (
            <Badge variant="outline">{getParentalOriginLabel(parental_origin, t)}</Badge>
          ) : (
            <EmptyField />
          )}
        </DescriptionRow>
      </DescriptionSection>
    );
    const trioMetrics = (
      <DescriptionSection title={t(`${METRICS_KEYS}.title`)}>
        <DescriptionRow label={t(`${METRICS_KEYS}.filter`)}>{filterValue}</DescriptionRow>
        {!pedigree && (
          <DescriptionRow label={t(`${METRICS_KEYS}.gq`)}>{getGenotypeQuality(genotype_quality)}</DescriptionRow>
        )}
        <DescriptionRow label={t(`${METRICS_KEYS}.quality_depth`)}>
          {quality_depth ? <span className="font-mono">{thousandNumberFormat(quality_depth)}</span> : <EmptyField />}
        </DescriptionRow>
        <DescriptionRow label={t(`${METRICS_KEYS}.allele_depth_alt`)}>
          {ad_alt ? <span className="font-mono">{thousandNumberFormat(ad_alt)}</span> : <EmptyField />}
        </DescriptionRow>
        <DescriptionRow label={t(`${METRICS_KEYS}.total_depth_alt_ref`)}>
          {ad_total ? <span className="font-mono">{thousandNumberFormat(ad_total)}</span> : <EmptyField />}
        </DescriptionRow>
      </DescriptionSection>
    );

    return (
      <SliderCard icon={Users} title={t('preview_sheet.occurrence_details.title')} actions={actions}>
        <div className="@container rounded-md w-full border">
          {pedigree ? (
            <div className="flex flex-col items-center gap-x-6 gap-y-10 px-3 py-4 @xl:flex-row">
              <div className="flex w-full justify-center @xl:flex-1">{pedigree}</div>
              <div className="flex w-full flex-col gap-3 @xl:w-63 @xl:min-w-52">
                {trioInheritance}
                {trioMetrics}
              </div>
            </div>
          ) : (
            <div className="grid items-start gap-6 p-3 @xl:grid-cols-2 @xl:gap-20">
              {trioInheritance}
              {trioMetrics}
            </div>
          )}
        </div>
      </SliderCard>
    );
  }

  return (
    <SliderCard icon={Users} title={t('preview_sheet.occurrence_details.title')} actions={actions}>
      <div className="rounded-md w-full border">
        <div className="size-full">
          {!somatic && (
            <div className="flex flex-wrap gap-4 sm:gap-20 items-start p-3 w-full">
              <div className="flex flex-col gap-4 grow max-w-full sm:max-w-72 min-w-56">
                {inheritanceSection}
                {familySection}
              </div>
              {metricsSection}
            </div>
          )}
          {somatic && (
            <div className="flex flex-wrap gap-4 sm:gap-20 items-start p-3 w-full">
              {metricsSection}
              <div className="flex flex-col gap-4 grow max-w-full sm:max-w-72 min-w-56">{inheritanceSection}</div>
            </div>
          )}
        </div>
      </div>
    </SliderCard>
  );
};

export default SliderOccurrenceDetailsCard;
