package starrocks

import (
	"testing"

	"github.com/Goldziher/go-utils/sliceutils"
	_ "github.com/go-sql-driver/mysql"
	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/repository/postgres"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

var allSomaticCnvFields = sliceutils.Map(types.SomaticCNVOccurrencesFields, func(value types.Field, index int, slice []types.Field) string {
	return value.GetAlias()
})

var defaultSomaticCnvFieldsForTest = []types.Field{
	types.SomaticCNVNameField,
}

var SomaticCnvQueryConfigForTest = types.QueryConfig{
	AllFields:     types.SomaticCNVOccurrencesFields,
	DefaultFields: defaultSomaticCnvFieldsForTest,
	DefaultSort:   nil,
	IdField:       types.SomaticCNVNameField,
}

func somaticCnvNames(occurrences []SomaticCNVOccurrence) []string {
	return sliceutils.Map(occurrences, func(o SomaticCNVOccurrence, index int, slice []SomaticCNVOccurrence) string {
		return o.Name
	})
}

func Test_SomaticCNV_GetOccurrences(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewOccurrenceListQueryFromSqon(SomaticCnvQueryConfigForTest, allSomaticCnvFields, nil, nil, nil)
		assert.NoError(t, err)
		occurrences, err := repo.GetOccurrences(t.Context(), 71, 74, 85, query)
		assert.NoError(t, err)
		if assert.Len(t, occurrences, 3) {
			assert.ElementsMatch(t, []string{"SCNV1", "SCNV2", "SCNV3"}, somaticCnvNames(occurrences))
			for _, occ := range occurrences {
				assert.Equal(t, 74, occ.SeqID)
				assert.Equal(t, 85, occ.TaskID)
				assert.False(t, occ.HasNote)
			}
		}
	})
}

// The tumor sequencing id binds to seq_id, not tumor_seq_id: a query for the normal sequencing
// 73 must return that sequencing's own segment, never the tumoral one's.
func Test_SomaticCNV_GetOccurrences_ScopesToSeqId(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewOccurrenceListQueryFromSqon(SomaticCnvQueryConfigForTest, allSomaticCnvFields, nil, nil, nil)
		assert.NoError(t, err)
		occurrences, err := repo.GetOccurrences(t.Context(), 71, 73, 85, query)
		assert.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			assert.Equal(t, "SCNV5", occurrences[0].Name)
			assert.Equal(t, 73, occurrences[0].SeqID)
		}
	})
}

func Test_SomaticCNV_GetOccurrences_ScopesToTaskId(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewOccurrenceListQueryFromSqon(SomaticCnvQueryConfigForTest, allSomaticCnvFields, nil, nil, nil)
		assert.NoError(t, err)
		occurrences, err := repo.GetOccurrences(t.Context(), 71, 74, 86, query)
		assert.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			assert.Equal(t, "SCNV4", occurrences[0].Name)
			assert.Equal(t, 86, occurrences[0].TaskID)
		}
	})
}

func Test_SomaticCNV_GetOccurrences_AscnBlockReturnedWhenRequested(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		sqon := &types.Sqon{
			Content: types.SqonArray{
				{Op: "in", Content: types.LeafContent{Field: "name", Value: []interface{}{"SCNV1"}}},
			},
			Op: "and",
		}
		query, err := types.NewOccurrenceListQueryFromSqon(SomaticCnvQueryConfigForTest, allSomaticCnvFields, sqon, nil, nil)
		assert.NoError(t, err)
		occurrences, err := repo.GetOccurrences(t.Context(), 71, 74, 85, query)
		assert.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			occ := occurrences[0]
			if assert.NotNil(t, occ.CN) {
				assert.Equal(t, 3, *occ.CN)
			}
			if assert.NotNil(t, occ.MCN) {
				assert.Equal(t, 1, *occ.MCN)
			}
			if assert.NotNil(t, occ.MAF) {
				assert.InDelta(t, 0.42, *occ.MAF, 0.001)
			}
			if assert.NotNil(t, occ.ASCNAS) {
				assert.Equal(t, 2, *occ.ASCNAS)
			}
		}
	})
}

// DRAGEN 3.10.8 emits no ASCN block at all, so an all-NULL row must round-trip as nil rather
// than as zero values.
func Test_SomaticCNV_GetOccurrences_AscnBlockAllNull(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		sqon := &types.Sqon{
			Content: types.SqonArray{
				{Op: "in", Content: types.LeafContent{Field: "name", Value: []interface{}{"SCNV3"}}},
			},
			Op: "and",
		}
		query, err := types.NewOccurrenceListQueryFromSqon(SomaticCnvQueryConfigForTest, allSomaticCnvFields, sqon, nil, nil)
		assert.NoError(t, err)
		occurrences, err := repo.GetOccurrences(t.Context(), 71, 74, 85, query)
		assert.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			occ := occurrences[0]
			assert.Equal(t, "GAINLOH", occ.Type)
			assert.Nil(t, occ.CN)
			assert.Nil(t, occ.CNF)
			assert.Nil(t, occ.CNQ)
			assert.Nil(t, occ.MCN)
			assert.Nil(t, occ.MCNF)
			assert.Nil(t, occ.MCNQ)
			assert.Nil(t, occ.MAF)
			assert.Nil(t, occ.SD)
			assert.Nil(t, occ.ASCNAS)
		}
	})
}

// The ASCN block is deliberately out of the default field set: a client that asks for nothing
// extra must not pay for it.
func Test_SomaticCNV_GetOccurrences_DefaultFieldsExcludeAscnBlock(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewOccurrenceListQueryFromSqon(types.SomaticCNVOccurrencesQueryConfig, nil, nil, nil, nil)
		assert.NoError(t, err)
		occurrences, err := repo.GetOccurrences(t.Context(), 71, 74, 85, query)
		assert.NoError(t, err)
		if assert.Len(t, occurrences, 3) {
			for _, occ := range occurrences {
				assert.Nilf(t, occ.CN, "cn must not be selected by default, got %v", occ.CN)
				assert.Nilf(t, occ.MAF, "maf must not be selected by default, got %v", occ.MAF)
				assert.Nilf(t, occ.ASCNAS, "ascn_as must not be selected by default, got %v", occ.ASCNAS)
				assert.NotEmpty(t, occ.Type)
			}
		}
	})
}

func Test_SomaticCNV_GetOccurrences_NbSnv(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewOccurrenceListQueryFromSqon(SomaticCnvQueryConfigForTest, allSomaticCnvFields, nil, nil, nil)
		assert.NoError(t, err)

		occurrences, err := repo.GetOccurrences(t.Context(), 71, 74, 85, query)
		assert.NoError(t, err)
		byName := map[string]int{}
		for _, occ := range occurrences {
			byName[occ.Name] = occ.NbSNV
		}
		assert.Equal(t, 0, byName["SCNV1"], "nb_snv NULL in DB must read 0")
		assert.Equal(t, 3, byName["SCNV2"])
		assert.Equal(t, 1, byName["SCNV3"])
	})
}

func Test_SomaticCNV_GetOccurrences_HasNote_False_When_Note_Is_Deleted(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		notesRepo := postgres.NewOccurrenceNotesRepository(database.PostgresDB{DB: env.Postgres})

		sqon := &types.Sqon{
			Content: types.SqonArray{
				{Op: "in", Content: types.LeafContent{Field: "name", Value: []interface{}{"SCNV1"}}},
			},
			Op: "and",
		}
		query, err := types.NewOccurrenceListQueryFromSqon(SomaticCnvQueryConfigForTest, allSomaticCnvFields, sqon, nil, nil)
		assert.NoError(t, err)

		note, err := notesRepo.Create(t.Context(), types.OccurrenceNote{
			CaseID:       71,
			SeqID:        74,
			TaskID:       85,
			OccurrenceID: "1",
			UserID:       "11111111-1111-1111-1111-111111111111",
			UserName:     "Test User",
			TenantCode:   types.DefaultTenantCode,
			Content:      "Test note",
		})
		assert.NoError(t, err)

		occurrences, err := repo.GetOccurrences(t.Context(), 71, 74, 85, query)
		assert.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			assert.True(t, occurrences[0].HasNote)
		}

		err = notesRepo.Delete(t.Context(), note.ID)
		assert.NoError(t, err)

		occurrences, err = repo.GetOccurrences(t.Context(), 71, 74, 85, query)
		assert.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			assert.False(t, occurrences[0].HasNote)
		}
	})
}

func Test_SomaticCNV_GetOccurrences_QualityFilter(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})

		sqon := &types.Sqon{
			Content: types.SqonArray{
				{Op: ">", Content: types.LeafContent{Field: "quality", Value: []interface{}{0.9}}},
			},
			Op: "and",
		}

		query, err := types.NewOccurrenceListQueryFromSqon(SomaticCnvQueryConfigForTest, allSomaticCnvFields, sqon, nil, nil)
		assert.NoError(t, err)
		occurrences, err := repo.GetOccurrences(t.Context(), 71, 74, 85, query)
		assert.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			assert.Equal(t, "SCNV1", occurrences[0].Name)
		}
	})
}

func Test_SomaticCNV_GetOccurrences_PaginationAndSorting(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})

		sortedBody := []types.SortBody{{Field: "length", Order: "desc"}}

		query, err := types.NewOccurrenceListQueryFromSqon(SomaticCnvQueryConfigForTest, allSomaticCnvFields, nil, &types.Pagination{Limit: 1, Offset: 0}, sortedBody)
		assert.NoError(t, err)
		occurrences, err := repo.GetOccurrences(t.Context(), 71, 74, 85, query)
		assert.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			assert.Equal(t, "SCNV2", occurrences[0].Name, "longest segment sorts first")
		}

		query, err = types.NewOccurrenceListQueryFromSqon(SomaticCnvQueryConfigForTest, allSomaticCnvFields, nil, &types.Pagination{Limit: 2, Offset: 1}, sortedBody)
		assert.NoError(t, err)
		occurrences, err = repo.GetOccurrences(t.Context(), 71, 74, 85, query)
		assert.NoError(t, err)
		assert.Len(t, occurrences, 2)
	})
}

func Test_SomaticCNV_CountOccurrences(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewOccurrenceListQueryFromSqon(SomaticCnvQueryConfigForTest, allSomaticCnvFields, nil, nil, nil)
		assert.NoError(t, err)
		count, err := repo.CountOccurrences(t.Context(), 71, 74, 85, query)
		assert.NoError(t, err)
		assert.Equal(t, int64(3), count.Count)
		assert.Equal(t, int64(3), count.FilteredCount)
	})
}

func Test_SomaticCNV_CountOccurrences_With_Filtering(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})

		sqon := &types.Sqon{
			Content: types.SqonArray{
				{Op: "in", Content: types.LeafContent{Field: "type", Value: []interface{}{"CNLOH", "GAINLOH"}}},
			},
			Op: "and",
		}

		query, err := types.NewOccurrenceListQueryFromSqon(SomaticCnvQueryConfigForTest, allSomaticCnvFields, sqon, nil, nil)
		assert.NoError(t, err)
		count, err := repo.CountOccurrences(t.Context(), 71, 74, 85, query)
		assert.NoError(t, err)
		assert.Equal(t, int64(2), count.Count)
	})
}

// The LOH values are somatic-only: germline CNV only ever stores GAIN and LOSS.
func Test_SomaticCNV_AggregateOccurrences_ByType_ReturnsLohBuckets(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewAggregationQueryFromSqon("type", nil, SomaticCnvQueryConfigForTest.AllFields)
		assert.NoError(t, err)
		aggregate, err := repo.AggregateOccurrences(t.Context(), 71, 74, 85, query)
		assert.NoError(t, err)
		if assert.Len(t, aggregate, 3) {
			assert.Equal(t, "CNLOH", aggregate[0].Bucket)
			assert.EqualValues(t, 1, aggregate[0].Count)
			assert.Equal(t, "GAIN", aggregate[1].Bucket)
			assert.EqualValues(t, 1, aggregate[1].Count)
			assert.Equal(t, "GAINLOH", aggregate[2].Bucket)
			assert.EqualValues(t, 1, aggregate[2].Count)
		}
	})
}

func Test_SomaticCNV_AggregateOccurrences_ByCn(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewAggregationQueryFromSqon("cn", nil, SomaticCnvQueryConfigForTest.AllFields)
		require.NoError(t, err)

		aggregate, err := repo.AggregateOccurrences(t.Context(), 71, 74, 85, query)

		require.NoError(t, err)
		buckets := map[string]int64{}
		for _, a := range aggregate {
			buckets[a.Bucket] = a.Count
		}
		assert.Equal(t, map[string]int64{"2": 1, "3-4": 1}, buckets)
	})
}

func Test_SomaticCNV_GetStatisticsOccurrences_Length(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewStatisticsQueryFromSqon("length", nil, types.SomaticCNVOccurrencesFields)
		assert.NoError(t, err)
		statistics, err := repo.GetStatisticsOccurrences(t.Context(), 71, 74, 85, query)
		assert.NoError(t, err)
		assert.EqualValues(t, 500, statistics.Min)
		assert.EqualValues(t, 1500, statistics.Max)
		assert.EqualValues(t, types.IntegerType, statistics.Type)
	})
}

// /statistics is how a client gets a range for an ASCN column, since none of them are aggregable.
func Test_SomaticCNV_GetStatisticsOccurrences_Maf(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewStatisticsQueryFromSqon("maf", nil, types.SomaticCNVOccurrencesFields)
		assert.NoError(t, err)
		statistics, err := repo.GetStatisticsOccurrences(t.Context(), 71, 74, 85, query)
		assert.NoError(t, err)
		assert.InDelta(t, 0, statistics.Min, 0.001)
		assert.InDelta(t, 0.42, statistics.Max, 0.001)
		assert.EqualValues(t, types.DecimalType, statistics.Type)
	})
}

func Test_SomaticCNV_GetStatisticsOccurrences_Pe(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewStatisticsQueryFromSqon("pe", nil, types.SomaticCNVOccurrencesFields)
		assert.NoError(t, err)
		statistics, err := repo.GetStatisticsOccurrences(t.Context(), 71, 74, 85, query)
		assert.NoError(t, err)
		assert.EqualValues(t, 1, statistics.Min)
		assert.EqualValues(t, 5, statistics.Max)
		assert.EqualValues(t, types.IntegerType, statistics.Type)
	})
}

func Test_SomaticCNV_GetOccurrences_PanelFilter(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})

		sqon := &types.Sqon{
			Content: types.SqonArray{
				{Op: "in", Content: types.LeafContent{Field: "omim_gene_panel", Value: []interface{}{"panel1", "panel2"}}},
			},
			Op: "and",
		}

		query, err := types.NewOccurrenceListQueryFromSqon(SomaticCnvQueryConfigForTest, allSomaticCnvFields, sqon, nil, nil)
		assert.NoError(t, err)
		occurrences, err := repo.GetOccurrences(t.Context(), 1, 1, 1, query)
		assert.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			assert.Equal(t, 1, occurrences[0].SeqID)
			assert.Equal(t, 1, occurrences[0].TaskID)
			assert.Equal(t, "SCNV1", occurrences[0].Name)
		}
	})
}

func Test_SomaticCNV_CountOccurrences_PanelFilter(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})

		sqon := &types.Sqon{
			Content: types.SqonArray{
				{Op: "in", Content: types.LeafContent{Field: "omim_gene_panel", Value: []interface{}{"panel1", "panel2"}}},
			},
			Op: "and",
		}

		query, err := types.NewOccurrenceListQueryFromSqon(SomaticCnvQueryConfigForTest, allSomaticCnvFields, sqon, nil, nil)
		assert.NoError(t, err)
		count, err := repo.CountOccurrences(t.Context(), 1, 1, 1, query)
		assert.NoError(t, err)
		assert.Equal(t, int64(1), count.Count)
	})
}

func Test_SomaticCNV_AggregateOccurrences_Return_Expected_Aggregate_When_Agg_By_Gene_Panel(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewAggregationQueryFromSqon("omim_gene_panel", nil, SomaticCnvQueryConfigForTest.AllFields)
		assert.NoError(t, err)
		aggregate, err := repo.AggregateOccurrences(t.Context(), 1, 2, 2, query)
		assert.NoError(t, err)
		if assert.Len(t, aggregate, 4) {
			assert.EqualValues(t, 1, aggregate[0].Count)
			assert.Equal(t, "panel4", aggregate[0].Bucket)
			assert.EqualValues(t, 2, aggregate[1].Count)
			assert.Equal(t, "panel2", aggregate[1].Bucket)
			assert.EqualValues(t, 2, aggregate[2].Count)
			assert.Equal(t, "panel3", aggregate[2].Bucket)
			assert.EqualValues(t, 3, aggregate[3].Count)
			assert.Equal(t, "panel1", aggregate[3].Bucket)
		}
	})
}

func Test_SomaticCNV_AggregateOccurrences_Return_Expected_Aggregate_When_Agg_By_Cytoband(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewAggregationQueryFromSqon("cytoband", nil, SomaticCnvQueryConfigForTest.AllFields)
		assert.NoError(t, err)
		aggregate, err := repo.AggregateOccurrences(t.Context(), 1, 2, 2, query)
		assert.NoError(t, err)
		if assert.Len(t, aggregate, 2) {
			assert.EqualValues(t, 1, aggregate[0].Count)
			assert.Equal(t, "p2", aggregate[0].Bucket)
			assert.EqualValues(t, 2, aggregate[1].Count)
			assert.Equal(t, "p1", aggregate[1].Bucket)
		}
	})
}

// The `multiple` fixture attaches two tasks to the same tumoral seq 74, one per case: the
// repository must filter on task_id so neither case sees the other's segment.
func Test_SomaticCNV_GetOccurrences_TaskIdScopesToOwningCase(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "multiple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewOccurrenceListQueryFromSqon(SomaticCnvQueryConfigForTest, allSomaticCnvFields, nil, nil, nil)
		assert.NoError(t, err)

		case71Occurrences, err := repo.GetOccurrences(t.Context(), 71, 74, 74, query)
		assert.NoError(t, err)
		assert.ElementsMatch(t, []string{"SCNV1", "SCNV2"}, somaticCnvNames(case71Occurrences))

		case72Occurrences, err := repo.GetOccurrences(t.Context(), 72, 74, 202, query)
		assert.NoError(t, err)
		if assert.Len(t, case72Occurrences, 1) {
			assert.Equal(t, "SCNV_SHARED", case72Occurrences[0].Name)
		}
	})
}

func Test_SomaticCNV_GetGenesOverlap(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		overlaps, err := repo.GetGenesOverlap(t.Context(), 71, 74, 85, 1)
		if assert.NoError(t, err) {
			if assert.Len(t, overlaps, 3) {
				fullGeneOverlap := overlaps[0]
				assert.Equal(t, "TSPAN6", fullGeneOverlap.Symbol)
				assert.EqualValues(t, 200, fullGeneOverlap.GeneLength)
				assert.EqualValues(t, 200, fullGeneOverlap.NbOverlapBases)
				assert.EqualValues(t, 40, fullGeneOverlap.OverlappingCNVPercent)
				assert.EqualValues(t, 100, fullGeneOverlap.OverlappingGenePercent)
				assert.EqualValues(t, "full_gene", fullGeneOverlap.OverlapType)
				assert.EqualValues(t, 1, fullGeneOverlap.NbExons, "the exon of its other transcript is not counted")
				assert.EqualValues(t, "NM_003270.4", *fullGeneOverlap.RefseqTranscriptId)
				assert.EqualValues(t, "ENSG00000000003", fullGeneOverlap.GeneId)
				assert.EqualValues(t, types.JsonArray[string]{"p1.1"}, fullGeneOverlap.Cytoband)

				partialGeneOverlap := overlaps[1]
				assert.Equal(t, "DPM1", partialGeneOverlap.Symbol)
				assert.EqualValues(t, 1, partialGeneOverlap.NbExons, "counted on the canonical transcript without MANE Select")
				assert.Nil(t, partialGeneOverlap.RefseqTranscriptId)

				fullCnvOverlap := overlaps[2]
				assert.Equal(t, "TNMD", fullCnvOverlap.Symbol)
				assert.EqualValues(t, 2, fullCnvOverlap.NbExons, "the exon of its other transcript is not counted")
				assert.EqualValues(t, "NM_022144.3", *fullCnvOverlap.RefseqTranscriptId)
			}
		}
	})
}

func Test_SomaticCNV_GetOccurrences_WithNote_Keeps_Only_Occurrences_Having_A_Note(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "multiple", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		notesRepo := postgres.NewOccurrenceNotesRepository(database.PostgresDB{DB: env.Postgres})

		_, err := notesRepo.Create(t.Context(), types.OccurrenceNote{
			CaseID:       2,
			SeqID:        74,
			TaskID:       74,
			OccurrenceID: "1",
			UserID:       "11111111-1111-1111-1111-111111111111",
			UserName:     "Test User",
			TenantCode:   types.DefaultTenantCode,
			Content:      "Test note",
		})
		assert.NoError(t, err)

		query, err := types.NewOccurrenceListQueryFromSqon(SomaticCnvQueryConfigForTest, allSomaticCnvFields, nil, nil, nil)
		assert.NoError(t, err)
		occurrences, err := repo.GetOccurrences(t.Context(), 2, 74, 74, query)
		assert.NoError(t, err)
		assert.Len(t, occurrences, 2)

		queryWithNote, err := types.NewOccurrenceListQueryFromSqon(SomaticCnvQueryConfigForTest, allSomaticCnvFields, nil, nil, nil, types.WithNoteFilter(true))
		assert.NoError(t, err)
		occurrences, err = repo.GetOccurrences(t.Context(), 2, 74, 74, queryWithNote)
		assert.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			assert.Equal(t, "SCNV1", occurrences[0].Name)
			assert.True(t, occurrences[0].HasNote)
		}
	})
}

func Test_SomaticCNV_CountOccurrences_WithNote_Counts_Only_Occurrences_Having_A_Note(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "multiple", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		notesRepo := postgres.NewOccurrenceNotesRepository(database.PostgresDB{DB: env.Postgres})

		_, err := notesRepo.Create(t.Context(), types.OccurrenceNote{
			CaseID:       2,
			SeqID:        74,
			TaskID:       74,
			OccurrenceID: "1",
			UserID:       "11111111-1111-1111-1111-111111111111",
			UserName:     "Test User",
			TenantCode:   types.DefaultTenantCode,
			Content:      "Test note",
		})
		assert.NoError(t, err)

		query, err := types.NewOccurrenceCountQueryFromSqon(nil, types.SomaticCNVOccurrencesFields)
		assert.NoError(t, err)
		count, err := repo.CountOccurrences(t.Context(), 2, 74, 74, query)
		assert.NoError(t, err)
		assert.EqualValues(t, 2, count.Count)

		queryWithNote, err := types.NewOccurrenceCountQueryFromSqon(nil, types.SomaticCNVOccurrencesFields, types.WithNoteFilter(true))
		assert.NoError(t, err)
		count, err = repo.CountOccurrences(t.Context(), 2, 74, 74, queryWithNote)
		assert.NoError(t, err)
		assert.EqualValues(t, 1, count.FilteredCount)
		assert.EqualValues(t, 2, count.Count)
	})
}

func Test_SomaticCNV_CountOccurrences_WithFlag_Counts_Only_Occurrences_Flagged_With_A_Listed_Type(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "multiple", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		flagsRepo := postgres.NewOccurrenceFlagsRepository(database.PostgresDB{DB: env.Postgres})

		_, err := flagsRepo.Upsert(t.Context(), types.OccurrenceFlag{
			CaseID:       2,
			SeqID:        74,
			TaskID:       74,
			OccurrenceID: "1",
			FlagType:     types.OccurrenceFlagTypeFlag,
			TenantCode:   types.DefaultTenantCode,
		})
		assert.NoError(t, err)

		baseline, err := types.NewOccurrenceCountQueryFromSqon(nil, types.SomaticCNVOccurrencesFields)
		assert.NoError(t, err)
		count, err := repo.CountOccurrences(t.Context(), 2, 74, 74, baseline)
		assert.NoError(t, err)
		assert.EqualValues(t, 2, count.Count)

		flagged, err := types.NewOccurrenceCountQueryFromSqon(nil, types.SomaticCNVOccurrencesFields, types.WithFlagFilter([]types.OccurrenceFlagType{types.OccurrenceFlagTypeFlag}))
		assert.NoError(t, err)
		count, err = repo.CountOccurrences(t.Context(), 2, 74, 74, flagged)
		assert.NoError(t, err)
		assert.EqualValues(t, 1, count.FilteredCount)
		assert.EqualValues(t, 2, count.Count)
	})
}

func listSomaticCNVNamesMatching(t *testing.T, env *testutils.Env, sqon *types.Sqon) []string {
	t.Helper()
	repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
	sort := []types.SortBody{{Field: "name", Order: "asc"}}
	query, err := types.NewOccurrenceListQueryFromSqon(SomaticCnvQueryConfigForTest, allSomaticCnvFields, sqon, nil, sort)
	require.NoError(t, err)
	occurrences, err := repo.GetOccurrences(t.Context(), 1, 2, 2, query)
	require.NoError(t, err)
	return sliceutils.Map(occurrences, func(o SomaticCNVOccurrence, _ int, _ []SomaticCNVOccurrence) string {
		return o.Name
	})
}

func Test_SomaticCNV_GetOccurrences_Return_Occurrences_Matching_Tenant_Gene_Panel(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		sqon := &types.Sqon{Op: "in", Content: types.LeafContent{Field: "tenant_gene_panel", Value: []interface{}{"EPILEP"}}}
		assert.Equal(t, []string{"SCNV3", "SCNV4"}, listSomaticCNVNamesMatching(t, env, sqon))
	})
}

func Test_SomaticCNV_GetOccurrences_Return_Occurrences_Matching_Multiple_Tenant_Gene_Panels(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		sqon := &types.Sqon{Op: "in", Content: types.LeafContent{Field: "tenant_gene_panel", Value: []interface{}{"EPILEP", "ONCO"}}}
		// SCNV4 overlaps BRAF and TP53, both in ONCO and BRAF also in EPILEP: it is listed once.
		assert.Equal(t, []string{"SCNV3", "SCNV4", "SCNV5"}, listSomaticCNVNamesMatching(t, env, sqon))
	})
}

func Test_SomaticCNV_GetOccurrences_Return_Empty_List_When_Unknown_Tenant_Gene_Panel(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		sqon := &types.Sqon{Op: "in", Content: types.LeafContent{Field: "tenant_gene_panel", Value: []interface{}{"UNKNOWN"}}}
		assert.Empty(t, listSomaticCNVNamesMatching(t, env, sqon))
	})
}

func Test_SomaticCNV_CountOccurrences_Count_Each_Occurrence_Once_When_Matching_Tenant_Gene_Panel(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		sqon := &types.Sqon{Op: "in", Content: types.LeafContent{Field: "tenant_gene_panel", Value: []interface{}{"ONCO"}}}
		query, err := types.NewOccurrenceCountQueryFromSqon(sqon, types.SomaticCNVOccurrencesFields)
		require.NoError(t, err)
		count, err := repo.CountOccurrences(t.Context(), 1, 2, 2, query)
		require.NoError(t, err)
		// SCNV4 overlaps two ONCO genes (BRAF, TP53) and is counted once.
		assert.EqualValues(t, 3, count.Count)
	})
}

func Test_SomaticCNV_AggregateOccurrences_Return_Only_Tenant_Gene_Panels_With_Hits(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewAggregationQueryFromSqon("tenant_gene_panel", nil, types.SomaticCNVOccurrencesFields)
		require.NoError(t, err)
		aggregate, err := repo.AggregateOccurrences(t.Context(), 1, 2, 2, query)
		require.NoError(t, err)
		// CARDIO (MYH7) overlaps no CNV of the case, so it is not a bucket. SCNV4 counts once in ONCO.
		assert.Equal(t, []Aggregation{{Bucket: "EPILEP", Label: "Epilepsy", Count: 2}, {Bucket: "ONCO", Label: "Oncology", Count: 3}}, aggregate)
	})
}

func Test_SomaticCNV_GetGenesOverlap_Return_Tenant_Gene_Panels_Of_Each_Gene(t *testing.T) {
	// Need must match Test_SNVOccurrences_TenantIsolation_Executes exactly: the multi-tenant loader
	// builds globally named databases, so a different Need recreates them under the other tests.
	testutils.RunTest(t, testutils.Need{
		Starrocks:        "simple",
		Tenants:          []string{"tenant1", "tenant2"},
		TenantKeyColumns: []string{"seq_id"},
	},
		func(t *testing.T, env *testutils.Env) {
			repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
			overlaps, err := repo.GetGenesOverlap(env.TenantCtx("tenant1"), 71, 74, 85, 1)
			require.NoError(t, err)
			panelsBySymbol := map[string]types.JsonArray[string]{}
			for _, overlap := range overlaps {
				panelsBySymbol[overlap.Symbol] = overlap.TenantGenePanels
			}
			// One row per gene: a gene in two panels is not duplicated.
			assert.Len(t, overlaps, 3)
			assert.Equal(t, map[string]types.JsonArray[string]{
				"TSPAN6": {"Epilepsy", "Oncology"},
				"DPM1":   {"Oncology"},
				"TNMD":   {},
			}, panelsBySymbol)
		})
}

// In the simple fixture, seq 74 / task 85 holds SCNV1 (somatic_pf_to_wgs 0.2), SCNV2 (0.6) and SCNV3, which has no
// frequency row.
func listSomaticCNVNamesWithFrequencyQuery(t *testing.T, env *testutils.Env, sqon *types.Sqon, sort []types.SortBody) []string {
	repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
	query, err := types.NewOccurrenceListQueryFromSqon(SomaticCnvQueryConfigForTest, nil, sqon, nil, sort)
	require.NoError(t, err)
	occurrences, err := repo.GetOccurrences(t.Context(), 71, 74, 85, query)
	require.NoError(t, err)
	return sliceutils.Map(occurrences, func(o SomaticCNVOccurrence, _ int, _ []SomaticCNVOccurrence) string { return o.Name })
}

func Test_SomaticCNV_GetOccurrences_Return_Frequencies_When_Selected(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		selected := []string{"somatic_pc_to_wgs", "somatic_pn_to_wgs", "somatic_pf_to_wgs", "somatic_pn_to_wxs", "somatic_pf_to_wxs"}
		query, err := types.NewOccurrenceListQueryFromSqon(SomaticCnvQueryConfigForTest, selected, nil, nil, nil)
		require.NoError(t, err)
		occurrences, err := repo.GetOccurrences(t.Context(), 71, 74, 85, query)
		require.NoError(t, err)
		require.Len(t, occurrences, 3)

		scnv2 := occurrences[1]
		assert.Equal(t, "SCNV2", scnv2.Name)
		assert.Equal(t, 6, *scnv2.SomaticPcToWgs)
		assert.Equal(t, 10, *scnv2.SomaticPnToWgs)
		assert.InDelta(t, 0.6, *scnv2.SomaticPfToWgs, 1e-9)
		assert.Equal(t, 0, *scnv2.SomaticPnToWxs)
		assert.Nil(t, scnv2.SomaticPfToWxs, "pf is NULL when the cohort is empty")

		scnv3 := occurrences[2]
		assert.Equal(t, "SCNV3", scnv3.Name)
		assert.Nil(t, scnv3.SomaticPfToWgs, "no frequency row")
	})
}

func Test_SomaticCNV_GetOccurrences_Sort_By_Frequency_Asc_Without_Selecting_It(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		names := listSomaticCNVNamesWithFrequencyQuery(t, env, nil, []types.SortBody{{Field: "somatic_pf_to_wgs", Order: "asc"}})
		assert.Equal(t, []string{"SCNV3", "SCNV1", "SCNV2"}, names, "NULL first in ascending order")
	})
}

func Test_SomaticCNV_GetOccurrences_Sort_By_Frequency_Desc_Without_Selecting_It(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		names := listSomaticCNVNamesWithFrequencyQuery(t, env, nil, []types.SortBody{{Field: "somatic_pf_to_wgs", Order: "desc"}})
		assert.Equal(t, []string{"SCNV2", "SCNV1", "SCNV3"}, names)
	})
}

func Test_SomaticCNV_GetOccurrences_Filter_By_Frequency(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		sqon := &types.Sqon{
			Content: types.SqonArray{{Op: ">=", Content: types.LeafContent{Field: "somatic_pf_to_wgs", Value: []interface{}{0.5}}}},
			Op:      "and",
		}
		assert.Equal(t, []string{"SCNV2"}, listSomaticCNVNamesWithFrequencyQuery(t, env, sqon, nil))
	})
}

func Test_SomaticCNV_CountOccurrences_Filter_By_Frequency(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		sqon := &types.Sqon{
			Content: types.SqonArray{{Op: "<", Content: types.LeafContent{Field: "somatic_pf_to_wgs", Value: []interface{}{0.5}}}},
			Op:      "and",
		}
		query, err := types.NewOccurrenceListQueryFromSqon(SomaticCnvQueryConfigForTest, nil, sqon, nil, nil)
		require.NoError(t, err)
		count, err := repo.CountOccurrences(t.Context(), 71, 74, 85, query)
		require.NoError(t, err)
		assert.Equal(t, int64(1), count.Count)
	})
}

func Test_SomaticCNV_GetStatisticsOccurrences_Frequency(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewStatisticsQueryFromSqon("somatic_pf_to_wgs", nil, types.SomaticCNVOccurrencesFields)
		require.NoError(t, err)
		statistics, err := repo.GetStatisticsOccurrences(t.Context(), 71, 74, 85, query)
		require.NoError(t, err)
		assert.EqualValues(t, 0.2, statistics.Min)
		assert.EqualValues(t, 0.6, statistics.Max)
		assert.EqualValues(t, types.DecimalType, statistics.Type)
	})
}

func listSomaticCNVNamesWithGnomad(t *testing.T, env *testutils.Env, sqon *types.Sqon, sort []types.SortBody) []string {
	repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
	query, err := types.NewOccurrenceListQueryFromSqon(SomaticCnvQueryConfigForTest, []string{"gnomad_af", "gnomad_ac"}, sqon, nil, sort)
	require.NoError(t, err)
	occurrences, err := repo.GetOccurrences(t.Context(), 71, 74, 85, query)
	require.NoError(t, err)
	return sliceutils.Map(occurrences, func(o types.SomaticCNVOccurrence, _ int, _ []types.SomaticCNVOccurrence) string { return o.Name })
}

// SCNV2 is a CNLOH: it matches no gnomAD SV call, so it keeps NULL in AF and AC and is left out of
// the sort assertions, which only pin the order of the two matched segments.
var somaticCNVWithGnomad = &types.Sqon{
	Content: types.SqonArray{{Op: "not-in", Content: types.LeafContent{Field: "name", Value: []interface{}{"SCNV2"}}}},
	Op:      "and",
}

func Test_SomaticCNV_GetOccurrences_Return_GnomadAF_And_AC(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewOccurrenceListQueryFromSqon(SomaticCnvQueryConfigForTest, []string{"gnomad_af", "gnomad_ac"}, nil, nil, []types.SortBody{{Field: "name", Order: "asc"}})
		require.NoError(t, err)
		occurrences, err := repo.GetOccurrences(t.Context(), 71, 74, 85, query)
		require.NoError(t, err)
		require.Len(t, occurrences, 3)

		assert.Equal(t, "SCNV1", occurrences[0].Name)
		if assert.NotNil(t, occurrences[0].GnomadAF) && assert.NotNil(t, occurrences[0].GnomadAC) {
			assert.InDelta(t, 0.02, *occurrences[0].GnomadAF, 1e-6)
			assert.Equal(t, 300, *occurrences[0].GnomadAC)
		}
		assert.Equal(t, "SCNV2", occurrences[1].Name)
		assert.Nil(t, occurrences[1].GnomadAF)
		assert.Nil(t, occurrences[1].GnomadAC)
		assert.Equal(t, "SCNV3", occurrences[2].Name)
		if assert.NotNil(t, occurrences[2].GnomadAF) && assert.NotNil(t, occurrences[2].GnomadAC) {
			assert.InDelta(t, 0.3, *occurrences[2].GnomadAF, 1e-6)
			assert.Equal(t, 4500, *occurrences[2].GnomadAC)
		}
	})
}

func Test_SomaticCNV_GetOccurrences_Sort_By_GnomadAC_Asc(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		names := listSomaticCNVNamesWithGnomad(t, env, somaticCNVWithGnomad, []types.SortBody{{Field: "gnomad_ac", Order: "asc"}})
		assert.Equal(t, []string{"SCNV1", "SCNV3"}, names)
	})
}

func Test_SomaticCNV_GetOccurrences_Sort_By_GnomadAC_Desc(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		names := listSomaticCNVNamesWithGnomad(t, env, somaticCNVWithGnomad, []types.SortBody{{Field: "gnomad_ac", Order: "desc"}})
		assert.Equal(t, []string{"SCNV3", "SCNV1"}, names)
	})
}

func Test_SomaticCNV_GetOccurrences_Sort_By_GnomadAF_Desc(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		names := listSomaticCNVNamesWithGnomad(t, env, somaticCNVWithGnomad, []types.SortBody{{Field: "gnomad_af", Order: "desc"}})
		assert.Equal(t, []string{"SCNV3", "SCNV1"}, names)
	})
}

func Test_SomaticCNV_GetOccurrences_Filter_By_GnomadAF(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		sqon := &types.Sqon{
			Content: types.SqonArray{{Op: ">", Content: types.LeafContent{Field: "gnomad_af", Value: []interface{}{0.1}}}},
			Op:      "and",
		}
		assert.Equal(t, []string{"SCNV3"}, listSomaticCNVNamesWithGnomad(t, env, sqon, nil))
	})
}

// SCNV2, with no gnomAD value, reads as 0 and is kept.
func Test_SomaticCNV_GetOccurrences_Filter_By_GnomadAC(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		sqon := &types.Sqon{
			Content: types.SqonArray{{Op: "<", Content: types.LeafContent{Field: "gnomad_ac", Value: []interface{}{1000}}}},
			Op:      "and",
		}
		assert.Equal(t, []string{"SCNV1", "SCNV2"}, listSomaticCNVNamesWithGnomad(t, env, sqon, nil))
	})
}

func Test_SomaticCNV_DefaultFields_Exclude_GnomadAF_And_AC(t *testing.T) {
	names := sliceutils.Map(types.SomaticCNVOccurrencesDefaultFields, func(f types.Field, _ int, _ []types.Field) string { return f.Name })
	assert.NotContains(t, names, "gnomad_af")
	assert.NotContains(t, names, "gnomad_ac")
}

func Test_SomaticCNV_ListTasks_CallingTaskWithRows_Listed(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})

		tasks, err := repo.ListTasks(t.Context(), 71, 74)

		// Task 85 also has rows on seq 74 but the type in use before RAD-396, so it stays out.
		require.NoError(t, err)
		require.Len(t, tasks, 1)
		assert.Equal(t, 76, tasks[0].ID)
		assert.Equal(t, types.AlignmentSomaticVariantCallingTaskTypeCode, tasks[0].TaskTypeCode)
		assert.Equal(t, "Genome Alignment and Somatic Variant Calling", tasks[0].TaskTypeName)
	})
}

func Test_SomaticCNV_ListTasks_CallingTaskWithNoRows_ReturnsEmpty(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewSomaticCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})

		// Task 75 is the calling task of seq 73 and has no CNV row.
		tasks, err := repo.ListTasks(t.Context(), 71, 73)

		require.NoError(t, err)
		assert.Empty(t, tasks)
	})
}
