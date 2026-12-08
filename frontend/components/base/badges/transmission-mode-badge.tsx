import type { TFunction } from 'i18next';

import { Badge, type BadgeProps } from '@/components/base/shadcn/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/base/shadcn/tooltip';
import { useI18n } from '@/components/hooks/i18n';

import type { MultiSelectorOption } from '../data-entry/multi-selector/multi-selector.types';

interface TransmissionModeBadgeProps extends BadgeProps {
  value: string;
}

type TransmissionModeValue = MultiSelectorOption & {
  color?: string;
  abbreviation: string;
};

export function getTransmissionModeList(t: TFunction): TransmissionModeValue[] {
  return [
    {
      label: t('common.facets.values.transmission_mode.autosomal_dominant_de_novo'),
      value: 'autosomal_dominant_de_novo',
      abbreviation: t('common.facets.values.transmission_mode.autosomal_dominant_de_novo_abbrev'),
      title: '',
    },
    {
      label: t('common.facets.values.transmission_mode.autosomal_dominant'),
      value: 'autosomal_dominant',
      abbreviation: t('common.facets.values.transmission_mode.autosomal_dominant_abbrev'),
      title: '',
    },
    {
      label: t('common.facets.values.transmission_mode.autosomal_recessive'),
      value: 'autosomal_recessive',
      abbreviation: t('common.facets.values.transmission_mode.autosomal_recessive_abbrev'),
      title: '',
    },
    {
      label: t('common.facets.values.transmission_mode.x_linked_dominant_de_novo'),
      value: 'x_linked_dominant_de_novo',
      abbreviation: t('common.facets.values.transmission_mode.x_linked_dominant_de_novo_abbrev'),
      title: '',
    },
    {
      label: t('common.facets.values.transmission_mode.x_linked_recessive_de_novo'),
      value: 'x_linked_recessive_de_novo',
      abbreviation: t('common.facets.values.transmission_mode.x_linked_recessive_de_novo_abbrev'),
      title: '',
    },
    {
      label: t('common.facets.values.transmission_mode.x_linked_dominant'),
      value: 'x_linked_dominant',
      abbreviation: t('common.facets.values.transmission_mode.x_linked_dominant_abbrev'),
      title: '',
    },
    {
      label: t('common.facets.values.transmission_mode.x_linked_recessive'),
      value: 'x_linked_recessive',
      abbreviation: t('common.facets.values.transmission_mode.x_linked_recessive_abbrev'),
      title: '',
    },
    {
      label: t('common.facets.values.transmission_mode.uniparental_disomy'),
      value: 'uniparental_disomy',
      abbreviation: t('common.facets.values.transmission_mode.uniparental_disomy_abbrev'),
      title: '',
    },
    {
      label: t('common.facets.values.transmission_mode.non_carrier_proband'),
      value: 'non_carrier_proband',
      abbreviation: t('common.facets.values.transmission_mode.non_carrier_proband_abbrev'),
      title: '',
    },
    {
      label: t('common.facets.values.transmission_mode.unknown_parents_genotype'),
      value: 'unknown_parents_genotype',
      abbreviation: t('common.facets.values.transmission_mode.unknown_parents_genotype_abbrev'),
      title: '',
    },
    {
      label: t('common.facets.values.transmission_mode.unknown_father_genotype'),
      value: 'unknown_father_genotype',
      abbreviation: t('common.facets.values.transmission_mode.unknown_father_genotype_abbrev'),
      title: '',
    },
    {
      label: t('common.facets.values.transmission_mode.unknown_mother_genotype'),
      value: 'unknown_mother_genotype',
      abbreviation: t('common.facets.values.transmission_mode.unknown_mother_genotype_abbrev'),
      title: '',
    },
    {
      label: t('common.facets.values.transmission_mode.unknown_proband_genotype'),
      value: 'unknown_proband_genotype',
      abbreviation: t('common.facets.values.transmission_mode.unknown_proband_genotype_abbrev'),
      title: '',
    },
  ];
}

const CNV_TRANSMISSION_MODES = [
  'denovo',
  'denovo_suspect',
  'possible_denovo',
  'inherited_maternal',
  'inherited_paternal',
  'possible_inherited_maternal',
  'possible_inherited_paternal',
  'recessive',
  'recessive_lowconf',
  'inheritance_unresolved',
  'mendelian_inconsistent',
  'unknown_cn',
  'x_linked_denovo',
];

/**
 * Transmission modes of the germline CNVs (slivar). Kept apart from the SNV list, which is also the
 * option list of the SNV interpretation form.
 */
export function getCNVTransmissionModeList(t: TFunction): TransmissionModeValue[] {
  return CNV_TRANSMISSION_MODES.map(value => ({
    label: t(`common.facets.values.transmission_mode.${value}`),
    value,
    abbreviation: t(`common.facets.values.transmission_mode.${value}_abbrev`),
    title: '',
  }));
}

function TransmissionModeBadge({ value, ...props }: TransmissionModeBadgeProps) {
  const { t } = useI18n();
  const list = [...getTransmissionModeList(t), ...getCNVTransmissionModeList(t)];

  const result = list.find(transmissionMode => transmissionMode.value === value);

  return (
    <Tooltip>
      <TooltipTrigger className="flex">
        <Badge variant="neutral" {...props}>
          {result?.abbreviation}
        </Badge>
      </TooltipTrigger>
      <TooltipContent>{result?.label}</TooltipContent>
    </Tooltip>
  );
}

export default TransmissionModeBadge;
