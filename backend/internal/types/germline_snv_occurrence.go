package types

// GermlineSNVOccurrence represents a germline SNV occurrence
// @Description GermlineSNVOccurrence represents a germline SNV occurrence
type GermlineSNVOccurrence struct {
	SeqId                      int                    `json:"seq_id" validate:"required"`
	TaskId                     int                    `json:"task_id" validate:"required"`
	Chromosome                 string                 `json:"chromosome" validate:"required"`
	Start                      int64                  `json:"start" validate:"required"`
	End                        int64                  `json:"end" validate:"required"`
	LocusId                    string                 `json:"locus_id" validate:"required"`
	Locus                      string                 `json:"locus" validate:"required"`
	GenotypeQuality            int32                  `json:"genotype_quality" validate:"required"`
	Filter                     string                 `json:"filter,omitempty"`
	Zygosity                   string                 `json:"zygosity" validate:"required"`
	GermlinePfWgs              float64                `json:"germline_pf_wgs" validate:"required"`
	GermlinePcWgs              int                    `json:"germline_pc_wgs,omitempty"`
	GermlinePnWgs              int                    `json:"germline_pn_wgs,omitempty"`
	GermlineHomWgs             *int                   `json:"germline_hom_wgs,omitempty"` // Number of patients with a HOM or HEM call
	GermlineAfWgs              *float64               `json:"germline_af_wgs,omitempty"`  // Approximate allele frequency, (pc + hom) / (2 * pn). Assumes diploid genotypes; HEM is counted as HOM.
	GermlinePcWgsAffected      *int                   `json:"germline_pc_wgs_affected,omitempty"`
	GermlinePnWgsAffected      *int                   `json:"germline_pn_wgs_affected,omitempty"`
	GermlinePfWgsAffected      *float64               `json:"germline_pf_wgs_affected,omitempty"`
	GermlineHomWgsAffected     *int                   `json:"germline_hom_wgs_affected,omitempty"` // Number of patients with a HOM or HEM call
	GermlineAfWgsAffected      *float64               `json:"germline_af_wgs_affected,omitempty"`  // Approximate allele frequency, (pc + hom) / (2 * pn). Assumes diploid genotypes; HEM is counted as HOM.
	GermlinePcWgsNotAffected   *int                   `json:"germline_pc_wgs_not_affected,omitempty"`
	GermlinePnWgsNotAffected   *int                   `json:"germline_pn_wgs_not_affected,omitempty"`
	GermlinePfWgsNotAffected   *float64               `json:"germline_pf_wgs_not_affected,omitempty"`
	GermlineHomWgsNotAffected  *int                   `json:"germline_hom_wgs_not_affected,omitempty"` // Number of patients with a HOM or HEM call
	GermlineAfWgsNotAffected   *float64               `json:"germline_af_wgs_not_affected,omitempty"`  // Approximate allele frequency, (pc + hom) / (2 * pn). Assumes diploid genotypes; HEM is counted as HOM.
	GermlinePcWxs              *int                   `json:"germline_pc_wxs,omitempty"`
	GermlinePnWxs              *int                   `json:"germline_pn_wxs,omitempty"`
	GermlinePfWxs              *float64               `json:"germline_pf_wxs,omitempty"`
	GermlineHomWxs             *int                   `json:"germline_hom_wxs,omitempty"` // Number of patients with a HOM or HEM call
	GermlineAfWxs              *float64               `json:"germline_af_wxs,omitempty"`  // Approximate allele frequency, (pc + hom) / (2 * pn). Assumes diploid genotypes; HEM is counted as HOM.
	GermlinePcWxsAffected      *int                   `json:"germline_pc_wxs_affected,omitempty"`
	GermlinePnWxsAffected      *int                   `json:"germline_pn_wxs_affected,omitempty"`
	GermlinePfWxsAffected      *float64               `json:"germline_pf_wxs_affected,omitempty"`
	GermlineHomWxsAffected     *int                   `json:"germline_hom_wxs_affected,omitempty"` // Number of patients with a HOM or HEM call
	GermlineAfWxsAffected      *float64               `json:"germline_af_wxs_affected,omitempty"`  // Approximate allele frequency, (pc + hom) / (2 * pn). Assumes diploid genotypes; HEM is counted as HOM.
	GermlinePcWxsNotAffected   *int                   `json:"germline_pc_wxs_not_affected,omitempty"`
	GermlinePnWxsNotAffected   *int                   `json:"germline_pn_wxs_not_affected,omitempty"`
	GermlinePfWxsNotAffected   *float64               `json:"germline_pf_wxs_not_affected,omitempty"`
	GermlineHomWxsNotAffected  *int                   `json:"germline_hom_wxs_not_affected,omitempty"` // Number of patients with a HOM or HEM call
	GermlineAfWxsNotAffected   *float64               `json:"germline_af_wxs_not_affected,omitempty"`  // Approximate allele frequency, (pc + hom) / (2 * pn). Assumes diploid genotypes; HEM is counted as HOM.
	SomaticPcTnWgs             *int                   `json:"somatic_pc_tn_wgs,omitempty"`
	SomaticPnTnWgs             *int                   `json:"somatic_pn_tn_wgs,omitempty"`
	SomaticPfTnWgs             *float64               `json:"somatic_pf_tn_wgs,omitempty"`
	SomaticHomTnWgs            *int                   `json:"somatic_hom_tn_wgs,omitempty"` // Number of patients with a HOM or HEM tumor call
	SomaticAfTnWgs             *float64               `json:"somatic_af_tn_wgs,omitempty"`  // Approximate allele frequency, (pc + hom) / (2 * pn). Assumes diploid genotypes; HEM is counted as HOM. Does not account for tumor purity, copy number or loss of heterozygosity.
	SomaticPcTnWxs             *int                   `json:"somatic_pc_tn_wxs,omitempty"`
	SomaticPnTnWxs             *int                   `json:"somatic_pn_tn_wxs,omitempty"`
	SomaticPfTnWxs             *float64               `json:"somatic_pf_tn_wxs,omitempty"`
	SomaticHomTnWxs            *int                   `json:"somatic_hom_tn_wxs,omitempty"` // Number of patients with a HOM or HEM tumor call
	SomaticAfTnWxs             *float64               `json:"somatic_af_tn_wxs,omitempty"`  // Approximate allele frequency, (pc + hom) / (2 * pn). Assumes diploid genotypes; HEM is counted as HOM. Does not account for tumor purity, copy number or loss of heterozygosity.
	SomaticPcToWgs             *int                   `json:"somatic_pc_to_wgs,omitempty"`
	SomaticPnToWgs             *int                   `json:"somatic_pn_to_wgs,omitempty"`
	SomaticPfToWgs             *float64               `json:"somatic_pf_to_wgs,omitempty"`
	SomaticHomToWgs            *int                   `json:"somatic_hom_to_wgs,omitempty"` // Number of patients with a HOM or HEM tumor call
	SomaticAfToWgs             *float64               `json:"somatic_af_to_wgs,omitempty"`  // Approximate allele frequency, (pc + hom) / (2 * pn). Assumes diploid genotypes; HEM is counted as HOM. Does not account for tumor purity, copy number or loss of heterozygosity.
	SomaticPcToWxs             *int                   `json:"somatic_pc_to_wxs,omitempty"`
	SomaticPnToWxs             *int                   `json:"somatic_pn_to_wxs,omitempty"`
	SomaticPfToWxs             *float64               `json:"somatic_pf_to_wxs,omitempty"`
	SomaticHomToWxs            *int                   `json:"somatic_hom_to_wxs,omitempty"` // Number of patients with a HOM or HEM tumor call
	SomaticAfToWxs             *float64               `json:"somatic_af_to_wxs,omitempty"`  // Approximate allele frequency, (pc + hom) / (2 * pn). Assumes diploid genotypes; HEM is counted as HOM. Does not account for tumor purity, copy number or loss of heterozygosity.
	GnomadAf                   float64                `json:"gnomad_af" validate:"required"`
	GnomadV3Af                 float64                `json:"gnomad_v3_af" validate:"required" extensions:"x-deprecated"` // Deprecated alias of gnomad_af, same value.
	Hgvsg                      string                 `json:"hgvsg" validate:"required"`
	OmimInheritanceCode        JsonArray[string]      `gorm:"type:json" json:"omim_inheritance_code,omitempty"`
	AdRatio                    float32                `json:"ad_ratio" validate:"required"`
	VariantClass               string                 `json:"variant_class" validate:"required"`
	VepImpact                  VepImpact              `json:"vep_impact,omitempty" enums:"MODIFIER,LOW,MODERATE,HIGH"`
	Symbol                     string                 `json:"symbol,omitempty"`
	Clinvar                    JsonArray[string]      `gorm:"type:json" json:"clinvar,omitempty"`
	IsManeSelect               bool                   `json:"is_mane_select"`
	IsManePlus                 bool                   `json:"is_mane_plus"`
	IsCanonical                bool                   `json:"is_canonical"`
	AaChange                   string                 `json:"aa_change,omitempty"`
	Rsnumber                   string                 `json:"rsnumber,omitempty"`
	PickedConsequences         JsonArray[string]      `gorm:"type:json" json:"picked_consequences" validate:"required"`
	TranscriptId               string                 `json:"transcript_id,omitempty"`
	MaxImpactScore             int                    `json:"max_impact_score" validate:"required"`
	HasInterpretation          bool                   `json:"has_interpretation" validate:"required"`
	HasNote                    bool                   `json:"has_note" validate:"required"`
	FlagType                   OccurrenceFlagType     `json:"flag_type,omitempty" enums:"flag,pin,star"`
	ExomiserMoi                string                 `json:"exomiser_moi" validate:"required"`
	ExomiserAcmgClassification string                 `json:"exomiser_acmg_classification" validate:"required"`
	ExomiserAcmgEvidence       JsonArray[string]      `gorm:"type:json" json:"exomiser_acmg_evidence" validate:"required"`
	ExomiserVariantScore       float64                `json:"exomiser_variant_score" validate:"required"`
	ExomiserGeneCombinedScore  float64                `json:"exomiser_gene_combined_score" validate:"required"`
	CmcSampleMutated           *int                   `json:"cmc_sample_mutated,omitempty"`
	CmcSampleRatio             *float64               `json:"cmc_sample_ratio,omitempty"`
	CmcTier                    *string                `json:"cmc_tier,omitempty"`
	CmcMutationUrl             *string                `json:"cmc_mutation_url,omitempty"`
	HasComphet                 *bool                  `json:"has_comphet,omitempty"`                    // True when the variant has a compound heterozygous partner (slivar), false otherwise, absent when not computed
	ComphetGenes               JsonArray[ComphetGene] `gorm:"type:json" json:"comphet_genes,omitempty"` // Number of compound heterozygous partners per gene

	InterpretationClassificationCounts JsonMap[string, int] `gorm:"type:json" json:"interpretation_classification_counts,omitempty"`
} // @name GermlineSNVOccurrence

// ComphetGene is the number of compound heterozygous partners of a variant in one gene
// @Description ComphetGene is the number of compound heterozygous partners of a variant in one gene
type ComphetGene struct {
	Symbol string `json:"symbol" validate:"required"`
	Nb     int    `json:"nb" validate:"required"`
} // @name ComphetGene

type ExpandedGermlineSNVOccurrence = struct {
	LocusId                            string                   `json:"locus_id" validate:"required"`
	Hgvsg                              string                   `json:"hgvsg" validate:"required"`
	Locus                              string                   `json:"locus" validate:"required"`
	Chromosome                         string                   `json:"chromosome"`
	Start                              int64                    `json:"start,omitempty"`
	End                                int64                    `json:"end,omitempty"`
	Symbol                             string                   `json:"symbol,omitempty"`
	TranscriptId                       string                   `json:"transcript_id,omitempty"`
	IsCanonical                        bool                     `json:"is_canonical"`
	IsManeSelect                       bool                     `json:"is_mane_select"`
	IsManePlus                         bool                     `json:"is_mane_plus"`
	ExonRank                           int                      `json:"exon_rank,omitempty"`
	ExonTotal                          int                      `json:"exon_total,omitempty"`
	DnaChange                          string                   `json:"dna_change,omitempty"`
	VepImpact                          VepImpact                `json:"vep_impact,omitempty" enums:"MODIFIER,LOW,MODERATE,HIGH"`
	Consequences                       JsonArray[string]        `gorm:"type:json" json:"picked_consequences" validate:"required"`
	AaChange                           string                   `json:"aa_change,omitempty"`
	Rsnumber                           string                   `json:"rsnumber,omitempty"`
	ClinvarInterpretation              JsonArray[string]        `gorm:"type:json" json:"clinvar,omitempty"`
	GnomadPli                          float32                  `json:"gnomad_pli,omitempty"`
	GnomadLoeuf                        float32                  `json:"gnomad_loeuf,omitempty"`
	SpliceaiType                       JsonArray[string]        `gorm:"type:json" json:"spliceai_type,omitempty"`
	SpliceaiDs                         float32                  `json:"spliceai_ds,omitempty"`
	GermlinePfWgs                      *float64                 `json:"germline_pf_wgs,omitempty"`
	GermlinePcWgsAffected              *int                     `json:"germline_pc_wgs_affected,omitempty"`
	GermlinePnWgsAffected              *int                     `json:"germline_pn_wgs_affected,omitempty"`
	GermlinePfWgsAffected              *float64                 `json:"germline_pf_wgs_affected,omitempty"`
	GermlinePcWgsNotAffected           *int                     `json:"germline_pc_wgs_not_affected,omitempty"`
	GermlinePnWgsNotAffected           *int                     `json:"germline_pn_wgs_not_affected,omitempty"`
	GermlinePfWgsNotAffected           *float64                 `json:"germline_pf_wgs_not_affected,omitempty"`
	GermlinePcWgs                      *int                     `json:"germline_pc_wgs,omitempty"`
	GermlinePnWgs                      *int                     `json:"germline_pn_wgs,omitempty"`
	GermlineHomWgs                     *int                     `json:"germline_hom_wgs,omitempty"`              // Number of patients with a HOM or HEM call
	GermlineAfWgs                      *float64                 `json:"germline_af_wgs,omitempty"`               // Approximate allele frequency, (pc + hom) / (2 * pn). Assumes diploid genotypes; HEM is counted as HOM.
	GermlineHomWgsAffected             *int                     `json:"germline_hom_wgs_affected,omitempty"`     // Number of patients with a HOM or HEM call
	GermlineAfWgsAffected              *float64                 `json:"germline_af_wgs_affected,omitempty"`      // Approximate allele frequency, (pc + hom) / (2 * pn). Assumes diploid genotypes; HEM is counted as HOM.
	GermlineHomWgsNotAffected          *int                     `json:"germline_hom_wgs_not_affected,omitempty"` // Number of patients with a HOM or HEM call
	GermlineAfWgsNotAffected           *float64                 `json:"germline_af_wgs_not_affected,omitempty"`  // Approximate allele frequency, (pc + hom) / (2 * pn). Assumes diploid genotypes; HEM is counted as HOM.
	GermlinePcWxs                      *int                     `json:"germline_pc_wxs,omitempty"`
	GermlinePnWxs                      *int                     `json:"germline_pn_wxs,omitempty"`
	GermlinePfWxs                      *float64                 `json:"germline_pf_wxs,omitempty"`
	GermlineHomWxs                     *int                     `json:"germline_hom_wxs,omitempty"` // Number of patients with a HOM or HEM call
	GermlineAfWxs                      *float64                 `json:"germline_af_wxs,omitempty"`  // Approximate allele frequency, (pc + hom) / (2 * pn). Assumes diploid genotypes; HEM is counted as HOM.
	GermlinePcWxsAffected              *int                     `json:"germline_pc_wxs_affected,omitempty"`
	GermlinePnWxsAffected              *int                     `json:"germline_pn_wxs_affected,omitempty"`
	GermlinePfWxsAffected              *float64                 `json:"germline_pf_wxs_affected,omitempty"`
	GermlineHomWxsAffected             *int                     `json:"germline_hom_wxs_affected,omitempty"` // Number of patients with a HOM or HEM call
	GermlineAfWxsAffected              *float64                 `json:"germline_af_wxs_affected,omitempty"`  // Approximate allele frequency, (pc + hom) / (2 * pn). Assumes diploid genotypes; HEM is counted as HOM.
	GermlinePcWxsNotAffected           *int                     `json:"germline_pc_wxs_not_affected,omitempty"`
	GermlinePnWxsNotAffected           *int                     `json:"germline_pn_wxs_not_affected,omitempty"`
	GermlinePfWxsNotAffected           *float64                 `json:"germline_pf_wxs_not_affected,omitempty"`
	GermlineHomWxsNotAffected          *int                     `json:"germline_hom_wxs_not_affected,omitempty"` // Number of patients with a HOM or HEM call
	GermlineAfWxsNotAffected           *float64                 `json:"germline_af_wxs_not_affected,omitempty"`  // Approximate allele frequency, (pc + hom) / (2 * pn). Assumes diploid genotypes; HEM is counted as HOM.
	SomaticPcTnWgs                     *int                     `json:"somatic_pc_tn_wgs,omitempty"`
	SomaticPnTnWgs                     *int                     `json:"somatic_pn_tn_wgs,omitempty"`
	SomaticPfTnWgs                     *float64                 `json:"somatic_pf_tn_wgs,omitempty"`
	SomaticHomTnWgs                    *int                     `json:"somatic_hom_tn_wgs,omitempty"` // Number of patients with a HOM or HEM tumor call
	SomaticAfTnWgs                     *float64                 `json:"somatic_af_tn_wgs,omitempty"`  // Approximate allele frequency, (pc + hom) / (2 * pn). Assumes diploid genotypes; HEM is counted as HOM. Does not account for tumor purity, copy number or loss of heterozygosity.
	SomaticPcTnWxs                     *int                     `json:"somatic_pc_tn_wxs,omitempty"`
	SomaticPnTnWxs                     *int                     `json:"somatic_pn_tn_wxs,omitempty"`
	SomaticPfTnWxs                     *float64                 `json:"somatic_pf_tn_wxs,omitempty"`
	SomaticHomTnWxs                    *int                     `json:"somatic_hom_tn_wxs,omitempty"` // Number of patients with a HOM or HEM tumor call
	SomaticAfTnWxs                     *float64                 `json:"somatic_af_tn_wxs,omitempty"`  // Approximate allele frequency, (pc + hom) / (2 * pn). Assumes diploid genotypes; HEM is counted as HOM. Does not account for tumor purity, copy number or loss of heterozygosity.
	SomaticPcToWgs                     *int                     `json:"somatic_pc_to_wgs,omitempty"`
	SomaticPnToWgs                     *int                     `json:"somatic_pn_to_wgs,omitempty"`
	SomaticPfToWgs                     *float64                 `json:"somatic_pf_to_wgs,omitempty"`
	SomaticHomToWgs                    *int                     `json:"somatic_hom_to_wgs,omitempty"` // Number of patients with a HOM or HEM tumor call
	SomaticAfToWgs                     *float64                 `json:"somatic_af_to_wgs,omitempty"`  // Approximate allele frequency, (pc + hom) / (2 * pn). Assumes diploid genotypes; HEM is counted as HOM. Does not account for tumor purity, copy number or loss of heterozygosity.
	SomaticPcToWxs                     *int                     `json:"somatic_pc_to_wxs,omitempty"`
	SomaticPnToWxs                     *int                     `json:"somatic_pn_to_wxs,omitempty"`
	SomaticPfToWxs                     *float64                 `json:"somatic_pf_to_wxs,omitempty"`
	SomaticHomToWxs                    *int                     `json:"somatic_hom_to_wxs,omitempty"` // Number of patients with a HOM or HEM tumor call
	SomaticAfToWxs                     *float64                 `json:"somatic_af_to_wxs,omitempty"`  // Approximate allele frequency, (pc + hom) / (2 * pn). Assumes diploid genotypes; HEM is counted as HOM. Does not account for tumor purity, copy number or loss of heterozygosity.
	GnomadAf                           float64                  `json:"gnomad_af" validate:"required"`
	GnomadV3Af                         float64                  `json:"gnomad_v3_af" validate:"required" extensions:"x-deprecated"` // Deprecated alias of gnomad_af, same value.
	SiftPred                           string                   `json:"sift_pred,omitempty"`
	SiftScore                          float32                  `json:"sift_score,omitempty"`
	RevelScore                         float32                  `json:"revel_score,omitempty"`
	FathmmPred                         string                   `json:"fathmm_pred,omitempty"`
	FathmmScore                        float32                  `json:"fathmm_score,omitempty"`
	CaddPhred                          float32                  `json:"cadd_phred,omitempty"`
	CaddScore                          float32                  `json:"cadd_score,omitempty"`
	DannScore                          float32                  `json:"dann_score,omitempty"`
	LrtPred                            string                   `json:"lrt_pred,omitempty"`
	LrtScore                           float32                  `json:"lrt_score,omitempty"`
	Polyphen2HvarPred                  string                   `json:"polyphen2_hvar_pred,omitempty"`
	Polyphen2HvarScore                 float32                  `json:"polyphen2_hvar_score,omitempty"`
	Zygosity                           string                   `json:"zygosity,omitempty"`
	TransmissionMode                   string                   `json:"transmission,omitempty"`
	ParentalOrigin                     string                   `json:"parental_origin,omitempty"`
	OmimConditions                     JsonArray[OmimGenePanel] `gorm:"type:json" json:"omim_conditions,omitempty"`
	FatherCalls                        JsonArray[int]           `gorm:"type:json" json:"father_calls,omitempty"`
	MotherCalls                        JsonArray[int]           `gorm:"type:json" json:"mother_calls,omitempty"`
	FatherZygosity                     string                   `json:"father_zygosity,omitempty"`
	MotherZygosity                     string                   `json:"mother_zygosity,omitempty"`
	FatherGq                           *int32                   `json:"father_gq,omitempty"`
	MotherGq                           *int32                   `json:"mother_gq,omitempty"`
	InfoQd                             float32                  `json:"qd,omitempty"`
	AdAlt                              int32                    `json:"ad_alt,omitempty"`
	AdTotal                            int32                    `json:"ad_total,omitempty"`
	Gq                                 int32                    `json:"genotype_quality" validate:"required"`
	Filter                             string                   `json:"filter,omitempty"`
	ExomiserAcmgEvidence               JsonArray[string]        `gorm:"type:json" json:"exomiser_acmg_evidence" validate:"required"`
	ExomiserGeneCombinedScore          float64                  `json:"exomiser_gene_combined_score" validate:"required"`
	ExomiserAcmgClassification         string                   `json:"exomiser_acmg_classification,omitempty"`
	ExomiserACMGClassificationCounts   JsonMap[string, int]     `gorm:"type:json" json:"exomiser_acmg_classification_counts,omitempty"`
	InterpretationClassificationCounts JsonMap[string, int]     `gorm:"type:json" json:"interpretation_classification_counts,omitempty"`
	EnsemblGeneId                      string                   `json:"ensembl_gene_id,omitempty"`
} // @name ExpandedGermlineSNVOccurrence

var GermlineSNVOccurrenceTable = Table{
	Name:      "germline__snv__occurrence",
	Alias:     "g_snv_o",
	PerTenant: true,
}

var GermlineSNVFilterField = Field{
	Name:            "filter",
	CanBeSelected:   true,
	CanBeFiltered:   true,
	CanBeAggregated: true,
	Table:           GermlineSNVOccurrenceTable,
}

var GermlineSNVFilterIsPassField = Field{
	Name:          "filter = 'PASS'",
	Alias:         "filter_is_pass",
	CanBeSelected: true,
	CanBeFiltered: true,
	Table:         GermlineSNVOccurrenceTable,
}

var GermlineSNVSeqIdField = Field{
	Name:          "seq_id",
	CanBeSelected: true,
	CanBeFiltered: true,
	Table:         GermlineSNVOccurrenceTable,
}

var GermlineSNVTaskIdField = Field{
	Name:          "task_id",
	CanBeSelected: true,
	CanBeFiltered: true,
	Table:         GermlineSNVOccurrenceTable,
}

var GermlineSNVLocusIdField = Field{
	Name:          "locus_id",
	CanBeSelected: true,
	CanBeFiltered: true,
	CanBeSorted:   true,
	Table:         GermlineSNVOccurrenceTable,
}

var GermlineSNVZygosityField = Field{
	Name:            "zygosity",
	CanBeSelected:   true,
	CanBeFiltered:   true,
	CanBeSorted:     true,
	CanBeAggregated: true,
	Table:           GermlineSNVOccurrenceTable,
}

var GermlineSNVTransmissionModeField = Field{
	Name:            "transmission_mode",
	CanBeFiltered:   true,
	CanBeAggregated: true,
	Table:           GermlineSNVOccurrenceTable,
}

var GermlineSNVParentalOriginField = Field{
	Name:            "parental_origin",
	CanBeFiltered:   true,
	CanBeAggregated: true,
	Table:           GermlineSNVOccurrenceTable,
}

var GermlineSNVMotherZygosityField = Field{
	Name:            "mother_zygosity",
	CanBeFiltered:   true,
	CanBeAggregated: true,
	Table:           GermlineSNVOccurrenceTable,
}

var GermlineSNVFatherZygosityField = Field{
	Name:            "father_zygosity",
	CanBeFiltered:   true,
	CanBeAggregated: true,
	Table:           GermlineSNVOccurrenceTable,
}

var GermlineSNVGenotypeQualityField = Field{
	Name:          "gq",
	Alias:         "genotype_quality",
	CanBeSelected: true,
	CanBeFiltered: true,
	CanBeSorted:   true,
	Type:          IntegerType,
	Table:         GermlineSNVOccurrenceTable,
}

var GermlineSNVAdRatioField = Field{
	Name:          "ad_ratio",
	CanBeSelected: true,
	CanBeFiltered: true,
	CanBeSorted:   true,
	Type:          DecimalType,
	Table:         GermlineSNVOccurrenceTable,
}

var GermlineSNVAdAltField = Field{
	Name:          "ad_alt",
	CanBeSelected: true,
	CanBeFiltered: true,
	CanBeSorted:   true,
	Type:          IntegerType,
	Table:         GermlineSNVOccurrenceTable,
}

var GermlineSNVAdTotalField = Field{
	Name:          "ad_total",
	CanBeSelected: true,
	CanBeFiltered: true,
	CanBeSorted:   true,
	Type:          IntegerType,
	Table:         GermlineSNVOccurrenceTable,
}

var GermlineSNVInfoQdField = Field{
	Name:          "info_qd",
	CanBeSelected: true,
	CanBeFiltered: true,
	CanBeSorted:   true,
	Type:          DecimalType,
	Table:         GermlineSNVOccurrenceTable,
}

var GermlineSNVExomiserMoiField = Field{
	Name:            "exomiser_moi",
	CanBeSelected:   true,
	CanBeFiltered:   true,
	CanBeSorted:     true,
	CanBeAggregated: true,
	Table:           GermlineSNVOccurrenceTable,
}

var GermlineSNVExomiserAcmgClassificationField = Field{
	Name:            "exomiser_acmg_classification",
	CanBeSelected:   true,
	CanBeFiltered:   true,
	CanBeSorted:     true,
	CanBeAggregated: true,
	Table:           GermlineSNVOccurrenceTable,
}

var GermlineSNVExomiserAcmgEvidenceField = Field{
	Name:            "exomiser_acmg_evidence",
	CanBeSelected:   true,
	CanBeFiltered:   true,
	CanBeSorted:     true,
	CanBeAggregated: true,
	IsArray:         true,
	Table:           GermlineSNVOccurrenceTable,
}

var GermlineSNVExomiserVariantScoreField = Field{
	Name:          "exomiser_variant_score",
	CanBeSelected: true,
	CanBeFiltered: true,
	CanBeSorted:   true,
	Type:          DecimalType,
	Table:         GermlineSNVOccurrenceTable,
}

var GermlineSNVExomiserGeneCombinedScoreField = Field{
	Name:          "exomiser_gene_combined_score",
	CanBeSelected: true,
	CanBeFiltered: true,
	CanBeSorted:   true,
	Type:          DecimalType,
	Table:         GermlineSNVOccurrenceTable,
}

// GermlineSNVComphetTable holds the compound heterozygous pairs of a sample, once per direction and gene
var GermlineSNVComphetTable = Table{
	Name:      "germline__snv__comphet",
	Alias:     "ch",
	PerTenant: true,
}

var GermlineSNVHasComphetField = Field{
	Name:            "has_comphet",
	CanBeSelected:   true,
	CanBeFiltered:   true,
	CanBeAggregated: true,
	Table:           GermlineSNVOccurrenceTable,
}

var GermlineSNVComphetGenesField = Field{
	Name:          "comphet_genes",
	CanBeSelected: true,
	Table:         GermlineSNVOccurrenceTable,
}

// GermlineSNVComphetOfField keeps the compound heterozygous partners of a variant: its value is the locus_id of
// that variant. `comphet_of` is the list of the loci an occurrence is paired with, in the same sample.
var GermlineSNVComphetOfField = Field{
	Name:          "comphet_of",
	CanBeFiltered: true,
	IsArray:       true,
	Table:         GermlineSNVComphetTable,
}

var GermlineSNVOccurrencesFields = []Field{
	GermlineSNVSeqIdField,
	GermlineSNVTaskIdField,
	GermlineSNVLocusIdField,
	GermlineSNVFilterField,
	GermlineSNVGenotypeQualityField,
	GermlineSNVAdRatioField,
	GermlineSNVAdAltField,
	GermlineSNVAdTotalField,
	HgvsgField,
	ClinvarField,
	ConsequenceField,
	SymbolField,
	PickedImpactScoreField,
	ImpactScoreField,
	RsNumberField,
	PickedAaChangeField,
	PickedConsequencesField,
	PickedSymbolField,
	PickedIsManeSelectField,
	PickedIsManePlusField,
	PickedIsCanonicalField,
	PickedOmimInheritanceCodeField,
	PickedTranscriptIdField,
	GermlineSNVTransmissionModeField,
	GermlineSNVParentalOriginField,
	GermlineSNVMotherZygosityField,
	GermlineSNVFatherZygosityField,
	GermlineSNVInfoQdField,

	// Frequencies
	GermlinePcWgsField,
	GermlinePnWgsField,
	GermlinePfWgsField,
	GermlineHomWgsField,
	GermlineAfWgsField,
	GermlinePcWgsAffectedField,
	GermlinePnWgsAffectedField,
	GermlinePfWgsAffectedField,
	GermlineHomWgsAffectedField,
	GermlineAfWgsAffectedField,
	GermlinePcWgsNotAffectedField,
	GermlinePnWgsNotAffectedField,
	GermlinePfWgsNotAffectedField,
	GermlineHomWgsNotAffectedField,
	GermlineAfWgsNotAffectedField,
	GermlinePcWxsField,
	GermlinePnWxsField,
	GermlinePfWxsField,
	GermlineHomWxsField,
	GermlineAfWxsField,
	GermlinePcWxsAffectedField,
	GermlinePnWxsAffectedField,
	GermlinePfWxsAffectedField,
	GermlineHomWxsAffectedField,
	GermlineAfWxsAffectedField,
	GermlinePcWxsNotAffectedField,
	GermlinePnWxsNotAffectedField,
	GermlinePfWxsNotAffectedField,
	GermlineHomWxsNotAffectedField,
	GermlineAfWxsNotAffectedField,
	SomaticPcTnWgsField,
	SomaticPnTnWgsField,
	SomaticPfTnWgsField,
	SomaticHomTnWgsField,
	SomaticAfTnWgsField,
	SomaticPcTnWxsField,
	SomaticPnTnWxsField,
	SomaticPfTnWxsField,
	SomaticHomTnWxsField,
	SomaticAfTnWxsField,
	SomaticPcToWgsField,
	SomaticPnToWgsField,
	SomaticPfToWgsField,
	SomaticHomToWgsField,
	SomaticAfToWgsField,
	SomaticPcToWxsField,
	SomaticPnToWxsField,
	SomaticPfToWxsField,
	SomaticHomToWxsField,
	SomaticAfToWxsField,
	GnomadAfField,
	GnomadV3AfAliasField,
	TopmedAfField,
	ThousandGenomesAfField,

	// Variants
	VariantClassField,
	ChromosomeField,
	StartField,
	EndField,
	GermlineSNVZygosityField,

	// Genes
	PickedVepImpactField,
	VepImpactFilterField,
	GnomadPliField,
	GnomadLoeufField,
	BiotypeField,
	OmimGenePanelField,
	HpoGenePanelField,
	DddGenePanelField,
	CosmicGenePanelField,
	OmimInheritanceField,
	OrphanetGenePanelField,
	TenantGenePanelField,

	// Predictions
	CaddScoreField,
	CaddPhredField,
	DannScoreField,
	FathmmPredField,
	LrtPredField,
	Polyphen2HvarPredField,
	RevelScoreField,
	SpliceaiDsField,
	SiftPredField,

	// Exomiser
	GermlineSNVExomiserMoiField,
	GermlineSNVExomiserAcmgClassificationField,
	GermlineSNVExomiserAcmgEvidenceField,
	GermlineSNVHasComphetField,
	GermlineSNVComphetGenesField,
	GermlineSNVComphetOfField,
	GermlineSNVExomiserGeneCombinedScoreField,
	GermlineSNVExomiserVariantScoreField,

	// Oncology
	CmcSampleMutatedField,
	CmcSampleRatioField,
	CmcTierField,
	CmcMutationUrlField,
}

var GermlineSNVOccurrencesDefaultFields = []Field{
	GermlineSNVSeqIdField,
	GermlineSNVTaskIdField,
	GermlineSNVLocusIdField,
	HgvsgField,
	VariantClassField,
	GnomadAfField,
	GnomadV3AfAliasField,
	GermlinePfWgsField,
	GermlineSNVGenotypeQualityField,
	GermlineSNVZygosityField,
	GermlineSNVAdRatioField,
	PickedConsequencesField,
	PickedAaChangeField,
	ClinvarField,
	PickedIsManeSelectField,
	PickedIsManePlusField,
	PickedVepImpactField,
	PickedImpactScoreField,
	PickedSymbolField,
	PickedTranscriptIdField,
	ChromosomeField,
	StartField,
	EndField,
	GermlineSNVExomiserMoiField,
	GermlineSNVExomiserAcmgClassificationField,
	GermlineSNVExomiserAcmgEvidenceField,
	GermlineSNVExomiserGeneCombinedScoreField,
	GermlineSNVExomiserVariantScoreField,
}

var GermlineSNVOccurrencesDefaultSort = []SortField{{Field: GermlineSNVExomiserGeneCombinedScoreField, Order: "desc"}, {Field: PickedImpactScoreField, Order: "desc"}}

var GermlineSNVOccurrencesQueryConfig = QueryConfig{
	AllFields:     GermlineSNVOccurrencesFields,
	DefaultFields: GermlineSNVOccurrencesDefaultFields,
	DefaultSort:   GermlineSNVOccurrencesDefaultSort,
	IdField:       GermlineSNVLocusIdField,
}
