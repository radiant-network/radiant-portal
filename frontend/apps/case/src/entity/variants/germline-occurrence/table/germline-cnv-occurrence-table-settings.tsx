import type { TFunction } from 'i18next';

import type { CaseEntity, GermlineCNVOccurrence } from '@/api/api';
import BadgeListCell from '@/components/base/data-table/cells/badge-list-cell';
import ClassificationCell from '@/components/base/data-table/cells/classification-cell';
import GnomadCell from '@/components/base/data-table/cells/gnomad-cell';
import NumberCell from '@/components/base/data-table/cells/number-cell';
import NumberListCell from '@/components/base/data-table/cells/number-list-cell';
import TextCell from '@/components/base/data-table/cells/text-cell';
import { createAppColumnHelper } from '@/components/base/data-table/data-table';
import { createColumnSettings, type TableColumnDef } from '@/components/base/data-table/data-table';
import TooltipHeader from '@/components/base/data-table/headers/table-tooltip-header';
import { thousandNumberFormat, toKiloBases } from '@/components/lib/number-format';
import { occurrencesApi } from '@/utils/api';

import type { FetchCNVGenesOverlap } from '../../modals/overlapping-gene-dialog';
import CNVProfileLinkCell from '../../table/cells/cnv-profile-link-cell';
import OccurrenceFlagCell from '../../table/cells/occurrence-flag-cell';
import OccurrenceNoteCell from '../../table/cells/occurrence-note-cell';
import OverlappingGeneLinkCell from '../../table/cells/overlapping-gene-link-cell';

import ClingenCell from './cells/clingen-cell';
import CNVIGVCell from './cells/cnv-igv-cell';
import CNVNameCell from './cells/cnv-name-cell';
import ExomiserMoiCell from './cells/exomiser-moi-cell';
import ParentalOriginCell from './cells/parental-origin-cell';
import TransmissionModeCell from './cells/transmission-mode-cell';

const columnHelper = createAppColumnHelper<GermlineCNVOccurrence>();

const fetchGermlineCNVGenesOverlap: FetchCNVGenesOverlap = ({ tenant, caseId, seqId, taskId, cnvId }) =>
  occurrencesApi.listGermlineCNVGenesOverlap(tenant, caseId, seqId, taskId, cnvId).then(response => response.data);

type GermlineCNVOccurrenceTableSettingsProps = {
  caseEntity?: CaseEntity;
  t: TFunction<string, undefined>;
};

function getGermlineCNVOccurrenceColumns({ t, caseEntity }: GermlineCNVOccurrenceTableSettingsProps) {
  return [
    columnHelper.accessor(row => row, {
      id: 'row-info',
      cell: info => (
        <div className="flex items-center gap-1">
          <OccurrenceNoteCell
            taskId={info.row.original.task_id}
            occurrenceId={info.row.original.cnv_id}
            seqId={info.row.original.seq_id}
            hasNote={info.row.original.has_note}
          />
          <OccurrenceFlagCell
            caseId={caseEntity?.case_id}
            taskId={info.row.original.task_id}
            seqId={info.row.original.seq_id}
            occurrenceId={info.row.original.cnv_id}
            flag={info.row.original.flag_type}
          />
        </div>
      ),
      header: () => null,
      size: 64,
      enablePinning: false,
      enableResizing: false,
      enableSorting: false,
    }),
    columnHelper.accessor(row => row, {
      id: 'igv',
      cell: info => <CNVIGVCell occurrence={info.getValue()} hasIGVFiles={caseEntity?.has_igv_files === true} />,
      header: () => null,
      size: 48,
      enablePinning: false,
      enableResizing: false,
      enableSorting: false,
    }),
    // Genes
    columnHelper.accessor(row => row.symbol, {
      id: 'symbol',
      cell: info => (
        <CNVProfileLinkCell
          occurrence={info.row.original}
          fetchGenesOverlap={fetchGermlineCNVGenesOverlap}
          values={info.getValue()}
        />
      ),
      header: () => (
        <TooltipHeader tooltip={t('variant.headers.symbol_tooltip')}>{t('variant.headers.symbols')}</TooltipHeader>
      ),
      size: 124,
      minSize: 40,
      enableSorting: false,
    }),
    // Cytoband
    columnHelper.accessor(row => row.cytoband, {
      id: 'cytoband',
      cell: info => (
        <CNVProfileLinkCell
          occurrence={info.row.original}
          fetchGenesOverlap={fetchGermlineCNVGenesOverlap}
          values={info.getValue()}
        />
      ),
      header: t('variant.headers.cytoband'),
      size: 124,
      minSize: 40,
      enableSorting: false,
    }),
    // # SNVs
    columnHelper.accessor(row => row.nb_snv, {
      id: 'nb_snv',
      cell: info => <NumberCell value={info.getValue()} fractionDigits={0} />,
      header: () => (
        <TooltipHeader tooltip={t('variant.headers.nb_snv_tooltip')}>{t('variant.headers.nb_snv')}</TooltipHeader>
      ),
      size: 96,
      minSize: 40,
      enableSorting: true,
    }),
    // Variant
    columnHelper.accessor(row => row, {
      id: 'name',
      cell: info => <CNVNameCell occurrence={info.getValue()} />,
      header: t('variant.headers.name'),
      size: 148,
      minSize: 40,
      // If we want a sort, back changes needed to have CanBeSorted: true
      enableSorting: false,
    }),
    // ClinGen
    columnHelper.accessor(row => row, {
      id: 'clingen',
      cell: info => <ClingenCell occurrence={info.getValue()} />,
      header: t('variant.headers.clingen'),
      size: 124,
      minSize: 40,
      enableSorting: false,
    }),
    // Exo.
    columnHelper.accessor(row => row.exomiser_gene_combined_score, {
      id: 'exomiser_gene_combined_score',
      cell: info => <NumberCell value={info.getValue()} fractionDigits={3} />,
      header: () => (
        <TooltipHeader tooltip={t('variant.headers.exomiser_gene_combined_score_tooltip')}>
          {t('variant.headers.exomiser_gene_combined_score')}
        </TooltipHeader>
      ),
      size: 96,
      minSize: 40,
      enableSorting: true,
    }),
    // ACMG Exo.
    columnHelper.accessor(row => row.exomiser_acmg_classification, {
      id: 'exomiser_acmg_classification',
      cell: info => <ClassificationCell codes={info.getValue() ? [info.getValue()] : undefined} />,
      header: () => (
        <TooltipHeader tooltip={t('variant.headers.exomiser_acmg_classification_tooltip')}>
          {t('variant.headers.exomiser_acmg_classification')}
        </TooltipHeader>
      ),
      size: 124,
      minSize: 40,
      enableSorting: true,
    }),
    // Exo. V
    columnHelper.accessor(row => row.exomiser_variant_score, {
      id: 'exomiser_variant_score',
      cell: info => <NumberCell value={info.getValue()} fractionDigits={3} />,
      header: () => (
        <TooltipHeader tooltip={t('variant.headers.exomiser_variant_score_tooltip')}>
          {t('variant.headers.exomiser_variant_score')}
        </TooltipHeader>
      ),
      size: 96,
      minSize: 40,
      enableSorting: true,
    }),
    // Exo. M
    columnHelper.accessor(row => row.exomiser_moi, {
      id: 'exomiser_moi',
      cell: info => <ExomiserMoiCell value={info.getValue()} />,
      header: () => (
        <TooltipHeader tooltip={t('variant.headers.exomiser_moi_tooltip')}>
          {t('variant.headers.exomiser_moi')}
        </TooltipHeader>
      ),
      size: 96,
      minSize: 40,
      enableSorting: true,
    }),
    // Exo. R
    columnHelper.accessor(row => row.exomiser_rank, {
      id: 'exomiser_rank',
      cell: info => <NumberCell value={info.getValue()} fractionDigits={0} />,
      header: () => (
        <TooltipHeader tooltip={t('variant.headers.exomiser_rank_tooltip')}>
          {t('variant.headers.exomiser_rank')}
        </TooltipHeader>
      ),
      size: 96,
      minSize: 40,
      enableSorting: true,
    }),
    // ACMG Exo. Crit.
    columnHelper.accessor(row => row.exomiser_acmg_evidence, {
      id: 'exomiser_acmg_evidence',
      cell: info => <BadgeListCell badges={info.getValue()} variant="outline" />,
      header: () => (
        <TooltipHeader tooltip={t('variant.headers.exomiser_acmg_evidence_tooltip')}>
          {t('variant.headers.exomiser_acmg_evidence')}
        </TooltipHeader>
      ),
      size: 148,
      minSize: 40,
      enableSorting: true,
    }),
    // Trans.
    columnHelper.accessor(row => row.transmission_mode, {
      id: 'transmission_mode',
      cell: info => <TransmissionModeCell value={info.getValue()} />,
      header: () => (
        <TooltipHeader tooltip={t('variant.headers.transmission_mode_tooltip')}>
          {t('variant.headers.transmission_mode')}
        </TooltipHeader>
      ),
      size: 96,
      minSize: 40,
      enableSorting: false,
    }),
    // Parental Origin
    columnHelper.accessor(row => row.parental_origin, {
      id: 'parental_origin',
      cell: info => <ParentalOriginCell value={info.getValue()} />,
      header: () => (
        <TooltipHeader tooltip={t('variant.headers.parental_origin_tooltip')}>
          {t('variant.headers.parental_origin')}
        </TooltipHeader>
      ),
      size: 148,
      minSize: 40,
      enableSorting: false,
    }),
    // Chr
    columnHelper.accessor(row => row.chromosome, {
      id: 'chromosome',
      cell: info => <TextCell>{info.getValue()}</TextCell>,
      header: () => (
        <TooltipHeader tooltip={t('variant.headers.chromosome_tooltip')}>
          {t('variant.headers.chromosome')}
        </TooltipHeader>
      ),
      size: 96,
      minSize: 40,
      // If we want a sort, back changes needed to have CanBeSorted: true
      enableSorting: false,
    }),
    // Start
    columnHelper.accessor(row => row.start, {
      id: 'start',
      cell: info => <NumberCell value={info.getValue()} fractionDigits={0} />,
      header: t('variant.headers.start'),
      size: 124,
      minSize: 40,
      enableSorting: true,
    }),
    // End
    columnHelper.accessor(row => row.end, {
      id: 'end',
      cell: info => <NumberCell value={info.getValue()} fractionDigits={0} />,
      header: t('variant.headers.end'),
      size: 124,
      minSize: 40,
      enableSorting: true,
    }),
    // Type
    columnHelper.accessor(row => row.type, {
      id: 'type',
      cell: info => <TextCell>{info.getValue()}</TextCell>,
      header: t('variant.headers.type'),
      size: 124,
      minSize: 40,
      enableSorting: true,
    }),
    // Length
    columnHelper.accessor(row => row.length, {
      id: 'length',
      cell: info => toKiloBases(info.getValue()),
      header: () => (
        <TooltipHeader tooltip={t('variant.headers.length_tooltip')}>{t('variant.headers.length')}</TooltipHeader>
      ),
      size: 124,
      minSize: 40,
      enableSorting: true,
    }),
    // CN
    columnHelper.accessor(row => row.cn, {
      id: 'cn',
      cell: info => <NumberCell value={info.getValue()} fractionDigits={0} />,
      header: () => <TooltipHeader tooltip={t('variant.headers.cn_tooltip')}>{t('variant.headers.cn')}</TooltipHeader>,
      size: 96,
      minSize: 40,
      enableSorting: true,
    }),
    // gnomAD
    columnHelper.accessor(row => row.gnomad_sf, {
      id: 'gnomad_sf',
      cell: info => <GnomadCell value={info.getValue()} />,
      header: () => (
        <TooltipHeader tooltip={t('variant.headers.gnomad_sf_tooltip')}>{t('variant.headers.gnomad_sf')}</TooltipHeader>
      ),
      size: 124,
      minSize: 40,
      enableSorting: true,
    }),
    columnHelper.accessor(row => row.gnomad_af, {
      id: 'gnomad_af',
      cell: info => <GnomadCell value={info.getValue()} />,
      header: () => (
        <TooltipHeader tooltip={t('variant.headers.gnomad_sv_af_tooltip')}>
          {t('variant.headers.gnomad_sv_af')}
        </TooltipHeader>
      ),
      size: 124,
      minSize: 40,
      enableSorting: true,
    }),
    columnHelper.accessor(row => row.gnomad_ac, {
      id: 'gnomad_ac',
      cell: info => <NumberCell value={info.getValue()} fractionDigits={0} />,
      header: () => (
        <TooltipHeader tooltip={t('variant.headers.gnomad_sv_ac_tooltip')}>
          {t('variant.headers.gnomad_sv_ac')}
        </TooltipHeader>
      ),
      size: 124,
      minSize: 40,
      enableSorting: true,
    }),
    columnHelper.accessor(row => row.gnomad_sc, {
      id: 'gnomad_sc',
      cell: info => <NumberCell value={info.getValue()} fractionDigits={0} />,
      header: () => (
        <TooltipHeader tooltip={t('variant.headers.gnomad_sv_sc_tooltip')}>
          {t('variant.headers.gnomad_sv_sc')}
        </TooltipHeader>
      ),
      size: 124,
      minSize: 40,
      enableSorting: true,
    }),
    // # Genes
    columnHelper.accessor(row => row.nb_genes, {
      id: 'nb_genes',
      cell: info => (
        <OverlappingGeneLinkCell occurrence={info.row.original} fetchGenesOverlap={fetchGermlineCNVGenesOverlap}>
          {info.getValue() ? <>{thousandNumberFormat(info.getValue())}</> : undefined}
        </OverlappingGeneLinkCell>
      ),

      header: () => (
        <TooltipHeader tooltip={t('variant.headers.nb_genes_tooltip')}>{t('variant.headers.nb_genes')}</TooltipHeader>
      ),
      size: 124,
      minSize: 40,
      enableSorting: true,
    }),
    // GT
    columnHelper.accessor(row => row.calls, {
      id: 'calls',
      cell: info => <NumberListCell values={info.getValue()} fractionDigits={0} />,
      header: () => (
        <TooltipHeader tooltip={t('variant.headers.calls_tooltip')}>{t('variant.headers.calls')}</TooltipHeader>
      ),
      size: 124,
      minSize: 40,
      enableSorting: false,
    }),
    // Filter
    columnHelper.accessor(row => row.filter, {
      id: 'filter',
      cell: info => <TextCell>{info.getValue()}</TextCell>,
      header: t('variant.headers.filter'),
      size: 124,
      minSize: 40,
      enableSorting: false,
    }),
    // Qual.
    columnHelper.accessor(row => row.quality, {
      id: 'quality',
      cell: info => <NumberCell value={info.getValue()} fractionDigits={0} />,
      header: () => (
        <TooltipHeader tooltip={t('variant.headers.quality_tooltip')}>{t('variant.headers.quality')}</TooltipHeader>
      ),
      size: 124,
      minSize: 40,
      enableSorting: false,
    }),
    // BC
    columnHelper.accessor(row => row.bc, {
      id: 'bc',
      cell: info => <NumberCell value={info.getValue()} fractionDigits={0} />,
      header: () => <TooltipHeader tooltip={t('variant.headers.bc_tooltip')}>{t('variant.headers.bc')}</TooltipHeader>,
      size: 124,
      minSize: 40,
      enableSorting: true,
    }),
    // PE
    columnHelper.accessor(row => row.pe, {
      id: 'pe',
      cell: info => <NumberListCell values={info.getValue()} fractionDigits={0} />,
      header: () => <TooltipHeader tooltip={t('variant.headers.pe_tooltip')}>{t('variant.headers.pe')}</TooltipHeader>,
      size: 124,
      minSize: 40,
      enableSorting: false,
    }),
    ...getParentColumns('mother', t),
    ...getParentColumns('father', t),
  ] as TableColumnDef<GermlineCNVOccurrence, any>[];
}

function getParentColumns(parent: 'mother' | 'father', t: TFunction<string, undefined>) {
  const header = (field: string) => () => (
    <TooltipHeader tooltip={t(`variant.headers.${parent}_${field}_tooltip`)}>
      {t(`variant.headers.${parent}_${field}`)}
    </TooltipHeader>
  );

  return [
    columnHelper.accessor(row => row[`${parent}_calls`], {
      id: `${parent}_calls`,
      cell: info => <NumberListCell values={info.getValue()} fractionDigits={0} />,
      header: header('calls'),
      size: 124,
      minSize: 40,
      enableSorting: false,
    }),
    columnHelper.accessor(row => row[`${parent}_cn`], {
      id: `${parent}_cn`,
      cell: info => <NumberCell value={info.getValue()} fractionDigits={0} />,
      header: header('cn'),
      size: 96,
      minSize: 40,
      enableSorting: true,
    }),
    columnHelper.accessor(row => row[`${parent}_bc`], {
      id: `${parent}_bc`,
      cell: info => <NumberCell value={info.getValue()} fractionDigits={0} />,
      header: header('bc'),
      size: 124,
      minSize: 40,
      enableSorting: true,
    }),
    columnHelper.accessor(row => row[`${parent}_pe`], {
      id: `${parent}_pe`,
      cell: info => <NumberListCell values={info.getValue()} fractionDigits={0} />,
      header: header('pe'),
      size: 124,
      minSize: 40,
      enableSorting: false,
    }),
    columnHelper.accessor(row => row[`${parent}_sm`], {
      id: `${parent}_sm`,
      cell: info => <NumberCell value={info.getValue()} />,
      header: header('sm'),
      size: 124,
      minSize: 40,
      enableSorting: true,
    }),
    columnHelper.accessor(row => row[`${parent}_name`], {
      id: `${parent}_name`,
      cell: info => <TextCell>{info.getValue()}</TextCell>,
      header: header('name'),
      size: 148,
      minSize: 40,
      enableSorting: false,
    }),
  ];
}

const PARENT_FIELDS = ['calls', 'cn', 'bc', 'pe', 'sm', 'name'] as const;

function getParentSettings(parent: 'mother' | 'father') {
  return PARENT_FIELDS.map(field => ({
    id: `${parent}_${field}`,
    visible: false,
    label: `variant.headers.${parent}_${field}`,
    additionalFields: [`${parent}_${field}`],
  }));
}

const defaultGermlineCNVSettings = createColumnSettings([
  {
    id: 'row-info',
    visible: true,
    fixed: true,
    pinningPosition: 'start',
  },
  {
    id: 'igv',
    visible: true,
    fixed: true,
    pinningPosition: 'start',
  },
  {
    id: 'symbol',
    visible: true,
    label: 'variant.headers.symbol',
  },
  {
    id: 'cytoband',
    visible: true,
    label: 'variant.headers.cytoband',
  },
  {
    id: 'nb_snv',
    visible: true,
    label: 'variant.headers.nb_snv',
  },
  {
    id: 'name',
    visible: true,
    label: 'variant.headers.name',
  },
  {
    id: 'clingen',
    visible: true,
    label: 'variant.headers.clingen',
  },
  {
    id: 'exomiser_gene_combined_score',
    visible: true,
    label: 'variant.headers.exomiser_gene_combined_score',
    additionalFields: ['exomiser_gene_combined_score'],
  },
  {
    id: 'exomiser_acmg_classification',
    visible: true,
    label: 'variant.headers.exomiser_acmg_classification',
    additionalFields: ['exomiser_acmg_classification'],
  },
  {
    id: 'exomiser_variant_score',
    visible: false,
    label: 'variant.headers.exomiser_variant_score',
    additionalFields: ['exomiser_variant_score'],
  },
  {
    id: 'exomiser_moi',
    visible: false,
    label: 'variant.headers.exomiser_moi',
    additionalFields: ['exomiser_moi'],
  },
  {
    id: 'exomiser_rank',
    visible: false,
    label: 'variant.headers.exomiser_rank',
    additionalFields: ['exomiser_rank'],
  },
  {
    id: 'exomiser_acmg_evidence',
    visible: false,
    label: 'variant.headers.exomiser_acmg_evidence',
    additionalFields: ['exomiser_acmg_evidence'],
  },
  {
    id: 'transmission_mode',
    visible: false,
    label: 'variant.headers.transmission_mode',
    additionalFields: ['transmission_mode'],
  },
  {
    id: 'parental_origin',
    visible: false,
    label: 'variant.headers.parental_origin',
    additionalFields: ['parental_origin'],
  },
  {
    id: 'chromosome',
    visible: true,
    label: 'variant.headers.chromosome',
  },
  {
    id: 'start',
    visible: true,
    label: 'variant.headers.start',
  },
  {
    id: 'end',
    visible: true,
    label: 'variant.headers.end',
  },
  {
    id: 'type',
    visible: true,
    label: 'variant.headers.type',
  },
  {
    id: 'length',
    visible: true,
    label: 'variant.headers.length',
  },
  {
    id: 'cn',
    visible: true,
    label: 'variant.headers.cn',
  },
  {
    id: 'gnomad_sf',
    visible: true,
    label: 'variant.headers.gnomad_sf',
  },
  {
    id: 'gnomad_af',
    visible: false,
    label: 'variant.headers.gnomad_sv_af',
    additionalFields: ['gnomad_af'],
  },
  {
    id: 'gnomad_ac',
    visible: false,
    label: 'variant.headers.gnomad_sv_ac',
    additionalFields: ['gnomad_ac'],
  },
  {
    id: 'gnomad_sc',
    visible: false,
    label: 'variant.headers.gnomad_sv_sc',
    additionalFields: ['gnomad_sc'],
  },
  {
    id: 'nb_genes',
    visible: true,
    label: 'variant.headers.nb_genes',
  },
  {
    id: 'calls',
    visible: false,
    label: 'variant.headers.calls',
    additionalFields: ['calls'],
  },
  {
    id: 'filter',
    visible: false,
    label: 'variant.headers.filter',
    additionalFields: ['filter'],
  },
  {
    id: 'quality',
    visible: false,
    label: 'variant.headers.quality',
    additionalFields: ['quality'],
  },
  {
    id: 'bc',
    visible: false,
    label: 'variant.headers.bc',
    additionalFields: ['bc'],
  },
  {
    id: 'pe',
    visible: false,
    label: 'variant.headers.pe',
    additionalFields: ['pe'],
  },
  ...getParentSettings('mother'),
  ...getParentSettings('father'),
]);

export { getGermlineCNVOccurrenceColumns, defaultGermlineCNVSettings };
