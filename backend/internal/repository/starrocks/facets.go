package starrocks

import (
	"context"
	"fmt"
	"maps"

	"github.com/radiant-network/radiant-api/internal/types"
)

type Facet = types.Facet

type FacetsRepository struct {
	facetsDictionary            map[string]Facet
	germlineCNVFacetsDictionary map[string]Facet
	somaticCNVFacetsDictionary  map[string]Facet
}

func NewFacetsRepository() *FacetsRepository {
	dictionary := map[string]Facet{
		"cmc_tier": {
			Name:   "cmc_tier",
			Values: []string{"1", "2", "3", "Other"},
		},
		"variant_class": {
			Name:   "variant_class",
			Values: []string{"insertion", "deletion", "SNV", "indel", "substitution", "sequence_alteration"},
		},
		"consequence": {
			Name: "consequence",
			Values: []string{
				"transcript_ablation", "splice_acceptor_variant", "splice_donor_variant", "stop_gained", "frameshift_variant",
				"stop_lost", "start_lost", "transcript_amplification", "inframe_insertion", "inframe_deletion",
				"missense_variant", "protein_altering_variant", "splice_region_variant", "splice_donor_5th_base_variant", "splice_donor_region_variant",
				"splice_polypyrimidine_tract_variant", "incomplete_terminal_codon_variant", "start_retained_variant", "stop_retained_variant", "synonymous_variant",
				"coding_sequence_variant", "mature_miRNA_variant", "5_prime_UTR_variant", "3_prime_UTR_variant", "non_coding_transcript_exon_variant",
				"intron_variant", "NMD_transcript_variant", "non_coding_transcript_variant", "upstream_gene_variant", "downstream_gene_variant",
				"TFBS_ablation", "TFBS_amplification", "TF_binding_site_variant", "regulatory_region_ablation", "regulatory_region_amplification",
				"feature_elongation", "regulatory_region_variant", "feature_truncation", "intergenic_variant",
			},
		},
		"chromosome": {
			Name: "chromosome",
			Values: []string{
				"1", "2", "3", "4", "5",
				"6", "7", "8", "9", "10",
				"11", "12", "13", "14", "15",
				"16", "17", "18", "19", "20",
				"21", "22", "X", "Y", "M",
			},
		},
		"biotype": {
			Name: "biotype",
			Values: []string{
				"IG_C_gene", "IG_D_gene", "IG_J_gene", "IG_LV_gene", "IG_V_gene",
				"TR_C_gene", "TR_J_gene", "TR_V_gene", "TR_D_gene", "IG_pseudogene",
				"IG_C_pseudogene", "IG_J_pseudogene", "IG_V_pseudogene", "TR_V_pseudogene", "TR_J_pseudogene",
				"Mt_rRNA", "Mt_tRNA", "miRNA", "misc_RNA", "rRNA",
				"scRNA", "snRNA", "snoRNA", "ribozyme", "sRNA",
				"scaRNA", "lncRNA", "Mt_tRNA_pseudogene", "tRNA_pseudogene", "snoRNA_pseudogene",
				"snRNA_pseudogene", "scRNA_pseudogene", "rRNA_pseudogene", "misc_RNA_pseudogene", "miRNA_pseudogene",
				"TEC", "nonsense_mediated_decay", "non_stop_decay", "retained_intron", "protein_coding",
				"protein_coding_LoF", "protein_coding_CDS_not_defined", "processed_transcript", "non_coding", "ambiguous_orf",
				"sense_intronic", "sense_overlapping", "antisense_RNA", "known_ncrna", "pseudogene",
				"processed_pseudogene", "polymorphic_pseudogene", "retrotransposed", "transcribed_processed_pseudogene", "transcribed_unprocessed_pseudogene",
				"transcribed_unitary_pseudogene", "translated_processed_pseudogene", "translated_unprocessed_pseudogene", "unitary_pseudogene", "unprocessed_pseudogene",
				"artifact", "lincRNA", "macro_lncRNA", "3prime_overlapping_ncRNA", "disrupted_domain",
				"vault_RNA", "bidirectional_promoter_lncRNA", "transcribed_pseudogene", "ncRNA_pseudogene", "ncRNA",
				"Y_RNA", "RNase_P_RNA", "RNase_MRP_RNA", "telomerase_RNA", "tRNA", "",
			},
		},
		"omim_inheritance": {
			Name: "omim_inheritance",
			Values: []string{
				"?AD", "?AR", "?DD", "?DR", "?IC",
				"?Mi", "?Mu", "?SMo", "?Smu", "?XL",
				"?XLD", "?XLR", "?YL", "AD", "AR",
				"DD", "DR", "IC", "Mi", "Mu",
				"NA", "NRP", "NRT", "SMo", "Smu",
				"XL", "XLD", "XLR", "YL",
			},
		},
		"clinvar": {
			Name: "clinvar",
			Values: []string{
				"Affects", "association", "association_not_found", "Benign", "confers_sensitivity",
				"Conflicting_classifications_of_pathogenicity", "conflicting_data_from_submitters", "Conflicting_interpretations_of_pathogenicity", "drug_response", "Established_risk_allele",
				"Likely_benign", "Likely_pathogenic", "likely_pathogenic_low_penetrance", "Likely_risk_allele", "_low_penetrance",
				"no_classification_for_the_single_variant", "not_provided", "other", "Pathogenic", "pathogenic_low_penetrance",
				"protective", "risk_factor", "Uncertain_risk_allele", "Uncertain_significance",
			},
		},
		"vep_impact": {
			Name: "vep_impact",
			Values: []string{
				"HIGH", "MODERATE", "LOW", "MODIFIER",
			},
		},
		"lrt_pred": {
			Name: "lrt_pred",
			Values: []string{
				"D", "N", "U",
			},
		},
		"transmission_mode": {
			Name: "transmission_mode",
			Values: []string{
				"autosomal_dominant_de_novo", "autosomal_dominant", "autosomal_recessive", "x_linked_dominant_de_novo", "x_linked_recessive_de_novo",
				"x_linked_dominant", "x_linked_recessive", "uniparental_disomy", "non_carrier_proband", "unknown_parents_genotype",
				"unknown_father_genotype", "unknown_mother_genotype", "unknown_proband_genotype",
			},
		},
		"type": {
			Name: "type",
			Values: []string{
				"GAIN", "LOSS", "GAINLOH", "CNLOH",
			},
		},
	}

	// The cnv-post-processing tags share the field name transmission_mode with the germline SNV
	// modes, but none of the values, except x_linked_recessive.
	germlineCNVDictionary := maps.Clone(dictionary)
	germlineCNVDictionary["transmission_mode"] = Facet{
		Name: "transmission_mode",
		Values: []string{
			"denovo", "denovo_suspect", "possible_denovo", "x_linked_denovo", "x_linked_recessive",
			"inherited_maternal", "inherited_paternal", "possible_inherited_maternal", "possible_inherited_paternal",
			"recessive", "recessive_lowconf", "inheritance_unresolved", "mendelian_inconsistent", "unknown_cn",
		},
	}
	germlineCNVDictionary["cn"] = Facet{Name: "cn", Values: types.GermlineCNVCNField.BucketLabels()}

	somaticCNVDictionary := maps.Clone(dictionary)
	somaticCNVDictionary["cn"] = Facet{Name: "cn", Values: types.SomaticCNVCNField.BucketLabels()}

	return &FacetsRepository{
		facetsDictionary:            dictionary,
		germlineCNVFacetsDictionary: germlineCNVDictionary,
		somaticCNVFacetsDictionary:  somaticCNVDictionary,
	}
}

func (r *FacetsRepository) GetFacets(ctx context.Context, facetNames []string) ([]Facet, error) {
	return lookupFacets(facetNames, r.facetsDictionary)
}

func (r *FacetsRepository) GetGermlineCNVFacets(ctx context.Context, facetNames []string) ([]Facet, error) {
	return lookupFacets(facetNames, r.germlineCNVFacetsDictionary)
}

func (r *FacetsRepository) GetSomaticCNVFacets(ctx context.Context, facetNames []string) ([]Facet, error) {
	return lookupFacets(facetNames, r.somaticCNVFacetsDictionary)
}

func lookupFacets(facetNames []string, dictionary map[string]Facet) ([]Facet, error) {
	if len(facetNames) == 0 {
		return nil, fmt.Errorf("no facet names provided")
	}

	var facets []Facet
	for _, name := range facetNames {
		facet, exists := dictionary[name]
		if !exists {
			return nil, fmt.Errorf("facet \"%s\" not found", name)
		}
		facets = append(facets, facet)
	}
	return facets, nil
}
