package starrocks

import (
	"testing"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

var geneCoverageNeed = testutils.Need{Starrocks: "gene_coverage"}

func listGeneCoverage(t *testing.T, env *testutils.Env, caseID int, seqID int, body types.GeneCoverageListBody) ([]types.GeneCoverage, int64) {
	t.Helper()
	repo := NewGeneCoverageRepository(database.StarrocksDB{DB: env.Starrocks})
	sample, err := repo.GetGeneCoverageSample(env.Ctx, caseID, seqID)
	require.NoError(t, err)
	require.NotNil(t, sample)
	query, err := types.NewGeneCoverageListQuery(sample.Rule(), body)
	require.NoError(t, err)
	genes, count, err := repo.ListGeneCoverage(env.Ctx, *sample, query)
	require.NoError(t, err)
	return genes, count
}

func summarizeGeneCoverage(t *testing.T, env *testutils.Env, search []types.SearchCriterion) *types.GeneCoverageSummary {
	t.Helper()
	repo := NewGeneCoverageRepository(database.StarrocksDB{DB: env.Starrocks})
	sample, err := repo.GetGeneCoverageSample(env.Ctx, 1, 1)
	require.NoError(t, err)
	query, err := types.NewGeneCoverageSummaryQuery(sample.Rule(), types.GeneCoverageSummaryBody{SearchCriteria: search})
	require.NoError(t, err)
	summary, err := repo.SummarizeGeneCoverage(env.Ctx, *sample, query)
	require.NoError(t, err)
	return summary
}

func criterion(field string, operator string, values ...any) types.SearchCriterion {
	return types.SearchCriterion{FieldName: field, Operator: operator, Value: values}
}

func geneStatuses(genes []types.GeneCoverage) []string {
	var statuses []string
	for _, gene := range genes {
		statuses = append(statuses, gene.Symbol+" "+string(gene.Status))
	}
	return statuses
}

func geneSymbols(genes []types.GeneCoverage) []string {
	var symbols []string
	for _, gene := range genes {
		symbols = append(symbols, gene.Symbol)
	}
	return symbols
}

// CDKL5 is stored at exactly 0.95 and MECP2 at 0.9796: both need the rounding. SHOX (X and Y) and
// TWOLOCI (11 and 2) have one row each, the one of the first chromosome.
func Test_ListGeneCoverage_DefaultCriteria_WorstStatusFirst(t *testing.T) {
	testutils.RunTest(t, geneCoverageNeed, func(t *testing.T, env *testutils.Env) {
		genes, count := listGeneCoverage(t, env, 1, 1, types.GeneCoverageListBody{})

		assert.Equal(t, int64(11), count)
		assert.Equal(t, []string{
			"KCNQ2 fail",
			"CDKL5 warning", "SCN1A warning",
			"SMN1 unmappable", "PMS2 unmappable",
			"MECP2 pass", "TWOLOCI pass", "SHOX pass", "BRCA1 pass", "ENSG00000999999 pass", "MT-CO1 pass",
		}, geneStatuses(genes))
	})
}

// ensembl_gene holds MECP2 twice, and SMN1 not at all.
func Test_ListGeneCoverage_GeneValues(t *testing.T) {
	testutils.RunTest(t, geneCoverageNeed, func(t *testing.T, env *testutils.Env) {
		genes, _ := listGeneCoverage(t, env, 1, 1, types.GeneCoverageListBody{SearchCriteria: []types.SearchCriterion{criterion("gene", "in", "MECP2", "SMN1")}})

		require.Len(t, genes, 2)
		assert.Empty(t, genes[0].StatusByDepth)
		assert.Nil(t, genes[0].Start, "SMN1 is unknown to Ensembl")
		assert.Equal(t, types.GeneCoverage{
			Symbol: "MECP2", EnsemblGeneID: "ENSG00000169057", Chromosome: "X", Start: ptr(int64(154021573)), End: ptr(int64(154137103)),
			Size: 1000, AverageCoverage: 75.4,
			Coverage:      map[string]float64{"5": 100, "15": 99, "30": 98, "50": 50, "100": 25, "200": 10, "300": 0, "400": 0, "500": 0, "1000": 0},
			Status:        types.CoverageStatusPass,
			StatusByDepth: map[string]types.CoverageStatus{"5": "pass", "15": "pass", "30": "pass"},
		}, genes[1])
	})
}

func Test_ListGeneCoverage_LowerCompleteness_PassesUnderTheWarningFloor(t *testing.T) {
	testutils.RunTest(t, geneCoverageNeed, func(t *testing.T, env *testutils.Env) {
		completeness := 90
		genes, _ := listGeneCoverage(t, env, 1, 1, types.GeneCoverageListBody{
			Criteria:       types.GeneCoverageCriteria{Completeness: &completeness},
			SearchCriteria: []types.SearchCriterion{criterion("gene", "in", "KCNQ2")},
		})

		assert.Equal(t, []string{"KCNQ2 pass"}, geneStatuses(genes))
	})
}

func Test_ListGeneCoverage_SearchesByPrefix(t *testing.T) {
	testutils.RunTest(t, geneCoverageNeed, func(t *testing.T, env *testutils.Env) {
		genes, _ := listGeneCoverage(t, env, 1, 1, types.GeneCoverageListBody{SearchCriteria: []types.SearchCriterion{criterion("gene", "starts_with", "brc", "ensg00000999999")}})

		assert.Equal(t, []string{"BRCA1", "ENSG00000999999"}, geneSymbols(genes))
	})
}

func Test_ListGeneCoverage_InMatchesSymbolOrEnsemblIDIgnoringCase(t *testing.T) {
	testutils.RunTest(t, geneCoverageNeed, func(t *testing.T, env *testutils.Env) {
		genes, count := listGeneCoverage(t, env, 1, 1, types.GeneCoverageListBody{SearchCriteria: []types.SearchCriterion{
			criterion("gene", "in", "scn1a", "ensg00000169057", "BRCA"),
			criterion("status", "in", "warning", "pass"),
		}})

		assert.Equal(t, int64(2), count)
		assert.Equal(t, []string{"SCN1A", "MECP2"}, geneSymbols(genes))
	})
}

// BRCA1 has two rows on chromosome 17, from two Ensembl genes.
func Test_ListGeneCoverage_SameSymbolAndChromosome_KeepsTheFirstEnsemblID(t *testing.T) {
	testutils.RunTest(t, geneCoverageNeed, func(t *testing.T, env *testutils.Env) {
		genes, _ := listGeneCoverage(t, env, 1, 1, types.GeneCoverageListBody{SearchCriteria: []types.SearchCriterion{criterion("gene", "in", "BRCA1")}})

		require.Len(t, genes, 1)
		assert.Equal(t, "ENSG00000012048", genes[0].EnsemblGeneID)
	})
}

func Test_ListGeneCoverage_CombinesFilters(t *testing.T) {
	testutils.RunTest(t, geneCoverageNeed, func(t *testing.T, env *testutils.Env) {
		genes, count := listGeneCoverage(t, env, 1, 1, types.GeneCoverageListBody{SearchCriteria: []types.SearchCriterion{
			criterion("tenant_gene_panel", "in", "EPILEP", "ONCO"),
			criterion("status", "in", "warning", "fail"),
			criterion("gene", "starts_with", "s"),
		}})

		assert.Equal(t, int64(1), count)
		assert.Equal(t, []string{"SCN1A"}, geneSymbols(genes))
	})
}

func Test_ListGeneCoverage_SortsAndPaginates(t *testing.T) {
	testutils.RunTest(t, geneCoverageNeed, func(t *testing.T, env *testutils.Env) {
		genes, count := listGeneCoverage(t, env, 1, 1, types.GeneCoverageListBody{
			Sort: []types.SortBody{{Field: "average_coverage", Order: "desc"}}, Limit: 2, PageIndex: 1,
		})

		assert.Equal(t, int64(11), count)
		assert.Equal(t, []string{"TWOLOCI", "SCN1A"}, geneSymbols(genes))
	})
}

func Test_ListGeneCoverage_StatusAscending_BestFirst(t *testing.T) {
	testutils.RunTest(t, geneCoverageNeed, func(t *testing.T, env *testutils.Env) {
		genes, _ := listGeneCoverage(t, env, 1, 1, types.GeneCoverageListBody{Sort: []types.SortBody{{Field: "status", Order: "asc"}}})

		assert.Equal(t, "MECP2 pass", geneStatuses(genes)[0])
		assert.Equal(t, "KCNQ2 fail", geneStatuses(genes)[10])
	})
}

// ensembl_gene has SHOX on X and on Y under the same Ensembl ID.
func Test_ListGeneCoverage_PseudoautosomalGene_OneRowWithItsXPosition(t *testing.T) {
	testutils.RunTest(t, geneCoverageNeed, func(t *testing.T, env *testutils.Env) {
		genes, count := listGeneCoverage(t, env, 1, 1, types.GeneCoverageListBody{SearchCriteria: []types.SearchCriterion{criterion("gene", "in", "SHOX")}})

		assert.Equal(t, int64(1), count)
		require.Len(t, genes, 1)
		assert.Equal(t, "X", genes[0].Chromosome)
		assert.Equal(t, ptr(int64(624344)), genes[0].Start)
	})
}

// ensembl_gene names the mitochondrial chromosome MT, gene_coverage M.
func Test_ListGeneCoverage_MitochondrialGene_HasItsPosition(t *testing.T) {
	testutils.RunTest(t, geneCoverageNeed, func(t *testing.T, env *testutils.Env) {
		genes, _ := listGeneCoverage(t, env, 1, 1, types.GeneCoverageListBody{SearchCriteria: []types.SearchCriterion{criterion("gene", "in", "MT-CO1")}})

		require.Len(t, genes, 1)
		assert.Equal(t, "M", genes[0].Chromosome)
		assert.Equal(t, ptr(int64(5904)), genes[0].Start)
		assert.Equal(t, ptr(int64(7445)), genes[0].End)
	})
}

// Sequencing 73 is the normal of a tumor-normal case and 74 its tumor; each also has the rows of an
// alignment of the other type.
func Test_ListGeneCoverage_AlignmentFollowsTheSample(t *testing.T) {
	testutils.RunTest(t, geneCoverageNeed, func(t *testing.T, env *testutils.Env) {
		normal, _ := listGeneCoverage(t, env, 71, 73, types.GeneCoverageListBody{})
		tumor, _ := listGeneCoverage(t, env, 71, 74, types.GeneCoverageListBody{})

		require.Len(t, normal, 1)
		assert.Equal(t, 100.0, normal[0].AverageCoverage)
		require.Len(t, tumor, 1)
		assert.Equal(t, 300.0, tumor[0].AverageCoverage)
	})
}

func Test_ListGeneCoverage_NoCoverage_Empty(t *testing.T) {
	testutils.RunTest(t, geneCoverageNeed, func(t *testing.T, env *testutils.Env) {
		genes, count := listGeneCoverage(t, env, 1, 2, types.GeneCoverageListBody{})

		assert.Equal(t, int64(0), count)
		assert.Equal(t, []types.GeneCoverage{}, genes)
	})
}

func Test_GetGeneCoverageSample_SequencingOfAnotherCase_Nil(t *testing.T) {
	testutils.RunTest(t, geneCoverageNeed, func(t *testing.T, env *testutils.Env) {
		repo := NewGeneCoverageRepository(database.StarrocksDB{DB: env.Starrocks})

		sample, err := repo.GetGeneCoverageSample(env.Ctx, 1, 4)

		require.NoError(t, err)
		assert.Nil(t, sample)
	})
}

func Test_SummarizeGeneCoverage_CountsEveryStatusWhateverTheStatusFilter(t *testing.T) {
	testutils.RunTest(t, geneCoverageNeed, func(t *testing.T, env *testutils.Env) {
		summary := summarizeGeneCoverage(t, env, []types.SearchCriterion{
			criterion("tenant_gene_panel", "in", "EPILEP"),
			criterion("status", "in", "fail"),
		})

		assert.Equal(t, int64(2), summary.Total)
		assert.Equal(t, map[types.CoverageStatus]int64{"fail": 0, "warning": 2, "unmappable": 0, "pass": 0}, summary.CountByStatus)
		// SCN1A (2000 bases at 88.1) and CDKL5 (1000 bases at 61).
		require.NotNil(t, summary.WeightedAverageCoverage)
		assert.InDelta(t, 79.0667, *summary.WeightedAverageCoverage, 0.001)
	})
}

func Test_SummarizeGeneCoverage_NoGene_NoMean(t *testing.T) {
	testutils.RunTest(t, geneCoverageNeed, func(t *testing.T, env *testutils.Env) {
		summary := summarizeGeneCoverage(t, env, []types.SearchCriterion{criterion("gene", "in", "UNKNOWN")})

		assert.Equal(t, int64(0), summary.Total)
		assert.Nil(t, summary.WeightedAverageCoverage)
	})
}

// HEART has no gene. NOTHERE, in EPILEP, is not in the sample.
func Test_ListGeneCoveragePanels_CountsGenesInSample(t *testing.T) {
	testutils.RunTest(t, geneCoverageNeed, func(t *testing.T, env *testutils.Env) {
		repo := NewGeneCoverageRepository(database.StarrocksDB{DB: env.Starrocks})
		sample, err := repo.GetGeneCoverageSample(env.Ctx, 1, 1)
		require.NoError(t, err)

		panels, err := repo.ListGeneCoveragePanels(types.ContextWithLocale(env.Ctx, types.LocaleFr), *sample)

		require.NoError(t, err)
		assert.Equal(t, []types.GeneCoveragePanel{
			{Code: "EPILEP", Label: "Épilepsie", GenesInSample: 2, GenesTotal: 3},
			{Code: "HEART", Label: "Heart diseases", GenesInSample: 0, GenesTotal: 0},
			{Code: "ONCO", Label: "Oncology", GenesInSample: 2, GenesTotal: 2},
		}, panels)
	})
}

func exportGeneCoverage(t *testing.T, env *testutils.Env, body types.GeneCoverageExportBody) []types.GeneCoverage {
	t.Helper()
	repo := NewGeneCoverageRepository(database.StarrocksDB{DB: env.Starrocks})
	sample, err := repo.GetGeneCoverageSample(env.Ctx, 1, 1)
	require.NoError(t, err)
	query, err := types.NewGeneCoverageExportQuery(sample.Rule(), body)
	require.NoError(t, err)
	var genes []types.GeneCoverage
	require.NoError(t, repo.ExportGeneCoverage(env.Ctx, *sample, query, func(gene types.GeneCoverage) error {
		genes = append(genes, gene)
		return nil
	}))
	return genes
}

func Test_ExportGeneCoverage_NoSelection_EveryFilteredGeneAsTheListGivesIt(t *testing.T) {
	testutils.RunTest(t, geneCoverageNeed, func(t *testing.T, env *testutils.Env) {
		depth := 15
		sort := []types.SortBody{{Field: "average_coverage", Order: "desc"}}
		listed, _ := listGeneCoverage(t, env, 1, 1, types.GeneCoverageListBody{Criteria: types.GeneCoverageCriteria{Depth: &depth}, Sort: sort, Limit: 200})

		exported := exportGeneCoverage(t, env, types.GeneCoverageExportBody{Criteria: types.GeneCoverageCriteria{Depth: &depth}, Sort: sort})

		for i := range listed {
			listed[i].Start, listed[i].End = nil, nil
		}
		assert.Len(t, exported, 11)
		assert.Equal(t, listed, exported)
	})
}

func Test_ExportGeneCoverage_Selection_OnlyTheSelectedFilteredGenes(t *testing.T) {
	testutils.RunTest(t, geneCoverageNeed, func(t *testing.T, env *testutils.Env) {
		genes := exportGeneCoverage(t, env, types.GeneCoverageExportBody{
			SearchCriteria: []types.SearchCriterion{criterion("status", "in", "pass", "warning")},
			Sort:           []types.SortBody{{Field: "gene", Order: "desc"}},
			Genes:          []string{"brca1", "ENSG00000169057", "SMN1", "CDKL5"},
		})

		assert.Equal(t, []string{"MECP2", "CDKL5", "BRCA1"}, geneSymbols(genes))
	})
}

// NOTHERE is a gene of a panel, not of the sample.
func Test_FindGeneCoverageGenes_BySymbolOrEnsemblIDIgnoringCase(t *testing.T) {
	testutils.RunTest(t, geneCoverageNeed, func(t *testing.T, env *testutils.Env) {
		repo := NewGeneCoverageRepository(database.StarrocksDB{DB: env.Starrocks})
		sample, err := repo.GetGeneCoverageSample(env.Ctx, 1, 1)
		require.NoError(t, err)

		genes, err := repo.FindGeneCoverageGenes(env.Ctx, *sample, []string{"scn1a", "ensg00000169057", "BRCAX", "NOTHERE", "ENSG00000999999"})

		require.NoError(t, err)
		assert.ElementsMatch(t, []types.GeneCoverage{
			{Symbol: "SCN1A", EnsemblGeneID: "ENSG00000144285"},
			{Symbol: "MECP2", EnsemblGeneID: "ENSG00000169057"},
			{Symbol: "ENSG00000999999", EnsemblGeneID: "ENSG00000999999"},
		}, genes)
	})
}
