package starrocks

import (
	"testing"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/internal/utils"

	_ "github.com/go-sql-driver/mysql"
	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func Test_GetVariantHeader(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		variantHeader, err := repo.GetVariantHeader(t.Context(), 1000)
		assert.NoError(t, err)
		assert.Equal(t, "hgvsg1", variantHeader.Hgvsg)
		assert.Equal(t, "GRCh38", variantHeader.AssemblyVersion)
		assert.Equal(t, 1, len(variantHeader.Source))
	})
}

func Test_GetVariantOverview(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		variantOverview, err := repo.GetVariantOverview(t.Context(), 1000)
		assert.NoError(t, err)
		assert.Equal(t, "locus1", variantOverview.Locus)
		assert.Equal(t, float32(0.1), variantOverview.SiftScore)
		assert.Equal(t, "T", variantOverview.SiftPred)
		assert.Equal(t, 0.001, variantOverview.GnomadAf)
		assert.Equal(t, 2, len(variantOverview.OmimConditions))
		assert.False(t, variantOverview.IsManePlus)
	})
}

func Test_GetVariantConsequences(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		variantConsequences, err := repo.GetVariantConsequences(t.Context(), 1000)
		assert.NoError(t, err)
		assert.Equal(t, 2, len(*variantConsequences))
		assert.Equal(t, true, (*variantConsequences)[0].IsPicked)
		assert.Equal(t, false, (*variantConsequences)[1].IsPicked)
	})
}

func Test_GetVariantInterpretedCases_NoCriteria_NoPagination_DefaultSorted(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewListQueryFromCriteria(types.VariantInterpretedCasesQueryConfig, []string{}, []types.SearchCriterion{}, nil, nil)
		interpretedCases, count, err := repo.GetVariantInterpretedCases(t.Context(), 1000, query)
		assert.NoError(t, err)
		assert.Equal(t, int64(3), *count)
		assert.Equal(t, 3, len(*interpretedCases))
		assert.Equal(t, "LA6675-8", (*interpretedCases)[0].ClassificationCode)
		assert.Equal(t, "benign", (*interpretedCases)[0].Classification)
		assert.Equal(t, "LA26332-9", (*interpretedCases)[1].ClassificationCode)
		assert.Equal(t, "likelyPathogenic", (*interpretedCases)[1].Classification)
		assert.Equal(t, "LA6668-3", (*interpretedCases)[2].ClassificationCode)
		assert.Equal(t, "pathogenic", (*interpretedCases)[2].Classification)
	})
}

func Test_GetVariantInterpretedCases_NoCriteria_WithPagination_DefaultSort(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		pagination := types.Pagination{Limit: 2}
		query, err := types.NewListQueryFromCriteria(types.VariantInterpretedCasesQueryConfig, []string{}, []types.SearchCriterion{}, &pagination, nil)
		interpretedCases, count, err := repo.GetVariantInterpretedCases(t.Context(), 1000, query)
		assert.NoError(t, err)
		assert.Equal(t, int64(3), *count)
		assert.Equal(t, 2, len(*interpretedCases))
		assert.Equal(t, "LA6675-8", (*interpretedCases)[0].ClassificationCode)
		assert.Equal(t, "LA26332-9", (*interpretedCases)[1].ClassificationCode)
	})
}

func Test_GetVariantInterpretedCases_NoCriteria_WithPagination_CustomSort(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		pagination := types.Pagination{Limit: 2}
		sort := types.SortBody{Field: types.ConditionIdField.Alias, Order: "asc"}
		query, err := types.NewListQueryFromCriteria(types.VariantInterpretedCasesQueryConfig, []string{}, []types.SearchCriterion{}, &pagination, []types.SortBody{sort})
		interpretedCases, count, err := repo.GetVariantInterpretedCases(t.Context(), 1000, query)
		assert.NoError(t, err)
		assert.Equal(t, int64(3), *count)
		assert.Equal(t, 2, len(*interpretedCases))
		assert.Equal(t, "MONDO:0000001", (*interpretedCases)[0].ConditionId)
		assert.Equal(t, "MONDO:0000001", (*interpretedCases)[1].ConditionId)
	})
}

func Test_GetVariantInterpretedCases_WithCriteria_NoPagination_DefaultSort(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		criteria := []types.SearchCriterion{
			{FieldName: types.ConditionTermField.Alias, Value: []interface{}{"incompatibility"}, Operator: "contains"},
			{FieldName: types.GermlineInterpretationClassificationField.Name, Value: []interface{}{"LA26332-9"}},
		}
		query, err := types.NewListQueryFromCriteria(types.VariantInterpretedCasesQueryConfig, []string{}, criteria, nil, nil)
		interpretedCases, count, err := repo.GetVariantInterpretedCases(t.Context(), 1000, query)
		assert.NoError(t, err)
		assert.Equal(t, int64(1), *count)
		assert.Equal(t, 1, len(*interpretedCases))
		assert.Equal(t, "MONDO:0000001", (*interpretedCases)[0].ConditionId)
		assert.Equal(t, "LA26332-9", (*interpretedCases)[0].ClassificationCode)
	})
}

func Test_GetVariantInterpretedCases_NoResult(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		criteria := []types.SearchCriterion{
			{FieldName: types.ConditionTermField.Alias, Value: []interface{}{"not found"}, Operator: "contains"},
		}
		query, err := types.NewListQueryFromCriteria(types.VariantInterpretedCasesQueryConfig, []string{}, criteria, nil, nil)
		interpretedCases, count, err := repo.GetVariantInterpretedCases(t.Context(), 1000, query)
		assert.NoError(t, err)
		assert.Equal(t, int64(0), *count)
		assert.Equal(t, 0, len(*interpretedCases))
	})
}

func Test_GetVariantUninterpretedCases_DefaultFields(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewListQueryFromCriteria(types.VariantUninterpretedCasesQueryConfig, []string{}, []types.SearchCriterion{}, nil, nil)
		uninterpretedCases, count, err := repo.GetVariantUninterpretedCases(t.Context(), 1000, query)
		assert.NoError(t, err)
		assert.Equal(t, int64(5), *count)
		assert.Equal(t, 5, len(*uninterpretedCases))
		assert.Equal(t, 4, (*uninterpretedCases)[1].CaseId)

		case4 := (*uninterpretedCases)[1]

		assert.Equal(t, "proband", case4.RelationshipToProbandCode)
		assert.Equal(t, 10, case4.SeqId)
		assert.Equal(t, "S13233", case4.SubmitterSampleId)
		assert.Equal(t, "affected", case4.AffectedStatusCode)
		assert.Equal(t, 2, len(case4.Phenotypes))
		assert.Equal(t, true, *(case4.FilterIsPass))
		assert.Equal(t, "HOM", case4.Zygosity)
		assert.Equal(t, "autosomal_dominant", case4.TransmissionMode)
		assert.Equal(t, "CQGC", case4.DiagnosisLabCode)
		assert.Equal(t, "Quebec Clinical Genomic Center", case4.DiagnosisLabName)
		assert.Equal(t, "2021-09-12 13:08:00 +0000 UTC", case4.UpdatedOn.String())
		assert.Equal(t, 10, case4.PatientId)
	})
}

func Test_GetVariantUninterpretedCases_AdditionalFields(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewListQueryFromCriteria(types.VariantUninterpretedCasesQueryConfig, []string{
			"primary_condition_id", "primary_condition_name", "analysis_catalog_code", "analysis_catalog_name",
			"info_qd", "genotype_quality", "ad_alt", "ad_total", "ad_ratio", "sex_code",
		}, []types.SearchCriterion{}, nil, nil)
		uninterpretedCases, count, err := repo.GetVariantUninterpretedCases(t.Context(), 1000, query)
		assert.NoError(t, err)
		assert.Equal(t, int64(5), *count)
		assert.Equal(t, 5, len(*uninterpretedCases))
		assert.Equal(t, 4, (*uninterpretedCases)[1].CaseId)

		case4 := (*uninterpretedCases)[1]

		assert.Equal(t, "MONDO:0700092", case4.PrimaryConditionId)
		assert.Equal(t, "neurodevelopmental disorder", case4.PrimaryConditionName)
		assert.Equal(t, "WGA", case4.AnalysisCatalogCode)
		assert.Equal(t, "Whole Genome Analysis", case4.AnalysisCatalogName)
		assert.Equal(t, float32(0.4), case4.InfoQd)
		assert.Equal(t, 100, case4.GenotypeQuality)
		assert.Equal(t, 5, case4.AdAlt)
		assert.Equal(t, 10, case4.AdTotal)
		assert.Equal(t, float32(0.5), case4.AdRatio)
		assert.Equal(t, "female", case4.SexCode)
	})
}

func Test_GetVariantUninterpretedCases_NoCriteria_NoPagination_DefaultSorted(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewListQueryFromCriteria(types.VariantUninterpretedCasesQueryConfig, []string{}, []types.SearchCriterion{}, nil, nil)
		uninterpretedCases, count, err := repo.GetVariantUninterpretedCases(t.Context(), 1000, query)
		assert.NoError(t, err)
		assert.Equal(t, int64(5), *count)
		assert.Equal(t, 5, len(*uninterpretedCases))
		assert.Equal(t, 3, (*uninterpretedCases)[0].CaseId)
		assert.Equal(t, 4, (*uninterpretedCases)[1].CaseId)
		assert.Equal(t, 5, (*uninterpretedCases)[2].CaseId)
		assert.Equal(t, 7, (*uninterpretedCases)[3].CaseId)
		assert.Equal(t, 7, (*uninterpretedCases)[4].CaseId)
	})
}

func Test_GetVariantUninterpretedCases_Add_phenotypes(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewListQueryFromCriteria(types.VariantUninterpretedCasesQueryConfig, []string{}, []types.SearchCriterion{}, nil, nil)
		uninterpretedCases, _, err := repo.GetVariantUninterpretedCases(t.Context(), 1000, query)
		assert.NoError(t, err)
		assert.Equal(t, 5, len(*uninterpretedCases))

		assert.Equal(t, 0, len((*uninterpretedCases)[0].Phenotypes))

		assert.Equal(t, 2, len((*uninterpretedCases)[1].Phenotypes))
		assert.ElementsMatch(t,
			[]types.Term{
				{ID: "HP:0100622", Name: "Maternal seizure"},
				{ID: "HP:0001562", Name: "Oligohydramnios"},
			},
			(*uninterpretedCases)[1].Phenotypes,
		)

		assert.Equal(t, 0, len((*uninterpretedCases)[2].Phenotypes))
		assert.Equal(t, 12, len((*uninterpretedCases)[3].Phenotypes))

		assert.Equal(t, 12, len((*uninterpretedCases)[4].Phenotypes))
	})
}

func Test_GetVariantUninterpretedCases_NoCriteria_WithPagination_DefaultSort(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		pagination := types.Pagination{Limit: 2}
		query, err := types.NewListQueryFromCriteria(types.VariantUninterpretedCasesQueryConfig, []string{}, []types.SearchCriterion{}, &pagination, nil)
		uninterpretedCases, count, err := repo.GetVariantUninterpretedCases(t.Context(), 1000, query)
		assert.NoError(t, err)
		assert.Equal(t, int64(5), *count)
		assert.Equal(t, 2, len(*uninterpretedCases))
		assert.Equal(t, 3, (*uninterpretedCases)[0].CaseId)
		assert.Equal(t, 4, (*uninterpretedCases)[1].CaseId)
	})
}

func Test_GetVariantUninterpretedCases_NoCriteria_WithPagination_CustomSort(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		pagination := types.Pagination{Limit: 2}
		sort := types.SortBody{Field: types.FamilyRelationshipToProbandCodeField.Name, Order: "asc"}
		query, err := types.NewListQueryFromCriteria(types.VariantUninterpretedCasesQueryConfig, []string{}, []types.SearchCriterion{}, &pagination, []types.SortBody{sort})
		uninterpretedCases, count, err := repo.GetVariantUninterpretedCases(t.Context(), 1000, query)
		assert.NoError(t, err)
		assert.Equal(t, int64(5), *count)
		assert.Equal(t, 2, len(*uninterpretedCases))
		assert.Equal(t, 3, (*uninterpretedCases)[0].CaseId)
		assert.Equal(t, 4, (*uninterpretedCases)[1].CaseId)
	})
}

func Test_GetVariantUninterpretedCases_WithCriteria_NoPagination_DefaultSort(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		criteria := []types.SearchCriterion{
			{FieldName: types.PatientSexCodeField.Name, Value: []interface{}{"female"}},
			{FieldName: types.AggregatedPhenotypeTermField.Alias, Value: []interface{}{"seizure"}, Operator: "contains"},
		}
		query, err := types.NewListQueryFromCriteria(types.VariantUninterpretedCasesQueryConfig, []string{}, criteria, nil, nil)
		uninterpretedCases, count, err := repo.GetVariantUninterpretedCases(t.Context(), 1000, query)
		assert.NoError(t, err)
		assert.Equal(t, int64(3), *count)
		assert.Equal(t, 3, len(*uninterpretedCases))
		assert.Equal(t, 4, (*uninterpretedCases)[0].CaseId)
		assert.Equal(t, 7, (*uninterpretedCases)[1].CaseId)
	})
}

func Test_GetVariantUninterpretedCases_WithPhenotypeCriteria_NoPagination_DefaultSort(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		criteria := []types.SearchCriterion{
			{FieldName: types.AggregatedPhenotypeTermField.Alias, Value: []interface{}{"seizure"}, Operator: "contains"},
		}
		query, err := types.NewListQueryFromCriteria(types.VariantUninterpretedCasesQueryConfig, []string{}, criteria, nil, nil)
		uninterpretedCases, count, err := repo.GetVariantUninterpretedCases(t.Context(), 1000, query)
		assert.NoError(t, err)
		assert.Equal(t, int64(3), *count)
		assert.Equal(t, 3, len(*uninterpretedCases))
		assert.Equal(t, 4, (*uninterpretedCases)[0].CaseId)
		assert.Equal(t, 7, (*uninterpretedCases)[1].CaseId)
	})
}

func Test_GetVariantUninterpretedCases_WithDiagnosticLabCriteria_NoPagination_DefaultSort(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		criteria := []types.SearchCriterion{
			{FieldName: types.CaseDiagnosisLabCodeField.Alias, Value: []interface{}{"CQGC"}, Operator: "in"},
		}
		query, err := types.NewListQueryFromCriteria(types.VariantUninterpretedCasesQueryConfig, []string{}, criteria, nil, nil)
		uninterpretedCases, count, err := repo.GetVariantUninterpretedCases(t.Context(), 1000, query)
		assert.NoError(t, err)
		assert.Equal(t, int64(5), *count)
		assert.Equal(t, 5, len(*uninterpretedCases))
		assert.Equal(t, 3, (*uninterpretedCases)[0].CaseId)
		assert.Equal(t, 4, (*uninterpretedCases)[1].CaseId)
		assert.Equal(t, 5, (*uninterpretedCases)[2].CaseId)
		assert.Equal(t, 7, (*uninterpretedCases)[3].CaseId)
		assert.Equal(t, 7, (*uninterpretedCases)[4].CaseId)
	})
}

func Test_GetVariantUninterpretedCases_WithFilterCriteria_NoPagination_DefaultSort(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		criteria := []types.SearchCriterion{
			{FieldName: types.GermlineSNVFilterIsPassField.Alias, Value: []interface{}{true}, Operator: "in"},
		}
		query, err := types.NewListQueryFromCriteria(types.VariantUninterpretedCasesQueryConfig, []string{}, criteria, nil, nil)
		uninterpretedCases, count, err := repo.GetVariantUninterpretedCases(t.Context(), 1000, query)
		assert.NoError(t, err)
		assert.Equal(t, int64(4), *count)
		assert.Equal(t, 4, len(*uninterpretedCases))
		assert.Equal(t, 3, (*uninterpretedCases)[0].CaseId)
		assert.Equal(t, true, *((*uninterpretedCases)[0].FilterIsPass))
		assert.Equal(t, 4, (*uninterpretedCases)[1].CaseId)
		assert.Equal(t, true, *((*uninterpretedCases)[1].FilterIsPass))
		assert.Equal(t, 5, (*uninterpretedCases)[2].CaseId)
		assert.Equal(t, true, *((*uninterpretedCases)[2].FilterIsPass))
		assert.Equal(t, 7, (*uninterpretedCases)[3].CaseId)
		assert.Equal(t, 19, (*uninterpretedCases)[3].SeqId)
		assert.Equal(t, true, *((*uninterpretedCases)[3].FilterIsPass))
	})
}

func Test_GetVariantUninterpretedCases_WithZygosityCriteria_NoPagination_DefaultSort(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		criteria := []types.SearchCriterion{
			{FieldName: types.GermlineSNVZygosityField.Name, Value: []interface{}{"HOM"}, Operator: "in"},
		}
		query, err := types.NewListQueryFromCriteria(types.VariantUninterpretedCasesQueryConfig, []string{}, criteria, nil, nil)
		uninterpretedCases, count, err := repo.GetVariantUninterpretedCases(t.Context(), 1000, query)
		assert.NoError(t, err)
		assert.Equal(t, int64(2), *count)
		assert.Equal(t, 2, len(*uninterpretedCases))
		assert.Equal(t, 4, (*uninterpretedCases)[0].CaseId)
		assert.Equal(t, 5, (*uninterpretedCases)[1].CaseId)
	})
}

func Test_GetVariantUninterpretedCases_WithTransmissionModeCriteria_NoPagination_DefaultSort(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		criteria := []types.SearchCriterion{
			{FieldName: types.GermlineSNVTransmissionModeField.Name, Value: []interface{}{"autosomal_dominant"}, Operator: "in"},
		}
		query, err := types.NewListQueryFromCriteria(types.VariantUninterpretedCasesQueryConfig, []string{}, criteria, nil, nil)
		uninterpretedCases, count, err := repo.GetVariantUninterpretedCases(t.Context(), 1000, query)
		assert.NoError(t, err)
		assert.Equal(t, int64(1), *count)
		assert.Equal(t, 1, len(*uninterpretedCases))
		assert.Equal(t, 4, (*uninterpretedCases)[0].CaseId)
	})
}

func Test_GetVariantUninterpretedCases_WithCaseAnalysisCriteria_NoPagination_DefaultSort(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		criteria := []types.SearchCriterion{
			{FieldName: types.AnalysisCatalogCodeField.Alias, Value: []interface{}{"IDGD"}, Operator: "in"},
		}
		query, err := types.NewListQueryFromCriteria(types.VariantUninterpretedCasesQueryConfig, []string{}, criteria, nil, nil)
		uninterpretedCases, count, err := repo.GetVariantUninterpretedCases(t.Context(), 1000, query)
		assert.NoError(t, err)
		assert.Equal(t, int64(1), *count)
		assert.Equal(t, 1, len(*uninterpretedCases))
		assert.Equal(t, 3, (*uninterpretedCases)[0].CaseId)
	})
}

func Test_GetVariantUninterpretedCases_WithPatientSexCodeCriteria_NoPagination_DefaultSort(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		criteria := []types.SearchCriterion{
			{FieldName: types.PatientSexCodeField.Name, Value: []interface{}{"female"}, Operator: "in"},
		}
		query, err := types.NewListQueryFromCriteria(types.VariantUninterpretedCasesQueryConfig, []string{}, criteria, nil, nil)
		uninterpretedCases, count, err := repo.GetVariantUninterpretedCases(t.Context(), 1000, query)
		assert.NoError(t, err)
		assert.Equal(t, int64(3), *count)
		assert.Equal(t, 3, len(*uninterpretedCases))
		assert.Equal(t, 4, (*uninterpretedCases)[0].CaseId)
		assert.Equal(t, 7, (*uninterpretedCases)[1].CaseId)
		assert.Equal(t, 7, (*uninterpretedCases)[2].CaseId)
	})
}

func Test_GetVariantUninterpretedCases_NoResult(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		criteria := []types.SearchCriterion{
			{FieldName: types.AggregatedPhenotypeTermField.Alias, Value: []interface{}{"not found"}, Operator: "contains"},
		}
		query, err := types.NewListQueryFromCriteria(types.VariantUninterpretedCasesQueryConfig, []string{}, criteria, nil, nil)
		uninterpretedCases, count, err := repo.GetVariantUninterpretedCases(t.Context(), 2000, query)
		assert.NoError(t, err)
		assert.Equal(t, int64(0), *count)
		assert.Equal(t, 0, len(*uninterpretedCases))
	})
}

func Test_GetVariantCasesCount(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		counts, err := repo.GetVariantCasesCount(t.Context(), 1000)
		assert.NoError(t, err)
		assert.Equal(t, int64(2), counts.CountInterpreted)
		assert.Equal(t, int64(4), counts.CountUninterpreted)
	})
}

func Test_GetVariantCasesFilters(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		filters, err := repo.GetVariantCasesFilters(t.Context())
		assert.NoError(t, err)
		assert.Equal(t, 5, len((*filters).Classification))
		assert.Equal(t, 4, len((*filters).AnalysisCatalog))
		assert.Equal(t, 2, len((*filters).DiagnosisLab))
		assert.Equal(t, 3, len((*filters).Sex))
		assert.Equal(t, 4, len((*filters).Zygosity))
		assert.Equal(t, 13, len((*filters).TransmissionMode))
	})
}

func Test_GetVariantExternalFrequencies(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		externalFrequencies, err := repo.GetVariantExternalFrequencies(t.Context(), 1000)
		assert.NoError(t, err)
		assert.Equal(t, "locus1", (*externalFrequencies).Locus)
		assert.Equal(t, 3, len((*externalFrequencies).ExternalFrequencies))

		topmed := (*externalFrequencies).ExternalFrequencies[0]
		gnomadV3 := (*externalFrequencies).ExternalFrequencies[1]
		thousandGenomes := (*externalFrequencies).ExternalFrequencies[2]

		assert.Equal(t, "topmed_bravo", topmed.Cohort)
		assert.Equal(t, 0.001, *(topmed.Af))
		assert.Equal(t, 1, *(topmed.Ac))
		assert.Equal(t, 1000, *(topmed.An))
		assert.Equal(t, 0, *(topmed.Hom))

		assert.Equal(t, "gnomad_joint", gnomadV3.Cohort)
		assert.Equal(t, 0.01, *(gnomadV3.Af))
		assert.Equal(t, 1, *(gnomadV3.Ac))
		assert.Equal(t, 100, *(gnomadV3.An))
		assert.Equal(t, 0, *(gnomadV3.Hom))

		assert.Equal(t, "1000_genomes", thousandGenomes.Cohort)
		assert.Equal(t, 0.0001, *(thousandGenomes.Af))
		assert.Equal(t, 1, *(thousandGenomes.Ac))
		assert.Equal(t, 10000, *(thousandGenomes.An))
		assert.Nil(t, thousandGenomes.Hom)
	})
}

func Test_GetVariantExternalFrequencies_PartialFound(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		externalFrequencies, err := repo.GetVariantExternalFrequencies(t.Context(), 3000)
		assert.NoError(t, err)
		assert.Equal(t, "locus3", (*externalFrequencies).Locus)
		assert.Equal(t, 3, len((*externalFrequencies).ExternalFrequencies))

		topmed := (*externalFrequencies).ExternalFrequencies[0]
		gnomadV3 := (*externalFrequencies).ExternalFrequencies[1]
		thousandGenomes := (*externalFrequencies).ExternalFrequencies[2]

		assert.Equal(t, "topmed_bravo", topmed.Cohort)
		assert.Nil(t, topmed.Af)
		assert.Nil(t, topmed.Ac)
		assert.Nil(t, topmed.An)
		assert.Nil(t, topmed.Hom)

		assert.Equal(t, "gnomad_joint", gnomadV3.Cohort)
		assert.Equal(t, 0.03, *(gnomadV3.Af))
		assert.Equal(t, 2, *(gnomadV3.Ac))
		assert.Equal(t, 600, *(gnomadV3.An))
		assert.Equal(t, 1, *(gnomadV3.Hom))

		assert.Equal(t, "1000_genomes", thousandGenomes.Cohort)
		assert.Nil(t, thousandGenomes.Af)
		assert.Nil(t, thousandGenomes.Ac)
		assert.Nil(t, thousandGenomes.An)
		assert.Nil(t, thousandGenomes.Hom)
	})
}

func Test_GetVariantExternalFrequencies_VariantNotFound(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		externalFrequencies, err := repo.GetVariantExternalFrequencies(t.Context(), 4000)
		assert.NoError(t, err)
		assert.Nil(t, externalFrequencies)
	})
}

func Test_GetVariantGlobalInternalFrequencies_VariantNotFound(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		globalFrequencies, err := repo.GetGermlineVariantGlobalInternalFrequencies(t.Context(), 4000, types.SequencingTypeWGS)
		assert.NoError(t, err)
		assert.Nil(t, globalFrequencies)
	})
}

func Test_GetVariantGlobalInternalFrequencies(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		globalFrequencies, err := repo.GetGermlineVariantGlobalInternalFrequencies(t.Context(), 1000, types.SequencingTypeWGS)
		assert.NoError(t, err)
		assert.NotNil(t, globalFrequencies)
		assert.Equal(t, 3, *(globalFrequencies).PcAll)
		assert.Equal(t, 0.99, *(globalFrequencies).PfAll)
		assert.Nil(t, globalFrequencies.PnAll)
		assert.Nil(t, globalFrequencies.HomAll)
		assert.Equal(t, 3, *(globalFrequencies).PcAffected)
		assert.Equal(t, 1.0, *(globalFrequencies).PfAffected)
		assert.Equal(t, 3, *(globalFrequencies).PnAffected)
		assert.Nil(t, globalFrequencies.HomAffected)
		assert.Equal(t, 0, *(globalFrequencies).PcNonAffected)
		assert.Equal(t, 0.0, *(globalFrequencies).PfNonAffected)
		assert.Equal(t, 0, *(globalFrequencies).PnNonAffected)
		assert.Nil(t, globalFrequencies.HomNonAffected)
	})
}

func Test_GetVariantGlobalInternalFrequencies_Wxs(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		globalFrequencies, err := repo.GetGermlineVariantGlobalInternalFrequencies(t.Context(), 1000, types.SequencingTypeWXS)
		assert.NoError(t, err)
		require.NotNil(t, globalFrequencies)
		assert.Equal(t, 4, *globalFrequencies.PcAll)
		assert.Equal(t, 10, *globalFrequencies.PnAll)
		assert.Equal(t, 0.4, *globalFrequencies.PfAll)
		assert.Equal(t, 3, *globalFrequencies.PcAffected)
		assert.Equal(t, 5, *globalFrequencies.PnAffected)
		assert.Equal(t, 0.6, *globalFrequencies.PfAffected)
		assert.Equal(t, 1, *globalFrequencies.PcNonAffected)
		assert.Equal(t, 5, *globalFrequencies.PnNonAffected)
		assert.Equal(t, 0.2, *globalFrequencies.PfNonAffected)
	})
}

func Test_GetVariantGlobalInternalFrequencies_WxsNoCarrier(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		globalFrequencies, err := repo.GetGermlineVariantGlobalInternalFrequencies(t.Context(), 3000, types.SequencingTypeWXS)
		assert.NoError(t, err)
		require.NotNil(t, globalFrequencies)
		assert.Equal(t, types.InternalFrequencies{}, *globalFrequencies)
	})
}

func Test_GetVariantGlobalInternalFrequencies_IncorrectSequencingType(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		globalFrequencies, err := repo.GetGermlineVariantGlobalInternalFrequencies(t.Context(), 1000, "wes")
		assert.Nil(t, globalFrequencies)
		assert.Error(t, err)
	})
}

func Test_GetVariantInternalFrequenciesSplitBy_WxsCountsWxsSequencingsOnly(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		// The WXS sequencings are the fetal ones of cases 73 and 74 (study N1, affected status unknown);
		// only case 73's is a HOM carrier at locus 2000. The WGS carrier of case 16 is left out.
		splitRows, err := repo.GetGermlineVariantInternalFrequenciesSplitBy(t.Context(), 2000, types.SPLIT_BY_STUDY, types.SequencingTypeWXS)
		assert.NoError(t, err)
		require.NotNil(t, splitRows)
		require.Len(t, *splitRows, 1)

		n1 := (*splitRows)[0]
		assert.Equal(t, "N1", n1.SplitValueCode)
		assert.Equal(t, 1, *n1.Frequencies.PcAll)
		assert.Equal(t, 2, *n1.Frequencies.PnAll)
		assert.Equal(t, 0.5, *n1.Frequencies.PfAll)
		assert.Equal(t, 1, *n1.Frequencies.HomAll)
		assert.Nil(t, n1.Frequencies.PnAffected)
		assert.Nil(t, n1.Frequencies.PnNonAffected)
	})
}

func Test_GetVariantInternalFrequenciesSplitBy_IncorrectSequencingType(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		splitRows, err := repo.GetGermlineVariantInternalFrequenciesSplitBy(t.Context(), 1000, types.SPLIT_BY_STUDY, "wes")
		assert.Nil(t, splitRows)
		assert.Error(t, err)
	})
}

func Test_GetVariantInternalFrequenciesSplitBy_ByStudy_CasesWithoutStudyLeftOut(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		// The cases of study N2 lose their study.
		n2Cases := []int{7, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21}
		require.NoError(t, env.Postgres.Exec("UPDATE cases SET study_id = NULL WHERE id IN ?", n2Cases).Error)
		defer env.Postgres.Exec("UPDATE cases SET study_id = 2 WHERE id IN ?", n2Cases)
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})

		splitRows, err := repo.GetGermlineVariantInternalFrequenciesSplitBy(t.Context(), 1000, types.SPLIT_BY_STUDY, types.SequencingTypeWGS)
		require.NoError(t, err)
		require.Len(t, *splitRows, 1)
		assert.Equal(t, "N1", (*splitRows)[0].SplitValueCode)
		assert.Equal(t, 9, *(*splitRows)[0].Frequencies.PnAll)
	})
}

func Test_GetVariantInternalFrequenciesSplitBy_ByStudy(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		splitRows, err := repo.GetGermlineVariantInternalFrequenciesSplitBy(t.Context(), 1000, types.SPLIT_BY_STUDY, types.SequencingTypeWGS)
		assert.NoError(t, err)
		assert.NotNil(t, splitRows)
		assert.Len(t, *splitRows, 2)

		study1 := (*splitRows)[0]
		study2 := (*splitRows)[1]

		assert.Equal(t, "N1", study1.SplitValueCode)
		assert.Equal(t, "NeuroDev Phase I", study1.SplitValueName)
		// pn counts every staged individual of the split, with or without an occurrence at locus 1000:
		// the prenatal mother + fetus and the DRAGEN-only probands of cases 2 and 8 included.
		assert.Equal(t, 5, *(study1.Frequencies.PcAll))
		assert.Equal(t, 9, *(study1.Frequencies.PnAll))
		assert.Equal(t, 5.0/9.0, *(study1.Frequencies.PfAll))
		assert.Equal(t, 2, *(study1.Frequencies.HomAll))
		assert.Equal(t, 4, *(study1.Frequencies.PcAffected))
		assert.Equal(t, 8, *(study1.Frequencies.PnAffected))
		assert.Equal(t, 4.0/8.0, *(study1.Frequencies.PfAffected))
		assert.Equal(t, 1, *(study1.Frequencies.HomAffected))
		assert.Equal(t, 1, *(study1.Frequencies.PcNonAffected))
		assert.Equal(t, 1, *(study1.Frequencies.PnNonAffected))
		assert.Equal(t, 1.0, *(study1.Frequencies.PfNonAffected))
		assert.Equal(t, 1, *(study1.Frequencies.HomNonAffected))

		assert.Equal(t, "N2", study2.SplitValueCode)
		assert.Equal(t, "NeuroDev Phase II", study2.SplitValueName)
		assert.Equal(t, 1, *(study2.Frequencies.PcAll))
		assert.Equal(t, 2, *(study2.Frequencies.PnAll))
		assert.Equal(t, 0.5, *(study2.Frequencies.PfAll))
		assert.Equal(t, 0, *(study2.Frequencies.HomAll))
		assert.Equal(t, 1, *(study2.Frequencies.PcAffected))
		assert.Equal(t, 1, *(study2.Frequencies.PnAffected))
		assert.Equal(t, 1.0, *(study2.Frequencies.PfAffected))
		assert.Equal(t, 0, *(study2.Frequencies.HomAffected))
		assert.Equal(t, 0, *(study2.Frequencies.PcNonAffected))
		assert.Equal(t, 1, *(study2.Frequencies.PnNonAffected))
		assert.Equal(t, 0.0, *(study2.Frequencies.PfNonAffected))
		assert.Equal(t, 0, *(study2.Frequencies.HomNonAffected))
	})
}

func Test_GetVariantInternalFrequenciesSplitBy_ByPrimaryCondition(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		splitRows, err := repo.GetGermlineVariantInternalFrequenciesSplitBy(t.Context(), 1000, types.SPLIT_BY_PRIMARY_CONDITION, types.SequencingTypeWGS)
		assert.NoError(t, err)
		assert.NotNil(t, splitRows)
		assert.Len(t, *splitRows, 2)

		mondo0000003 := (*splitRows)[0]
		mondo0700092 := (*splitRows)[1]

		assert.Equal(t, "MONDO:0000003", mondo0000003.SplitValueCode)
		assert.Equal(t, "colorblindness, partial", mondo0000003.SplitValueName)
		assert.Equal(t, 1, *(mondo0000003.Frequencies.PcAll))
		assert.Equal(t, 1, *(mondo0000003.Frequencies.PnAll))
		assert.Equal(t, 1.0, *(mondo0000003.Frequencies.PfAll))
		assert.Equal(t, 0, *(mondo0000003.Frequencies.HomAll))
		assert.Equal(t, 1, *(mondo0000003.Frequencies.PcAffected))
		assert.Equal(t, 1, *(mondo0000003.Frequencies.PnAffected))
		assert.Equal(t, 1.0, *(mondo0000003.Frequencies.PfAffected))
		assert.Equal(t, 0, *(mondo0000003.Frequencies.HomAffected))
		assert.Nil(t, mondo0000003.Frequencies.PcNonAffected)
		assert.Nil(t, mondo0000003.Frequencies.PnNonAffected)
		assert.Nil(t, mondo0000003.Frequencies.PfNonAffected)
		assert.Nil(t, mondo0000003.Frequencies.HomNonAffected)

		assert.Equal(t, "MONDO:0700092", mondo0700092.SplitValueCode)
		assert.Equal(t, "neurodevelopmental disorder", mondo0700092.SplitValueName)
		// pn counts every staged individual of the split, with or without an occurrence at locus 1000:
		// the prenatal mother + fetus and the DRAGEN-only probands of cases 2 and 8 included.
		assert.Equal(t, 5, *(mondo0700092.Frequencies.PcAll))
		assert.Equal(t, 10, *(mondo0700092.Frequencies.PnAll))
		assert.Equal(t, 5.0/10.0, *(mondo0700092.Frequencies.PfAll))
		assert.Equal(t, 2, *(mondo0700092.Frequencies.HomAll))
		assert.Equal(t, 4, *(mondo0700092.Frequencies.PcAffected))
		assert.Equal(t, 8, *(mondo0700092.Frequencies.PnAffected))
		assert.Equal(t, 4.0/8.0, *(mondo0700092.Frequencies.PfAffected))
		assert.Equal(t, 1, *(mondo0700092.Frequencies.HomAffected))
		assert.Equal(t, 1, *(mondo0700092.Frequencies.PcNonAffected))
		assert.Equal(t, 2, *(mondo0700092.Frequencies.PnNonAffected))
		assert.Equal(t, 0.5, *(mondo0700092.Frequencies.PfNonAffected))
		assert.Equal(t, 1, *(mondo0700092.Frequencies.HomNonAffected))
	})
}

func Test_GetVariantInternalFrequenciesSplitBy_ByAnalysis(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		splitRows, err := repo.GetGermlineVariantInternalFrequenciesSplitBy(t.Context(), 1000, types.SPLIT_BY_ANALYSIS, types.SequencingTypeWGS)
		assert.NoError(t, err)
		assert.NotNil(t, splitRows)
		assert.Len(t, *splitRows, 2)

		IDGD := (*splitRows)[0]
		WGA := (*splitRows)[1]

		assert.Equal(t, "IDGD", IDGD.SplitValueCode)
		assert.Equal(t, "Intellectual Deficiency and Global Developmental Delay", IDGD.SplitValueName)
		assert.Equal(t, 1, *(IDGD.Frequencies.PcAll))
		assert.Equal(t, 1, *(IDGD.Frequencies.PnAll))
		assert.Equal(t, 1.0, *(IDGD.Frequencies.PfAll))
		assert.Equal(t, 0, *(IDGD.Frequencies.HomAll))
		assert.Equal(t, 1, *(IDGD.Frequencies.PcAffected))
		assert.Equal(t, 1, *(IDGD.Frequencies.PnAffected))
		assert.Equal(t, 1.0, *(IDGD.Frequencies.PfAffected))
		assert.Equal(t, 0, *(IDGD.Frequencies.HomAffected))
		assert.Nil(t, IDGD.Frequencies.PcNonAffected)
		assert.Nil(t, IDGD.Frequencies.PnNonAffected)
		assert.Nil(t, IDGD.Frequencies.PfNonAffected)
		assert.Nil(t, IDGD.Frequencies.HomNonAffected)

		assert.Equal(t, "WGA", WGA.SplitValueCode)
		assert.Equal(t, "Whole Genome Analysis", WGA.SplitValueName)
		// pn counts every staged individual of the split, with or without an occurrence at locus 1000:
		// the prenatal mother + fetus and the DRAGEN-only probands of cases 2 and 8 included.
		assert.Equal(t, 5, *(WGA.Frequencies.PcAll))
		assert.Equal(t, 10, *(WGA.Frequencies.PnAll))
		assert.Equal(t, 5.0/10.0, *(WGA.Frequencies.PfAll))
		assert.Equal(t, 2, *(WGA.Frequencies.HomAll))
		assert.Equal(t, 4, *(WGA.Frequencies.PcAffected))
		assert.Equal(t, 8, *(WGA.Frequencies.PnAffected))
		assert.Equal(t, 4.0/8.0, *(WGA.Frequencies.PfAffected))
		assert.Equal(t, 1, *(WGA.Frequencies.HomAffected))
		assert.Equal(t, 1, *(WGA.Frequencies.PcNonAffected))
		assert.Equal(t, 2, *(WGA.Frequencies.PnNonAffected))
		assert.Equal(t, 0.5, *(WGA.Frequencies.PfNonAffected))
		assert.Equal(t, 1, *(WGA.Frequencies.HomNonAffected))
	})
}

func Test_GetVariantInternalFrequenciesSplitBy_MotherAndFetusCountAsTwoDistinctIndividuals(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		// Locus 3000 is reached only by case 72: once via seq_exp 75 (fetus 1) and once via
		// seq_exp 78 (the mother's own sequencing). Both share patient_id 63 but differ by
		// sample.fetus_id, so they must count as 2. pn covers every sequenced individual in the
		// study, hence baseline 7 plus these 2; only pc/hom are locus-specific. The mother's call
		// has ad_alt = 3, the lowest value that counts (RAD-57: it used to take ad_alt > 3).
		splitRows, err := repo.GetGermlineVariantInternalFrequenciesSplitBy(t.Context(), 3000, types.SPLIT_BY_STUDY, types.SequencingTypeWGS)
		assert.NoError(t, err)
		require.NotNil(t, splitRows)

		var n1 *types.InternalFrequenciesSplitBy
		for i := range *splitRows {
			if (*splitRows)[i].SplitValueCode == "N1" {
				n1 = &(*splitRows)[i]
			}
		}
		require.NotNil(t, n1, "study N1 must be present")
		assert.Equal(t, "NeuroDev Phase I", n1.SplitValueName)
		require.NotNil(t, n1.Frequencies.PnAll)
		assert.Equal(t, 9, *n1.Frequencies.PnAll)
		require.NotNil(t, n1.Frequencies.PcAll)
		assert.Equal(t, 2, *n1.Frequencies.PcAll, "only case 72's mother+fetus have an occurrence at locus 3000")
		require.NotNil(t, n1.Frequencies.HomAll)
		assert.Equal(t, 0, *n1.Frequencies.HomAll)
		require.NotNil(t, n1.Frequencies.PnAffected)
		assert.Equal(t, 8, *n1.Frequencies.PnAffected)
		require.NotNil(t, n1.Frequencies.PcAffected)
		assert.Equal(t, 2, *n1.Frequencies.PcAffected)
	})
}

func Test_GetVariantInternalFrequenciesSplitBy_IncorrectSplit(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
		splitRows, err := repo.GetGermlineVariantInternalFrequenciesSplitBy(t.Context(), 1000, "incorrect", types.SequencingTypeWGS)
		assert.Nil(t, splitRows)
		assert.Error(t, err)
	})
}

func Test_GetAggregatedPhenotypes_DistinguishesPatientAndFetus(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		type aggregatedPhenotypeRow struct {
			CaseID         int
			PatientID      *int
			FetusID        *int
			PhenotypesTerm string
		}

		var rows []aggregatedPhenotypeRow
		tx := utils.GetAggregatedPhenotypes(env.Starrocks).Where("case_id IN (73, 74)")
		require.NoError(t, tx.Find(&rows).Error)

		// Case 73's fetus 3 (deceased twin) has a positively-interpreted phenotype
		// (HP:0001561, Polyhydramnios) — must be grouped under fetus_id, not patient_id.
		var fetus3Row *aggregatedPhenotypeRow
		// Case 74's mother (patient 65) has her own independent positively-interpreted
		// finding (HP:0000822) — must be grouped under patient_id, not fetus_id.
		var motherRow *aggregatedPhenotypeRow
		for i := range rows {
			if rows[i].CaseID == 73 && rows[i].FetusID != nil && *rows[i].FetusID == 3 {
				fetus3Row = &rows[i]
			}
			if rows[i].CaseID == 74 && rows[i].PatientID != nil && *rows[i].PatientID == 65 {
				motherRow = &rows[i]
			}
		}

		require.NotNil(t, fetus3Row, "fetus 3's phenotype must be grouped under fetus_id")
		assert.Nil(t, fetus3Row.PatientID)
		assert.Contains(t, fetus3Row.PhenotypesTerm, "Polyhydramnios")

		require.NotNil(t, motherRow, "the mother's own phenotype must be grouped under patient_id")
		assert.Nil(t, motherRow.FetusID)
	})
}

func Test_GetAggregatedPhenotypes_French_NamesInFrenchWithEnglishFallback(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		var rows []struct{ PhenotypesTerm string }
		db := env.Starrocks.WithContext(types.ContextWithLocale(t.Context(), types.LocaleFr))
		require.NoError(t, utils.GetAggregatedPhenotypes(db).Where("case_id = 16").Find(&rows).Error)

		require.Len(t, rows, 1)
		// HP:0009800 is translated, HP:0001561 is not.
		assert.Contains(t, rows[0].PhenotypesTerm, "HP:0009800__Diabète maternel")
		assert.Contains(t, rows[0].PhenotypesTerm, "HP:0001561__Polyhydramnios")
	})
}

func uninterpretedCaseIDsWithPhenotype(t *testing.T, env *testutils.Env, locale types.Locale, term string) []int {
	t.Helper()
	repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
	criteria := []types.SearchCriterion{{FieldName: types.AggregatedPhenotypeTermField.Alias, Value: []interface{}{term}, Operator: "contains"}}
	query, err := types.NewListQueryFromCriteria(types.VariantUninterpretedCasesQueryConfig, []string{}, criteria, nil, nil)
	require.NoError(t, err)
	cases, _, err := repo.GetVariantUninterpretedCases(types.ContextWithLocale(t.Context(), locale), 1000, query)
	require.NoError(t, err)
	var ids []int
	for _, c := range *cases {
		ids = append(ids, c.CaseId)
	}
	return ids
}

func Test_GetVariantUninterpretedCases_PhenotypeFilter_French_IgnoresCaseAndAccents(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		// Case 4 holds Maternal seizure, "Crise épileptique maternelle" in French.
		assert.Equal(t, []int{4, 7, 7}, uninterpretedCaseIDsWithPhenotype(t, env, types.LocaleFr, "EPILEPTIQUE"))
		assert.Equal(t, []int{4, 7, 7}, uninterpretedCaseIDsWithPhenotype(t, env, types.LocaleFr, "épileptique"))
	})
}

func Test_GetVariantUninterpretedCases_PhenotypeFilter_French_MatchesTheEnglishNameOfAnUntranslatedTerm(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		// Atonic seizure has no French name, and Maternal seizure no longer reads "seizure" in French.
		assert.Equal(t, []int{7, 7}, uninterpretedCaseIDsWithPhenotype(t, env, types.LocaleFr, "SEIZURE"))
	})
}

func Test_GetVariantUninterpretedCases_PhenotypeFilter_English_MatchesTheEnglishNameIgnoringCase(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		assert.Equal(t, []int{4, 7, 7}, uninterpretedCaseIDsWithPhenotype(t, env, types.LocaleEn, "MATERNAL SEIZURE"))
		assert.Empty(t, uninterpretedCaseIDsWithPhenotype(t, env, types.LocaleEn, "épileptique"))
	})
}
