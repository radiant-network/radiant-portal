package server

import (
	"bytes"
	"context"
	"net/http"
	"net/http/httptest"
	"strconv"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/stretchr/testify/assert"
)

func (m *MockRepository) GetVariantHeader(context.Context, int) (*types.VariantHeader, error) {
	return &types.VariantHeader{
		Hgvsg:           "hgvsg1",
		AssemblyVersion: "GRCh38",
		Source:          []string{"WGS"},
	}, nil
}

func (m *MockRepository) GetVariantOverview(context.Context, int) (*types.VariantOverview, error) {
	return &types.VariantOverview{
		Locus:         "locus1",
		GermlinePfWgs: 0.99,
		GermlinePcWgs: 3,
		SiftPred:      "T",
		SiftScore:     0.1,
		FathmmPred:    "T",
		FathmmScore:   0.1,
		RevelScore:    0.1,
		CaddScore:     0.1,
		CaddPhred:     0.1,
		SpliceaiDs:    0.1,
		SpliceaiType:  []string{"AG"},
		GnomadPli:     0.1,
		GnomadLoeuf:   0.1,
		GnomadAf:      0.01,
		GnomadV3Af:    0.01,
		Consequences:  []string{"splice acceptor"},
		InterpretationClassificationCounts: map[string]int{
			"benign":     2,
			"pathogenic": 1,
		},
	}, nil
}

func (r *MockRepository) GetVariantConsequences(context.Context, int) (*[]types.VariantConsequence, error) {
	var transcriptsBRAF = []types.Transcript{{TranscriptId: "T001"}, {TranscriptId: "T002"}}
	var transcriptsBRAC = []types.Transcript{{TranscriptId: "T003"}}
	return &[]types.VariantConsequence{
		{Symbol: "BRAF", IsPicked: true, Transcripts: transcriptsBRAF},
		{Symbol: "BRAC", IsPicked: false, Transcripts: transcriptsBRAC},
	}, nil
}

func (m *MockRepository) GetVariantInterpretedCases(context.Context, int, types.ListQuery) (*[]types.VariantInterpretedCase, *int64, error) {
	var count = int64(3)
	return &[]types.VariantInterpretedCase{
		{CaseId: 1, SeqId: 1, TranscriptId: "T002", PatientId: 1,
			InterpretationUpdatedOn: time.Date(2025, 6, 30, 15, 51, 29, 0, time.UTC),
			ConditionId:             "MONDO:0000002", ConditionName: "blood vessel neoplasm", Classification: "benign",
			ClassificationCode: "LA6675-8", Zygosity: "HET",
			DiagnosisLabCode: "CQGC", DiagnosisLabName: "Quebec Clinical Genomic Center",
			AnalysisCatalogCode: "WGA", AnalysisCatalogName: "Whole Genome Analysis", StatusCode: "in_progress",
			Phenotypes: types.JsonArray[types.Term]{{ID: "HP:0100622", Name: "Maternal seizure"}}},
		{CaseId: 1, SeqId: 2, TranscriptId: "T001", PatientId: 2,
			InterpretationUpdatedOn: time.Date(2025, 6, 27, 19, 51, 0, 0, time.UTC),
			ConditionId:             "MONDO:0000001", ConditionName: "blood group incompatibility", Classification: "likelyPathogenic",
			ClassificationCode: "LA26332-9", Zygosity: "HET",
			DiagnosisLabCode: "CQGC", DiagnosisLabName: "Quebec Clinical Genomic Center",
			AnalysisCatalogCode: "WGA", AnalysisCatalogName: "Whole Genome Analysis", StatusCode: "in_progress", Phenotypes: make(types.JsonArray[types.Term], 0)},
		{CaseId: 1, SeqId: 1, TranscriptId: "T001", PatientId: 1,
			InterpretationUpdatedOn: time.Date(2025, 5, 23, 14, 57, 36, 0, time.UTC),
			ConditionId:             "MONDO:0000001", ConditionName: "blood group incompatibility", Classification: "pathogenic",
			ClassificationCode: "LA6668-3", Zygosity: "HET",
			DiagnosisLabCode: "CQGC", DiagnosisLabName: "Quebec Clinical Genomic Center",
			AnalysisCatalogCode: "WGA", AnalysisCatalogName: "Whole Genome Analysis", StatusCode: "in_progress", Phenotypes: make(types.JsonArray[types.Term], 0)},
	}, &count, nil
}

func (m *MockRepository) GetVariantUninterpretedCases(context.Context, int, types.ListQuery) (*[]types.VariantUninterpretedCase, *int64, error) {
	var count = int64(2)
	var filterIsPass = true
	var filterIsNotPass = false
	return &[]types.VariantUninterpretedCase{
		{CaseId: 3,
			RelationshipToProbandCode: "proband",
			SeqId:                     1,
			SubmitterSampleId:         "S13232",
			AffectedStatusCode:        "affected",
			Phenotypes:                make(types.JsonArray[types.Term], 0),
			FilterIsPass:              &filterIsNotPass,
			Zygosity:                  "HET",
			TransmissionMode:          "autosomal_recessive",
			UpdatedOn:                 time.Date(2021, 9, 12, 12, 8, 0, 0, time.UTC),
			DiagnosisLabCode:          "CQGC", DiagnosisLabName: "Quebec Clinical Genomic Center",
			PatientId: 1,
		},
		{CaseId: 4,
			RelationshipToProbandCode: "proband",
			SeqId:                     10,
			SubmitterSampleId:         "S13233",
			AffectedStatusCode:        "affected",
			Phenotypes:                make(types.JsonArray[types.Term], 0),
			FilterIsPass:              &filterIsPass,
			Zygosity:                  "HOM",
			TransmissionMode:          "autosomal_dominant",
			DiagnosisLabCode:          "CQGC", DiagnosisLabName: "Quebec Clinical Genomic Center",
			UpdatedOn:          time.Date(2021, 9, 12, 12, 8, 0, 0, time.UTC),
			PrimaryConditionId: "MONDO:0700092", PrimaryConditionName: "neurodevelopmental disorder",
			AnalysisCatalogCode: "WGA", AnalysisCatalogName: "Whole Genome Analysis",
			InfoQd:          float32(0.4),
			GenotypeQuality: 100,
			AdAlt:           5,
			AdTotal:         10,
			AdRatio:         float32(0.5),
			PatientId:       10,
			SexCode:         "female",
		},
	}, &count, nil
}

func (m *MockRepository) GetVariantCasesCount(context.Context, int) (*types.VariantCasesCount, error) {
	return &types.VariantCasesCount{
		CountInterpreted:   int64(1),
		CountUninterpreted: int64(3),
	}, nil
}

func (m *MockRepository) GetVariantCasesFilters(context.Context) (*types.VariantCasesFilters, error) {
	return &types.VariantCasesFilters{
		Classification: []types.FiltersValue{
			{Key: "LA6668-3", Label: "pathogenic"},
			{Key: "LA26332-9", Label: "likelyPathogenic"},
			{Key: "LA26333-7", Label: "vus"},
			{Key: "LA26334-5", Label: "likelyBenign"},
			{Key: "LA6675-8", Label: "benign"},
		},
		AnalysisCatalog: []types.FiltersValue{
			{Key: "WGA", Label: "Whole Genome Analysis"},
			{Key: "IDGD", Label: "Intellectual Deficiency and Global Developmental Delay"},
		},
		DiagnosisLab: []types.FiltersValue{
			{Key: "CHOP", Label: "Children Hospital of Philadelphia"},
			{Key: "CHUSJ", Label: "Centre hospitalier universitaire Sainte-Justine"},
		},
		Sex: []types.FiltersValue{
			{Key: "female", Label: "Female"},
			{Key: "male", Label: "Male"},
			{Key: "unknown", Label: "Unknown"},
		},
		Zygosity: []types.FiltersValue{
			{Key: "HOM"},
			{Key: "HET"},
			{Key: "HEM"},
			{Key: "UNK"},
		},
		TransmissionMode: []types.FiltersValue{
			{Key: "autosomal_dominant_de_novo"},
			{Key: "autosomal_dominant"},
			{Key: "autosomal_recessive"},
			{Key: "x_linked_dominant_de_novo"},
			{Key: "x_linked_recessive_de_novo"},
			{Key: "x_linked_dominant"},
			{Key: "x_linked_recessive"},
			{Key: "uniparental_disomy"},
			{Key: "non_carrier_proband"},
			{Key: "unknown_parents_genotype"},
			{Key: "unknown_father_genotype"},
			{Key: "unknown_mother_genotype"},
			{Key: "unknown_proband_genotype"},
		},
	}, nil
}

func (m *MockRepository) GetVariantGenePanelConditions(ctx context.Context, panelType string, locusId int, conditionFilter string) (*types.GenePanelConditions, error) {
	conditions := make(map[string][]types.GenePanelCondition)
	conditions["BRAF"] = []types.GenePanelCondition{{Symbol: "BRAF", PanelName: "Name 1", PanelID: "1"}, {Symbol: "BRAF", PanelName: "Name 2", PanelID: "2"}}
	conditions["BRCA2"] = []types.GenePanelCondition{{Symbol: "BRCA2", PanelName: "Name 3", PanelID: "3", InheritanceCode: []string{"AD", "AR"}}}

	return &types.GenePanelConditions{
		CountOmim:     int64(3),
		CountHpo:      int64(2),
		CountOrphanet: int64(3),
		Conditions:    conditions,
	}, nil
}

func (m *MockRepository) GetVariantClinvarConditions(ctx context.Context, locusId int) ([]types.ClinvarRCV, error) {
	dateLastEvaluated := types.DateISO8601(time.Date(2023, 1, 1, 0, 0, 0, 0, time.UTC))
	return []types.ClinvarRCV{
		{
			LocusId:              strconv.Itoa(locusId),
			ClinvarId:            "123456",
			Accession:            "RCV000123456",
			ClinicalSignificance: types.JsonArray[string]{"Pathogenic"},
			DateLastEvaluated:    &dateLastEvaluated,
			SubmissionCount:      1,
			ReviewStatus:         "criteria_provided",
			ReviewStatusStars:    3,
			Version:              1,
			Traits:               types.JsonArray[string]{"Trait1", "Trait2"},
			Origins:              types.JsonArray[string]{"somatic"},
		},
	}, nil
}

func (m *MockRepository) GetVariantExternalFrequencies(ctx context.Context, locusId int) (*types.VariantExternalFrequencies, error) {
	af := 0.01
	ac := 1
	an := 100
	hom := 0
	return &types.VariantExternalFrequencies{
		Locus: "1-123-A-C",
		ExternalFrequencies: types.JsonArray[types.ExternalFrequencies]{
			{
				Cohort: "topmed_bravo",
				Af:     &af,
				Ac:     &ac,
				An:     &an,
				Hom:    &hom,
			},
			{
				Cohort: "gnomad_joint",
				Af:     &af,
				Ac:     &ac,
				An:     &an,
				Hom:    &hom,
			},
			{
				Cohort: "1000_genomes",
				Af:     &af,
				Ac:     &ac,
				An:     &an,
			},
		},
	}, nil
}

func (m *MockRepository) GetGermlineVariantGlobalInternalFrequencies(ctx context.Context, locusId int, seqType types.SequencingType) (*types.InternalFrequencies, error) {
	af := 0.01
	ac := 1
	an := mockPnBySequencingType(seqType)
	hom := 0

	return &types.InternalFrequencies{
		PcAll:          &ac,
		PnAll:          &an,
		PfAll:          &af,
		HomAll:         &hom,
		PcAffected:     &ac,
		PnAffected:     &an,
		PfAffected:     &af,
		HomAffected:    &hom,
		PcNonAffected:  &ac,
		PnNonAffected:  &an,
		PfNonAffected:  &af,
		HomNonAffected: &hom,
	}, nil
}

func mockPnBySequencingType(seqType types.SequencingType) int {
	if seqType == types.SequencingTypeWXS {
		return 200
	}
	return 100
}

func (m *MockRepository) GetGermlineVariantInternalFrequenciesSplitBy(ctx context.Context, locusId int, splitType types.SplitType, seqType types.SequencingType) (*[]types.InternalFrequenciesSplitBy, error) {
	af := 0.01
	ac := 1
	an := mockPnBySequencingType(seqType)
	hom := 0
	return &[]types.InternalFrequenciesSplitBy{
		{
			SplitValueCode: "N1",
			SplitValueName: "NeuroDev Phase I",
			Frequencies: types.InternalFrequencies{
				PcAll:          &ac,
				PnAll:          &an,
				PfAll:          &af,
				HomAll:         &hom,
				PcAffected:     &ac,
				PnAffected:     &an,
				PfAffected:     &af,
				HomAffected:    &hom,
				PcNonAffected:  &ac,
				PnNonAffected:  &an,
				PfNonAffected:  &af,
				HomNonAffected: &hom,
			},
		},
		{
			SplitValueCode: "N2",
			SplitValueName: "NeuroDev Phase II",
			Frequencies: types.InternalFrequencies{
				PcAll:          &ac,
				PnAll:          &an,
				PfAll:          &af,
				HomAll:         &hom,
				PcAffected:     &ac,
				PnAffected:     &an,
				PfAffected:     &af,
				HomAffected:    &hom,
				PcNonAffected:  &ac,
				PnNonAffected:  &an,
				PfNonAffected:  &af,
				HomNonAffected: &hom,
			},
		},
	}, nil
}

type MockExomiserRepository struct{}
type MockEmptyExomiserRepository struct{}

func (m *MockExomiserRepository) GetExomiser(locusId int) ([]types.Exomiser, error) {
	return []types.Exomiser{
		{
			Part:               1,
			SeqId:              1,
			LocusId:            strconv.Itoa(locusId),
			Id:                 "1",
			LocusHash:          "hash1",
			Moi:                "AD",
			VariantScore:       0.9,
			GeneCombinedScore:  0.8,
			VariantRank:        1,
			Rank:               1,
			Symbol:             "BRAF",
			AcmgClassification: "Pathogenic",
			AcmgEvidence:       types.JsonArray[string]{"PVS1", "PS1"},
		},
	}, nil
}

func (m *MockExomiserRepository) GetExomiserACMGClassificationCounts(ctx context.Context, locusId int) (map[string]int, error) {
	return map[string]int{
		"Benign":     2,
		"Pathogenic": 1,
	}, nil
}

func (m *MockEmptyExomiserRepository) GetExomiser(locusId int) ([]types.Exomiser, error) {
	return nil, nil
}

func (m *MockEmptyExomiserRepository) GetExomiserACMGClassificationCounts(ctx context.Context, locusId int) (map[string]int, error) {
	return nil, nil
}

func Test_GetVariantHeaderHandler(t *testing.T) {
	repo := &MockRepository{}
	router := gin.Default()
	router.GET("/:tenant/variants/:locus_id/header", GetGermlineVariantHeader(repo))

	req, _ := http.NewRequest("GET", "/radiant/variants/1000/header", bytes.NewBuffer([]byte("{}")))
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, `{"hgvsg":"hgvsg1", "assembly_version": "GRCh38", "source": ["WGS"]}`, w.Body.String())
}

func Test_GetVariantOverviewHandler(t *testing.T) {
	repo := &MockRepository{}
	exomiserRepository := &MockEmptyExomiserRepository{}
	interpretationRepository := &MockRepository{}
	router := gin.Default()
	router.GET("/:tenant/variants/:locus_id/overview", GetGermlineVariantOverview(repo, exomiserRepository, interpretationRepository))

	req, _ := http.NewRequest("GET", "/radiant/variants/1000/overview", bytes.NewBuffer([]byte("{}")))
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, `{
		"cadd_phred":0.1,
		"cadd_score":0.1,
		"fathmm_pred":"T",
		"fathmm_score":0.1,
		"gnomad_loeuf":0.1,
		"gnomad_pli":0.1,
		"gnomad_af":0.01, "gnomad_v3_af":0.01,
		"interpretation_classification_counts":{"benign":2, "pathogenic":1},
		"is_canonical":false,
		"is_mane_plus":false, 
		"is_mane_select":false, 
		"locus":"locus1",
		"germline_pc_wgs":3, 
		"germline_pf_wgs":0.99,
		"picked_consequences":["splice acceptor"],
		"revel_score":0.1,
		"sift_pred":"T",
		"sift_score":0.1,
		"spliceai_ds":0.1,
		"spliceai_type":["AG"]
	}`, w.Body.String())
}

func Test_GetVariantOverviewHandler_With_ExomiserACMGClassificationCounts(t *testing.T) {
	repo := &MockRepository{}
	exomiserRepository := &MockExomiserRepository{}
	interpretationRepository := &MockRepository{}
	router := gin.Default()
	router.GET("/:tenant/variants/:locus_id/overview", GetGermlineVariantOverview(repo, exomiserRepository, interpretationRepository))

	req, _ := http.NewRequest("GET", "/radiant/variants/1000/overview", bytes.NewBuffer([]byte("{}")))
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, `{
		"cadd_phred":0.1,
		"cadd_score":0.1,
		"fathmm_pred":"T",
		"fathmm_score":0.1,
		"gnomad_loeuf":0.1,
		"gnomad_pli":0.1,
		"gnomad_af":0.01, "gnomad_v3_af":0.01,
		"interpretation_classification_counts":{"benign":2, "pathogenic":1},
		"is_canonical":false,
		"is_mane_plus":false,
		"is_mane_select":false,
		"locus":"locus1",
		"germline_pc_wgs":3, 
		"germline_pf_wgs":0.99,
		"picked_consequences":["splice acceptor"],
		"revel_score":0.1,
		"sift_pred":"T",
		"sift_score":0.1,
		"spliceai_ds":0.1,
		"spliceai_type":["AG"],
		"exomiser_acmg_classification_counts": {"Benign": 2, "Pathogenic": 1}
	}`, w.Body.String())
}

func Test_GetVariantConsequencesHandler(t *testing.T) {
	repo := &MockRepository{}
	router := gin.Default()
	router.GET("/:tenant/variants/:locus_id/consequences", GetGermlineVariantConsequences(repo))

	req, _ := http.NewRequest("GET", "/radiant/variants/1000/consequences", bytes.NewBuffer([]byte("{}")))
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, `[
		{
			"symbol":"BRAF",
			"is_picked": true,
			"transcripts":[
				{"is_canonical":false, "is_mane_plus":false, "is_mane_select":false, "transcript_id": "T001"},
				{"is_canonical":false, "is_mane_plus":false, "is_mane_select":false, "transcript_id": "T002"}
			]
		}, 
		{
			"symbol":"BRAC",
			"is_picked": false, 
			"transcripts":[
				{"is_canonical":false, "is_mane_plus":false, "is_mane_select":false, "transcript_id": "T003"}
			]
		}
	]`, w.Body.String())
}

func Test_GetGermlineVariantInterpretedCasesHandler(t *testing.T) {
	repo := &MockRepository{}
	router := gin.Default()
	router.POST("/:tenant/variants/germline/:locus_id/cases/interpreted", GetGermlineVariantInterpretedCases(repo))
	body := `{}`
	req, _ := http.NewRequest("POST", "/radiant/variants/germline/1000/cases/interpreted", bytes.NewBuffer([]byte(body)))
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, `{
		"list":[
			{
				"analysis_catalog_code":"WGA", 
				"analysis_catalog_name":"Whole Genome Analysis", 
				"case_id":1, 
				"classification":"benign", 
				"condition_id":"MONDO:0000002", 
				"condition_name":"blood vessel neoplasm", 
				"interpretation_updated_on":"2025-06-30T15:51:29Z", 
				"observed_phenotypes": [{"id": "HP:0100622", "name": "Maternal seizure"}],
				"patient_id":1,
				"diagnosis_lab_code":"CQGC", 
				"diagnosis_lab_name":"Quebec Clinical Genomic Center", 
				"seq_id":1, 
				"status_code":"in_progress", 
				"transcript_id":"T002", 
				"zygosity":"HET"
			}, {
				"analysis_catalog_code":"WGA", 
				"analysis_catalog_name":"Whole Genome Analysis", 
				"case_id":1, 
				"classification":"likelyPathogenic", 
				"condition_id":"MONDO:0000001", 
				"condition_name":"blood group incompatibility", 
				"interpretation_updated_on":"2025-06-27T19:51:00Z",
				"observed_phenotypes": [],
				"patient_id":2,
				"diagnosis_lab_code":"CQGC", 
				"diagnosis_lab_name":"Quebec Clinical Genomic Center", 
				"seq_id":2, 
				"status_code":"in_progress", 
				"transcript_id":"T001", 
				"zygosity":"HET"
			}, {
				"analysis_catalog_code":"WGA", 
				"analysis_catalog_name":"Whole Genome Analysis", 
				"case_id":1, 
				"classification":"pathogenic", 
				"condition_id":"MONDO:0000001", 
				"condition_name":"blood group incompatibility", 
				"interpretation_updated_on":"2025-05-23T14:57:36Z",
				"observed_phenotypes": [],
				"patient_id":1,
				"diagnosis_lab_code":"CQGC", 
				"diagnosis_lab_name":"Quebec Clinical Genomic Center", 
				"seq_id":1, 
				"status_code":"in_progress", 
				"transcript_id":"T001", 
				"zygosity":"HET"
			}
		],
		"count": 3
	}`, w.Body.String())
}

func Test_GetGermlineVariantUninterpretedCasesHandler(t *testing.T) {
	repo := &MockRepository{}
	router := gin.Default()
	router.POST("/:tenant/variants/germline/:locus_id/cases/uninterpreted", GetGermlineVariantUninterpretedCases(repo))
	body := `{}`
	req, _ := http.NewRequest("POST", "/radiant/variants/germline/1000/cases/uninterpreted", bytes.NewBuffer([]byte(body)))
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, `{
		"list": [
			{
				"affected_status":"affected", 
				"case_id":3, 
				"diagnosis_lab_code":"CQGC", 
				"diagnosis_lab_name":"Quebec Clinical Genomic Center", 
				"filter_is_pass":false, 
				"observed_phenotypes":[], 
				"patient_id":1, 
				"relationship_to_proband":"proband", 
				"seq_id":1, 
				"submitter_sample_id":"S13232", 
				"transmission_mode":"autosomal_recessive", 
				"updated_on":"2021-09-12T12:08:00Z", 
				"zygosity":"HET"
			}, 
			{
				"ad_alt":5, 
				"ad_ratio":0.5, 
				"ad_total":10, 
				"affected_status":"affected", 
				"analysis_catalog_code":"WGA", 
				"analysis_catalog_name":"Whole Genome Analysis", 
				"case_id":4, 
				"diagnosis_lab_code":"CQGC", 
				"diagnosis_lab_name":"Quebec Clinical Genomic Center", 
				"filter_is_pass":true, 
				"genotype_quality":100, 
				"info_qd":0.4, 
				"observed_phenotypes":[], 
				"patient_id":10, 
				"primary_condition_id":"MONDO:0700092", 
				"primary_condition_name":"neurodevelopmental disorder", 
				"relationship_to_proband":"proband", 
				"seq_id":10, 
				"sex_code":"female", 
				"submitter_sample_id":"S13233", 
				"transmission_mode":"autosomal_dominant", 
				"updated_on":"2021-09-12T12:08:00Z", 
				"zygosity":"HOM"
			}
		],
		"count": 2
	}`, w.Body.String())
}

func Test_GetGermlineVariantCasesCountHandler(t *testing.T) {
	repo := &MockRepository{}
	router := gin.Default()
	router.GET("/:tenant/variants/germline/:locus_id/cases/count", GetGermlineVariantCasesCount(repo))

	req, _ := http.NewRequest("GET", "/radiant/variants/germline/1000/cases/count", bytes.NewBuffer([]byte("{}")))
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, `{ "count_interpreted": 1, "count_uninterpreted": 3}`, w.Body.String())
}

func Test_GetGermlineVariantCasesFiltersHandler(t *testing.T) {
	repo := &MockRepository{}
	router := gin.Default()
	router.GET("/:tenant/variants/germline/cases/filters", GetGermlineVariantCasesFilters(repo))

	req, _ := http.NewRequest("GET", "/radiant/variants/germline/cases/filters", bytes.NewBuffer([]byte("{}")))
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, `{
		"analysis_catalog_code":[
			{"key":"WGA", "label":"Whole Genome Analysis"}, 
			{"key":"IDGD", "label":"Intellectual Deficiency and Global Developmental Delay"}
		],
		"classification": [
			{"key":"LA6668-3", "label":"pathogenic"}, 
			{"key":"LA26332-9", "label":"likelyPathogenic"}, 
			{"key":"LA26333-7", "label":"vus"}, 
			{"key":"LA26334-5", "label":"likelyBenign"}, 
			{"key":"LA6675-8", "label":"benign"} 
		],
		"diagnosis_lab_code":[
			{"key":"CHOP", "label":"Children Hospital of Philadelphia"},
			{"key":"CHUSJ", "label":"Centre hospitalier universitaire Sainte-Justine"}
		],
		"sex_code": [
			{"key":"female", "label":"Female"},
			{"key":"male", "label":"Male"},
			{"key":"unknown", "label":"Unknown"}
		],
		"zygosity": [
			{"key":"HOM"},
			{"key":"HET"},
			{"key":"HEM"},
			{"key":"UNK"}
		],
		"transmission_mode": [
			{"key":"autosomal_dominant_de_novo"},
			{"key":"autosomal_dominant"},
			{"key":"autosomal_recessive"},
			{"key":"x_linked_dominant_de_novo"},
			{"key":"x_linked_recessive_de_novo"},
			{"key":"x_linked_dominant"},
			{"key":"x_linked_recessive"},
			{"key":"uniparental_disomy"},
			{"key":"non_carrier_proband"},
			{"key":"unknown_parents_genotype"},
			{"key":"unknown_father_genotype"},
			{"key":"unknown_mother_genotype"},
			{"key":"unknown_proband_genotype"}
		]
	}`, w.Body.String())
}

func Test_GetGermlineVariantConditions(t *testing.T) {
	repo := &MockRepository{}
	router := gin.Default()
	router.GET("/:tenant/variants/germline/:locus_id/conditions/:panel_type", GetGermlineVariantConditions(repo))

	req, _ := http.NewRequest("GET", "/radiant/variants/germline/1000/conditions/omim", bytes.NewBuffer([]byte("{}")))
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, `{
		"count_hpo": 2,
		"count_omim":3,
		"count_orphanet": 3,
		"conditions": { 
			"BRAF": [{"panel_id":"1", "panel_name":"Name 1"}, {"panel_id":"2", "panel_name":"Name 2"}], 
			"BRCA2": [{"panel_id":"3", "panel_name":"Name 3", "inheritance_code": ["AD", "AR"]}]
		}
	}`, w.Body.String())
}

func Test_GetGermlineVariantConditionsClinvar(t *testing.T) {
	repo := &MockRepository{}
	router := gin.Default()
	router.GET("/:tenant/variants/germline/:locus_id/conditions/clinvar", GetGermlineVariantConditionsClinvar(repo))

	req, _ := http.NewRequest("GET", "/radiant/variants/germline/1000/conditions/clinvar", bytes.NewBuffer([]byte("{}")))
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	expected := `{"clinvar_id":"123456","conditions":[{"locus_id":"1000","clinvar_id":"123456","accession":"RCV000123456","clinical_significance":["Pathogenic"],"date_last_evaluated":"2023-01-01","submission_count":1,"review_status":"criteria_provided","review_status_stars":3,"version":1,"traits":["Trait1","Trait2"],"origins":["somatic"]}]}`

	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, expected, w.Body.String())
}

func Test_GetGermlineVariantExternalFrequenciesHandler(t *testing.T) {
	repo := &MockRepository{}
	router := gin.Default()
	router.GET("/:tenant/variants/germline/:locus_id/external_frequencies", GetGermlineVariantExternalFrequenciesHandler(repo))

	req, _ := http.NewRequest("GET", "/radiant/variants/germline/1000/external_frequencies", bytes.NewBuffer([]byte("{}")))
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	expected := `{
		"external_frequencies":[
			{"ac":1, "af":0.01, "an":100, "cohort":"topmed_bravo", "hom":0}, 
			{"ac":1, "af":0.01, "an":100, "cohort":"gnomad_joint", "hom":0}, 
			{"ac":1, "af":0.01, "an":100, "cohort":"1000_genomes"}
		], 
		"locus":"1-123-A-C"
	}`

	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, expected, w.Body.String())
}

func Test_GetGermlineVariantGlobalInternalFrequenciesHandler(t *testing.T) {
	repo := &MockRepository{}
	router := gin.Default()
	router.GET("/:tenant/variants/germline/:locus_id/internal_frequencies/global", GetGermlineVariantGlobalInternalFrequenciesHandler(repo))

	req, _ := http.NewRequest("GET", "/radiant/variants/germline/1000/internal_frequencies/global", bytes.NewBuffer([]byte("{}")))
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	expected := `{
		"pc_all": 1, "pn_all": 100, "pf_all": 0.01, "hom_all": 0, "pc_affected": 1, "pn_affected": 100, "pf_affected": 0.01, "hom_affected": 0, "pc_non_affected": 1, "pn_non_affected": 100, "pf_non_affected": 0.01, "hom_non_affected": 0
	}`

	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, expected, w.Body.String())
}

func Test_GetGermlineVariantInternalFrequenciesHandler(t *testing.T) {
	repo := &MockRepository{}
	router := gin.Default()
	router.GET("/:tenant/variants/germline/:locus_id/internal_frequencies", GetGermlineVariantInternalFrequenciesHandler(repo))

	req, _ := http.NewRequest("GET", "/radiant/variants/germline/1000/internal_frequencies?split=project", bytes.NewBuffer([]byte("{}")))
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	expected := `{
		"split_rows":[
			{"split_value_code":"N1", "split_value_name": "NeuroDev Phase I", "frequencies":{"pc_all": 1, "pn_all": 100, "pf_all": 0.01, "hom_all": 0, "pc_affected": 1, "pn_affected": 100, "pf_affected": 0.01, "hom_affected": 0, "pc_non_affected": 1, "pn_non_affected": 100, "pf_non_affected": 0.01, "hom_non_affected": 0}}, 
			{"split_value_code":"N2", "split_value_name": "NeuroDev Phase II", "frequencies":{"pc_all": 1, "pn_all": 100, "pf_all": 0.01, "hom_all": 0, "pc_affected": 1, "pn_affected": 100, "pf_affected": 0.01, "hom_affected": 0, "pc_non_affected": 1, "pn_non_affected": 100, "pf_non_affected": 0.01, "hom_non_affected": 0}}
		] 
	}`

	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, expected, w.Body.String())
}

func Test_GetGermlineVariantInternalFrequenciesHandler_BadSplit(t *testing.T) {
	repo := &MockRepository{}
	router := gin.Default()
	router.GET("/:tenant/variants/germline/:locus_id/internal_frequencies", GetGermlineVariantInternalFrequenciesHandler(repo))

	req, _ := http.NewRequest("GET", "/radiant/variants/germline/1000/internal_frequencies?split=incorrect", bytes.NewBuffer([]byte("{}")))
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	expected := `{
		"status": 400,
		"message": "incorrect split"
	}`

	assert.Equal(t, http.StatusBadRequest, w.Code)
	assert.JSONEq(t, expected, w.Body.String())
}

func getInternalFrequencies(path string) *httptest.ResponseRecorder {
	repo := &MockRepository{}
	router := gin.Default()
	router.GET("/:tenant/variants/germline/:locus_id/internal_frequencies", GetGermlineVariantInternalFrequenciesHandler(repo))
	router.GET("/:tenant/variants/germline/:locus_id/internal_frequencies/global", GetGermlineVariantGlobalInternalFrequenciesHandler(repo))

	req, _ := http.NewRequest("GET", path, bytes.NewBuffer([]byte("{}")))
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	return w
}

func Test_GetGermlineVariantGlobalInternalFrequenciesHandler_Wxs(t *testing.T) {
	w := getInternalFrequencies("/radiant/variants/germline/1000/internal_frequencies/global?sequencing_type=wxs")

	expected := `{
		"pc_all": 1, "pn_all": 200, "pf_all": 0.01, "hom_all": 0, "pc_affected": 1, "pn_affected": 200, "pf_affected": 0.01, "hom_affected": 0, "pc_non_affected": 1, "pn_non_affected": 200, "pf_non_affected": 0.01, "hom_non_affected": 0
	}`

	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, expected, w.Body.String())
}

func Test_GetGermlineVariantGlobalInternalFrequenciesHandler_Wgs(t *testing.T) {
	w := getInternalFrequencies("/radiant/variants/germline/1000/internal_frequencies/global?sequencing_type=wgs")

	expected := `{
		"pc_all": 1, "pn_all": 100, "pf_all": 0.01, "hom_all": 0, "pc_affected": 1, "pn_affected": 100, "pf_affected": 0.01, "hom_affected": 0, "pc_non_affected": 1, "pn_non_affected": 100, "pf_non_affected": 0.01, "hom_non_affected": 0
	}`

	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, expected, w.Body.String())
}

func Test_GetGermlineVariantGlobalInternalFrequenciesHandler_BadSequencingType(t *testing.T) {
	w := getInternalFrequencies("/radiant/variants/germline/1000/internal_frequencies/global?sequencing_type=wes")

	assert.Equal(t, http.StatusBadRequest, w.Code)
	assert.JSONEq(t, `{"status": 400, "message": "incorrect sequencing_type"}`, w.Body.String())
}

func Test_GetGermlineVariantGlobalInternalFrequenciesHandler_EmptySequencingType(t *testing.T) {
	w := getInternalFrequencies("/radiant/variants/germline/1000/internal_frequencies/global?sequencing_type=")

	assert.Equal(t, http.StatusBadRequest, w.Code)
	assert.JSONEq(t, `{"status": 400, "message": "incorrect sequencing_type"}`, w.Body.String())
}

func Test_GetGermlineVariantInternalFrequenciesHandler_Wxs(t *testing.T) {
	w := getInternalFrequencies("/radiant/variants/germline/1000/internal_frequencies?split=project&sequencing_type=wxs")

	expected := `{
		"split_rows":[
			{"split_value_code":"N1", "split_value_name": "NeuroDev Phase I", "frequencies":{"pc_all": 1, "pn_all": 200, "pf_all": 0.01, "hom_all": 0, "pc_affected": 1, "pn_affected": 200, "pf_affected": 0.01, "hom_affected": 0, "pc_non_affected": 1, "pn_non_affected": 200, "pf_non_affected": 0.01, "hom_non_affected": 0}},
			{"split_value_code":"N2", "split_value_name": "NeuroDev Phase II", "frequencies":{"pc_all": 1, "pn_all": 200, "pf_all": 0.01, "hom_all": 0, "pc_affected": 1, "pn_affected": 200, "pf_affected": 0.01, "hom_affected": 0, "pc_non_affected": 1, "pn_non_affected": 200, "pf_non_affected": 0.01, "hom_non_affected": 0}}
		]
	}`

	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, expected, w.Body.String())
}

func Test_GetGermlineVariantInternalFrequenciesHandler_BadSequencingType(t *testing.T) {
	w := getInternalFrequencies("/radiant/variants/germline/1000/internal_frequencies?split=project&sequencing_type=wes")

	assert.Equal(t, http.StatusBadRequest, w.Code)
	assert.JSONEq(t, `{"status": 400, "message": "incorrect sequencing_type"}`, w.Body.String())
}

func Test_GetGermlineVariantInternalFrequenciesHandler_EmptySequencingType(t *testing.T) {
	w := getInternalFrequencies("/radiant/variants/germline/1000/internal_frequencies?split=project&sequencing_type=")

	assert.Equal(t, http.StatusBadRequest, w.Code)
	assert.JSONEq(t, `{"status": 400, "message": "incorrect sequencing_type"}`, w.Body.String())
}

func Test_GetGermlineVariantInterpretedCasesHandler_RunName_BadRequest(t *testing.T) {
	repo := &MockRepository{}
	router := gin.Default()
	router.POST("/:tenant/variants/germline/:locus_id/cases/interpreted", GetGermlineVariantInterpretedCases(repo))
	body := `{"search_criteria":[{"field":"run_name","value":["1617"]}]}`
	req, _ := http.NewRequest("POST", "/radiant/variants/germline/1000/cases/interpreted", bytes.NewBuffer([]byte(body)))
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusBadRequest, w.Code)
	assert.JSONEq(t, `{"status":400, "message":"error during build list query from search criteria run_name can not be filtered"}`, w.Body.String())
}
