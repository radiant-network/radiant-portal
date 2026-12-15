import { describe, expect, it } from 'vitest';

import { getVisibleAggregations } from '../../../../components/base/query-builder/libs/aggregations';
import { type AggregationConfig, FilterTypes } from '../../../../components/cores/applications-config';
import en from '../../../../translations/common/en.json';

import { radiantConfig } from './portal-config';

const NOT_A_FACET: FilterTypes[] = [
  FilterTypes.DIVIDER,
  FilterTypes.SEARCH_BY,
  FilterTypes.SEARCH_BY_VARIANT,
  FilterTypes.UPLOAD_LIST,
];
const facetLabels = en.common.facets.labels as Record<string, string>;

/** Each facet of each sidebar group, in display order: its key, then its default operator, `dictionary`, badge and `tooltip` when it has them. */
function describeFacets(aggregations: AggregationConfig) {
  return Object.fromEntries(
    Object.entries(getVisibleAggregations(aggregations)).map(([group, { items }]) => [
      group,
      items
        .filter(item => !NOT_A_FACET.includes(item.type))
        .map(item =>
          [
            item.key,
            item.defaults && 'defaultOperator' in item.defaults && item.defaults.defaultOperator,
            item.withDictionary && 'dictionary',
            item.badge?.toUpperCase(),
            facetLabels[`${item.translation_key}_tooltip`] && 'tooltip',
          ]
            .filter(Boolean)
            .join(' '),
        ),
    ]),
  );
}

/** The search inputs of each sidebar group that has some, by key. */
function describeSearches(aggregations: AggregationConfig) {
  return Object.fromEntries(
    Object.entries(getVisibleAggregations(aggregations))
      .map(([group, { items }]) => [
        group,
        items
          .filter(item => [FilterTypes.SEARCH_BY, FilterTypes.SEARCH_BY_VARIANT].includes(item.type))
          .map(item => item.key),
      ])
      .filter(([, keys]) => keys.length > 0),
  );
}

const GENE_PANELS = [
  'hpo_gene_panel tooltip',
  'orphanet_gene_panel',
  'omim_gene_panel tooltip',
  'ddd_gene_panel tooltip',
  'cosmic_gene_panel tooltip',
];
const SNV_PREDICTIONS = [
  'cadd_score > tooltip',
  'cadd_phred > tooltip',
  'dann_score > tooltip',
  'fathmm_pred tooltip',
  'lrt_pred dictionary tooltip',
  'polyphen2_hvar_pred tooltip',
  'revel_score > tooltip',
  'spliceai_ds >',
  'sift_pred tooltip',
  'cmc_sample_mutated < tooltip',
  'cmc_sample_ratio < tooltip',
  'cmc_tier tooltip',
];
const GERMLINE_FREQUENCIES = [
  'germline_pf_wgs < WGS tooltip',
  'germline_pf_wgs_affected < WGS tooltip',
  'germline_pf_wgs_not_affected < WGS tooltip',
];
const GERMLINE_WXS_FREQUENCIES = [
  'germline_pf_wxs < WXS tooltip',
  'germline_pf_wxs_affected < WXS tooltip',
  'germline_pf_wxs_not_affected < WXS tooltip',
];
const PUBLIC_FREQUENCIES = ['gnomad_af < tooltip', 'topmed_af < tooltip', 'thousand_genome_af < tooltip'];
const SNV_VARIANT = ['variant_class dictionary', 'consequence dictionary', 'chromosome dictionary', 'start between'];
const SNV_GENE = [
  'biotype dictionary',
  'gnomad_pli >',
  'gnomad_loeuf <',
  'omim_inheritance dictionary',
  ...GENE_PANELS,
];

describe('Radiant portal facets', () => {
  it('configures the germline SNV facets', () => {
    expect(describeFacets(radiantConfig.germline_snv_occurrence.aggregations)).toEqual({
      panel: ['tenant_gene_panel'],
      variant: SNV_VARIANT,
      gene: SNV_GENE,
      pathogenicity: [
        'clinvar dictionary',
        'vep_impact dictionary tooltip',
        'exomiser_gene_combined_score > tooltip',
        'exomiser_acmg_classification',
        'exomiser_acmg_evidence',
        ...SNV_PREDICTIONS,
      ],
      frequency: [...GERMLINE_FREQUENCIES, ...GERMLINE_WXS_FREQUENCIES, ...PUBLIC_FREQUENCIES],
      occurrence: [
        'zygosity',
        'mother_zygosity',
        'father_zygosity',
        'parental_origin',
        'transmission_mode dictionary tooltip',
        'has_comphet tooltip',
        'filter',
        'info_qd >',
        'ad_alt >',
        'ad_total >',
        'ad_ratio >',
        'genotype_quality >',
      ],
    });
  });

  it('configures the germline CNV facets', () => {
    expect(describeFacets(radiantConfig.germline_cnv_occurrence.aggregations)).toEqual({
      panel: ['tenant_gene_panel'],
      variant: [
        'type dictionary',
        'cn dictionary',
        'length >',
        'chromosome dictionary',
        'start between',
        'end <',
        'nb_snv > tooltip',
      ],
      gene: ['cytoband', ...GENE_PANELS],
      pathogenicity: [
        'exomiser_gene_combined_score > tooltip',
        'exomiser_acmg_classification tooltip',
        'exomiser_acmg_evidence',
      ],
      frequency: ['gnomad_sf < tooltip', 'gnomad_sc < tooltip'],
      occurrence: ['parental_origin', 'transmission_mode dictionary tooltip'],
      metric_qc: ['filter', 'quality >', 'pe < tooltip', 'sm < tooltip'],
    });
  });

  it('configures the somatic SNV tumor-normal facets', () => {
    expect(describeFacets(radiantConfig.somatic_snv_tn_occurrence.aggregations)).toEqual({
      panel: ['tenant_gene_panel'],
      variant: SNV_VARIANT,
      gene: SNV_GENE,
      pathogenicity: ['clinvar dictionary', 'vep_impact dictionary tooltip', ...SNV_PREDICTIONS],
      frequency: [
        'somatic_pf_to_wgs < WGS tooltip',
        'somatic_pf_tn_wgs < WGS tooltip',
        ...GERMLINE_FREQUENCIES,
        'somatic_pf_to_wxs < WXS tooltip',
        'somatic_pf_tn_wxs < WXS tooltip',
        ...GERMLINE_WXS_FREQUENCIES,
        ...PUBLIC_FREQUENCIES,
      ],
      occurrence: ['filter', 'info_qd >', 'ad_alt >', 'ad_total >', 'ad_ratio >', 'sq >', 'aq >'],
    });
  });

  it.each([
    ['germline SNV', radiantConfig.germline_snv_occurrence.aggregations, true],
    ['germline CNV', radiantConfig.germline_cnv_occurrence.aggregations, false],
    ['somatic SNV tumor-normal', radiantConfig.somatic_snv_tn_occurrence.aggregations, true],
  ])('searches the %s variants by gene, and by variant when they are SNVs', (_, aggregations, bySnv) => {
    expect(describeSearches(aggregations)).toEqual({
      ...(bySnv && { variant: ['search_by_hgvsg'] }),
      gene: ['search_by_symbol'],
    });
  });
});
