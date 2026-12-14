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

var allGermlineCnvFields = sliceutils.Map(types.GermlineCNVOccurrencesFields, func(value types.Field, index int, slice []types.Field) string {
	return value.GetAlias()
})

var defaultGermlineCnvFieldsForTest = []types.Field{
	types.GermlineCNVNameField,
}

var GermlineCnvQueryConfigForTest = types.QueryConfig{
	AllFields:     types.GermlineCNVOccurrencesFields,
	DefaultFields: defaultGermlineCnvFieldsForTest,
	DefaultSort:   nil,
	IdField:       types.GermlineCNVNameField,
}

func Test_GermlineCNV_GetOccurrences(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, nil, nil, nil)
		assert.NoError(t, err)
		occurrences, err := repo.GetOccurrences(t.Context(), 1, 1, 1, query)
		assert.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			assert.Equal(t, 1, occurrences[0].SeqID)
			assert.Equal(t, 1, occurrences[0].TaskID)
			assert.False(t, occurrences[0].HasNote)
		}
	})
}

func Test_GermlineCNV_GetOccurrences_HasNote_False_When_Note_Is_Deleted(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		notesRepo := postgres.NewOccurrenceNotesRepository(database.PostgresDB{DB: env.Postgres})

		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, nil, nil, nil)
		assert.NoError(t, err)

		note, err := notesRepo.Create(t.Context(), types.OccurrenceNote{
			CaseID:       2,
			SeqID:        1,
			TaskID:       1,
			OccurrenceID: "1",
			UserID:       "11111111-1111-1111-1111-111111111111",
			UserName:     "Test User",
			TenantCode:   types.DefaultTenantCode,
			Content:      "Test note",
		})
		assert.NoError(t, err)

		occurrences, err := repo.GetOccurrences(t.Context(), 2, 1, 1, query)
		assert.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			assert.True(t, occurrences[0].HasNote)
		}

		err = notesRepo.Delete(t.Context(), note.ID)
		assert.NoError(t, err)

		occurrences, err = repo.GetOccurrences(t.Context(), 2, 1, 1, query)
		assert.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			assert.False(t, occurrences[0].HasNote)
		}
	})
}

func Test_GermlineCNV_GetOccurrences_QualityFilter(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "multiple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})

		sqon := &types.Sqon{
			Content: types.SqonArray{
				{Op: ">", Content: types.LeafContent{Field: "quality", Value: []interface{}{0.9}}},
			},
			Op: "and",
		}

		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, sqon, nil, nil)
		assert.NoError(t, err)
		occurrences, err := repo.GetOccurrences(t.Context(), 1, 1, 1, query)
		assert.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			assert.Equal(t, 1, occurrences[0].SeqID)
			assert.Equal(t, 1, occurrences[0].TaskID)
			assert.Equal(t, "CNV1", occurrences[0].Name)
		}
	})
}

func Test_GermlineCNV_GetOccurrences_PanelFilter(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})

		sqon := &types.Sqon{
			Content: types.SqonArray{
				{Op: "in", Content: types.LeafContent{Field: "omim_gene_panel", Value: []interface{}{"panel1", "panel2"}}},
			},
			Op: "and",
		}

		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, sqon, nil, nil)
		assert.NoError(t, err)
		occurrences, err := repo.GetOccurrences(t.Context(), 1, 1, 1, query)
		assert.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			assert.Equal(t, 1, occurrences[0].SeqID)
			assert.Equal(t, 1, occurrences[0].TaskID)
			assert.Equal(t, "CNV1", occurrences[0].Name)
		}
	})
}

func Test_GermlineCNV_GetOccurrences_PaginationAndSorting(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "multiple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})

		sortedBody := []types.SortBody{
			{
				Field: "sm",
				Order: "asc",
			},
		}

		pagination := &types.Pagination{
			Limit:  1,
			Offset: 0,
		}

		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, nil, pagination, sortedBody)
		assert.NoError(t, err)
		occurrences, err := repo.GetOccurrences(t.Context(), 1, 1, 1, query)
		assert.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			assert.Equal(t, 1, occurrences[0].SeqID)
			assert.Equal(t, 1, occurrences[0].TaskID)
			assert.Equal(t, "CNV2", occurrences[0].Name)
		}

		pagination = &types.Pagination{
			Limit:  1,
			Offset: 1,
		}

		query, err = types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, nil, pagination, sortedBody)
		assert.NoError(t, err)
		occurrences, err = repo.GetOccurrences(t.Context(), 1, 1, 1, query)
		assert.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			assert.Equal(t, 1, occurrences[0].SeqID)
			assert.Equal(t, 1, occurrences[0].TaskID)
			assert.Equal(t, "CNV1", occurrences[0].Name)
		}
	})
}

func Test_GermlineCNV_GetOccurrences_NbSnv(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, nil, nil, nil)
		assert.NoError(t, err)

		// CNV1: nb_snv NULL in DB -> expect 0
		occurrences, err := repo.GetOccurrences(t.Context(), 1, 1, 1, query)
		assert.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			assert.Equal(t, "CNV1", occurrences[0].Name)
			assert.Equal(t, 0, occurrences[0].NbSNV)
		}

		// CNV2: nb_snv = 0 in DB -> expect 0
		occurrences, err = repo.GetOccurrences(t.Context(), 1, 2, 2, query)
		assert.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			assert.Equal(t, "CNV2", occurrences[0].Name)
			assert.Equal(t, 0, occurrences[0].NbSNV)
		}

		// CNV3: nb_snv = 1 in DB -> expect 1
		occurrences, err = repo.GetOccurrences(t.Context(), 3, 7, 7, query)
		assert.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			assert.Equal(t, "CNV3", occurrences[0].Name)
			assert.Equal(t, 1, occurrences[0].NbSNV)
		}
	})
}

func Test_GermlineCNV_CountOccurrences(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "multiple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, nil, nil, nil)
		assert.NoError(t, err)
		count, err := repo.CountOccurrences(t.Context(), 1, 1, 1, query)
		assert.NoError(t, err)
		assert.Equal(t, int64(2), count.Count)
		assert.Equal(t, int64(2), count.FilteredCount)
	})
}

// Reproduces the cross-case leak scenario: the `multiple` fixture has two CNVs
// at seq_id=1 with different task_ids — task_id=1 for case 1's calling task,
// task_id=201 simulating a second case that reuses the same sequencing. The
// repository must filter on task_id so each case sees only its own CNV.
func Test_GermlineCNV_GetOccurrences_TaskIdScopesToOwningCase(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "multiple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, nil, nil, nil)
		assert.NoError(t, err)

		// Case 1 (task_id=1) sees its CNV1/CNV2 at seq_id=1, not the row
		// attached to task_id=201.
		case1Occurrences, err := repo.GetOccurrences(t.Context(), 1, 1, 1, query)
		assert.NoError(t, err)
		for _, occ := range case1Occurrences {
			assert.NotEqual(t, "CNV_SHARED", occ.Name, "task_id=1 query must not return case 2's CNV")
		}

		// Case 2 (task_id=201, reusing seq_id=1) sees only the task_id=201 row.
		case2Occurrences, err := repo.GetOccurrences(t.Context(), 2, 1, 201, query)
		assert.NoError(t, err)
		if assert.Len(t, case2Occurrences, 1) {
			assert.Equal(t, "CNV_SHARED", case2Occurrences[0].Name)
		}
	})
}

func Test_GermlineCNV_CountOccurrences_With_Filtering(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "multiple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})

		sqon := &types.Sqon{
			Content: types.SqonArray{
				{Op: ">", Content: types.LeafContent{Field: "quality", Value: []interface{}{0.9}}},
			},
			Op: "and",
		}

		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, sqon, nil, nil)
		assert.NoError(t, err)
		count, err := repo.CountOccurrences(t.Context(), 1, 1, 1, query)
		assert.NoError(t, err)
		assert.Equal(t, int64(1), count.Count)
	})
}

func Test_GermlineCNV_CountOccurrences_PanelFilter(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})

		sqon := &types.Sqon{
			Content: types.SqonArray{
				{Op: "in", Content: types.LeafContent{Field: "omim_gene_panel", Value: []interface{}{"panel1", "panel2"}}},
			},
			Op: "and",
		}

		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, sqon, nil, nil)
		assert.NoError(t, err)
		count, err := repo.CountOccurrences(t.Context(), 1, 1, 1, query)
		assert.NoError(t, err)
		assert.Equal(t, int64(1), count.Count)
	})
}

func Test_GermlineCNV_AggregateOccurrences_Return_Expected_Aggregate_When_Agg_By_Gene_Panel(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewAggregationQueryFromSqon("omim_gene_panel", nil, GermlineCnvQueryConfigForTest.AllFields)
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

func Test_GermlineCNV_AggregateOccurrences_Return_Expected_Aggregate_When_Agg_By_Cytoband(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewAggregationQueryFromSqon("cytoband", nil, GermlineCnvQueryConfigForTest.AllFields)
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

func Test_GermlineCNV_AggregateOccurrences_Return_Expected_Aggregate_When_Agg_By_Cytoband_Filter_By_Panel(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		sqon := &types.Sqon{
			Content: types.SqonArray{
				{Op: "in", Content: types.LeafContent{Field: "omim_gene_panel", Value: []interface{}{"panel4"}}},
			},
			Op: "and",
		}
		query, err := types.NewAggregationQueryFromSqon("cytoband", sqon, GermlineCnvQueryConfigForTest.AllFields)
		assert.NoError(t, err)
		aggregate, err := repo.AggregateOccurrences(t.Context(), 1, 2, 2, query)
		assert.NoError(t, err)
		if assert.Len(t, aggregate, 2) {
			assert.EqualValues(t, 1, aggregate[0].Count)
			assert.Equal(t, "p1", aggregate[0].Bucket)
			assert.EqualValues(t, 1, aggregate[1].Count)
			assert.Equal(t, "p2", aggregate[1].Bucket)

		}
	})
}

func Test_GermlineCNV_GetStatisticsOccurrences_Length(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewStatisticsQueryFromSqon("length", nil, types.GermlineCNVOccurrencesFields)
		assert.NoError(t, err)
		statistics, err := repo.GetStatisticsOccurrences(t.Context(), 1, 2, 2, query)
		assert.NoError(t, err)
		assert.EqualValues(t, 100, statistics.Min)
		assert.EqualValues(t, 300, statistics.Max)
		assert.EqualValues(t, types.IntegerType, statistics.Type)
	})
}

func Test_GermlineCNV_GetStatisticsOccurrences_Pe(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewStatisticsQueryFromSqon("pe", nil, types.GermlineCNVOccurrencesFields)
		assert.NoError(t, err)
		statistics, err := repo.GetStatisticsOccurrences(t.Context(), 1, 2, 2, query)
		assert.NoError(t, err)
		assert.EqualValues(t, 1, statistics.Min)
		assert.EqualValues(t, 18, statistics.Max)
		assert.EqualValues(t, types.IntegerType, statistics.Type)
	})
}

func Test_GermlineCNV_GetGenesOverlap(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		overlaps, err := repo.GetGenesOverlap(t.Context(), 1, 1, 1, 1)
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
				assert.Equal(t, "protein_coding", fullGeneOverlap.Biotype)
				assert.Equal(t, "-", fullGeneOverlap.Strand)
				assert.Empty(t, fullGeneOverlap.OmimInheritanceCode)

				partialGeneOverlap := overlaps[1]
				assert.Equal(t, "DPM1", partialGeneOverlap.Symbol)
				assert.EqualValues(t, 500, partialGeneOverlap.GeneLength)
				assert.EqualValues(t, 250, partialGeneOverlap.NbOverlapBases)
				assert.EqualValues(t, 50, partialGeneOverlap.OverlappingCNVPercent)
				assert.EqualValues(t, 50, partialGeneOverlap.OverlappingGenePercent)
				assert.EqualValues(t, "partial", partialGeneOverlap.OverlapType)
				assert.EqualValues(t, 1, partialGeneOverlap.NbExons, "counted on the canonical transcript without MANE Select")
				assert.Nil(t, partialGeneOverlap.RefseqTranscriptId)
				assert.EqualValues(t, "ENSG00000000419", partialGeneOverlap.GeneId)
				assert.EqualValues(t, types.JsonArray[string]{"p1.2"}, partialGeneOverlap.Cytoband)

				fullCnvOverlap := overlaps[2]
				assert.Equal(t, "TNMD", fullCnvOverlap.Symbol)
				assert.EqualValues(t, 10000, fullCnvOverlap.GeneLength)
				assert.EqualValues(t, 500, fullCnvOverlap.NbOverlapBases)
				assert.EqualValues(t, 100, fullCnvOverlap.OverlappingCNVPercent)
				assert.EqualValues(t, 5, fullCnvOverlap.OverlappingGenePercent)
				assert.EqualValues(t, "full_cnv", fullCnvOverlap.OverlapType)
				assert.Equal(t, []string{"AR", "XLR"}, fullCnvOverlap.OmimInheritanceCode)
				assert.Equal(t, ptr(float32(0.95)), fullCnvOverlap.GnomadPli)
				assert.Equal(t, ptr(float32(0.42)), fullCnvOverlap.GnomadLoeuf, "the LOEUF of its reference transcript, not the lowest of its transcripts")
				assert.EqualValues(t, 2, fullCnvOverlap.NbExons, "the exon of its other transcript is not counted")
				assert.EqualValues(t, "NM_022144.3", *fullCnvOverlap.RefseqTranscriptId)
				assert.EqualValues(t, "ENSG00000000005", fullCnvOverlap.GeneId)
				assert.ElementsMatch(t, types.JsonArray[string]{"p1.1", "p1.2"}, fullCnvOverlap.Cytoband)

			}
		}
	})
}

func Test_GermlineCNV_GetOccurrences_WithNote_Keeps_Only_Occurrences_Having_A_Note(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "multiple", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		notesRepo := postgres.NewOccurrenceNotesRepository(database.PostgresDB{DB: env.Postgres})

		_, err := notesRepo.Create(t.Context(), types.OccurrenceNote{
			CaseID:       2,
			SeqID:        1,
			TaskID:       1,
			OccurrenceID: "1",
			UserID:       "11111111-1111-1111-1111-111111111111",
			UserName:     "Test User",
			TenantCode:   types.DefaultTenantCode,
			Content:      "Test note",
		})
		assert.NoError(t, err)

		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, nil, nil, nil)
		assert.NoError(t, err)
		occurrences, err := repo.GetOccurrences(t.Context(), 2, 1, 1, query)
		assert.NoError(t, err)
		assert.Len(t, occurrences, 2)

		queryWithNote, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, nil, nil, nil, types.WithNoteFilter(true))
		assert.NoError(t, err)
		occurrences, err = repo.GetOccurrences(t.Context(), 2, 1, 1, queryWithNote)
		assert.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			assert.Equal(t, "CNV1", occurrences[0].Name)
			assert.True(t, occurrences[0].HasNote)
		}
	})
}

func Test_GermlineCNV_CountOccurrences_WithNote_Counts_Only_Occurrences_Having_A_Note(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "multiple", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		notesRepo := postgres.NewOccurrenceNotesRepository(database.PostgresDB{DB: env.Postgres})

		_, err := notesRepo.Create(t.Context(), types.OccurrenceNote{
			CaseID:       2,
			SeqID:        1,
			TaskID:       1,
			OccurrenceID: "1",
			UserID:       "11111111-1111-1111-1111-111111111111",
			UserName:     "Test User",
			TenantCode:   types.DefaultTenantCode,
			Content:      "Test note",
		})
		assert.NoError(t, err)

		query, err := types.NewOccurrenceCountQueryFromSqon(nil, types.GermlineCNVOccurrencesFields)
		assert.NoError(t, err)
		count, err := repo.CountOccurrences(t.Context(), 2, 1, 1, query)
		assert.NoError(t, err)
		assert.EqualValues(t, 2, count.Count)

		queryWithNote, err := types.NewOccurrenceCountQueryFromSqon(nil, types.GermlineCNVOccurrencesFields, types.WithNoteFilter(true))
		assert.NoError(t, err)
		count, err = repo.CountOccurrences(t.Context(), 2, 1, 1, queryWithNote)
		assert.NoError(t, err)
		assert.EqualValues(t, 1, count.FilteredCount)
		assert.EqualValues(t, 2, count.Count)
	})
}

func Test_GermlineCNV_GetOccurrences_WithFlag_Keeps_Only_Occurrences_Flagged_With_A_Listed_Type(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "multiple", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		flagsRepo := postgres.NewOccurrenceFlagsRepository(database.PostgresDB{DB: env.Postgres})

		_, err := flagsRepo.Upsert(t.Context(), types.OccurrenceFlag{
			CaseID:       2,
			SeqID:        1,
			TaskID:       1,
			OccurrenceID: "1",
			FlagType:     types.OccurrenceFlagTypePin,
			TenantCode:   types.DefaultTenantCode,
		})
		assert.NoError(t, err)

		pinned, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, nil, nil, nil, types.WithFlagFilter([]types.OccurrenceFlagType{types.OccurrenceFlagTypePin}))
		assert.NoError(t, err)
		occurrences, err := repo.GetOccurrences(t.Context(), 2, 1, 1, pinned)
		assert.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			assert.Equal(t, "CNV1", occurrences[0].Name)
			assert.Equal(t, types.OccurrenceFlagTypePin, occurrences[0].FlagType)
		}

		starred, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, nil, nil, nil, types.WithFlagFilter([]types.OccurrenceFlagType{types.OccurrenceFlagTypeStar}))
		assert.NoError(t, err)
		occurrences, err = repo.GetOccurrences(t.Context(), 2, 1, 1, starred)
		assert.NoError(t, err)
		assert.Empty(t, occurrences)
	})
}

func Test_GermlineCNV_CountOccurrences_WithFlag_Counts_Only_Occurrences_Flagged_With_A_Listed_Type(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "multiple", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		flagsRepo := postgres.NewOccurrenceFlagsRepository(database.PostgresDB{DB: env.Postgres})

		_, err := flagsRepo.Upsert(t.Context(), types.OccurrenceFlag{
			CaseID:       2,
			SeqID:        1,
			TaskID:       1,
			OccurrenceID: "1",
			FlagType:     types.OccurrenceFlagTypePin,
			TenantCode:   types.DefaultTenantCode,
		})
		assert.NoError(t, err)

		baseline, err := types.NewOccurrenceCountQueryFromSqon(nil, types.GermlineCNVOccurrencesFields)
		assert.NoError(t, err)
		count, err := repo.CountOccurrences(t.Context(), 2, 1, 1, baseline)
		assert.NoError(t, err)
		assert.EqualValues(t, 2, count.Count)

		pinned, err := types.NewOccurrenceCountQueryFromSqon(nil, types.GermlineCNVOccurrencesFields, types.WithFlagFilter([]types.OccurrenceFlagType{types.OccurrenceFlagTypePin}))
		assert.NoError(t, err)
		count, err = repo.CountOccurrences(t.Context(), 2, 1, 1, pinned)
		assert.NoError(t, err)
		assert.EqualValues(t, 1, count.FilteredCount)
		assert.EqualValues(t, 2, count.Count)
	})
}

func Test_GermlineCNV_GetOccurrences_NoteAndFlagFilters_Are_Ored(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "multiple", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		notesRepo := postgres.NewOccurrenceNotesRepository(database.PostgresDB{DB: env.Postgres})
		flagsRepo := postgres.NewOccurrenceFlagsRepository(database.PostgresDB{DB: env.Postgres})

		_, err := notesRepo.Create(t.Context(), types.OccurrenceNote{
			CaseID:       2,
			SeqID:        1,
			TaskID:       1,
			OccurrenceID: "1",
			UserID:       "11111111-1111-1111-1111-111111111111",
			UserName:     "Test User",
			TenantCode:   types.DefaultTenantCode,
			Content:      "Test note",
		})
		assert.NoError(t, err)

		_, err = flagsRepo.Upsert(t.Context(), types.OccurrenceFlag{
			CaseID:       2,
			SeqID:        1,
			TaskID:       1,
			OccurrenceID: "2",
			FlagType:     types.OccurrenceFlagTypeStar,
			TenantCode:   types.DefaultTenantCode,
		})
		assert.NoError(t, err)

		// No occurrence carries both, so an AND would keep none.
		notedOrStarred, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, nil, nil, nil, types.WithNoteFilter(true), types.WithFlagFilter([]types.OccurrenceFlagType{types.OccurrenceFlagTypeStar}))
		assert.NoError(t, err)
		occurrences, err := repo.GetOccurrences(t.Context(), 2, 1, 1, notedOrStarred)
		assert.NoError(t, err)
		assert.Len(t, occurrences, 2)

		count, err := types.NewOccurrenceCountQueryFromSqon(nil, types.GermlineCNVOccurrencesFields, types.WithNoteFilter(true), types.WithFlagFilter([]types.OccurrenceFlagType{types.OccurrenceFlagTypeStar}))
		assert.NoError(t, err)
		counted, err := repo.CountOccurrences(t.Context(), 2, 1, 1, count)
		assert.NoError(t, err)
		assert.EqualValues(t, 2, counted.FilteredCount)
		assert.EqualValues(t, 2, counted.Count)
	})
}

// A CNV occurrence can never carry an interpretation, so the filter must exclude every row rather
// than drop out of the disjunction and widen it.
func Test_GermlineCNV_GetOccurrences_WithInterpretation_Keeps_No_Occurrence(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "multiple", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})

		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, nil, nil, nil, types.WithInterpretationFilter(true))
		assert.NoError(t, err)
		occurrences, err := repo.GetOccurrences(t.Context(), 2, 1, 1, query)
		assert.NoError(t, err)
		assert.Empty(t, occurrences)

		count, err := types.NewOccurrenceCountQueryFromSqon(nil, types.GermlineCNVOccurrencesFields, types.WithInterpretationFilter(true))
		assert.NoError(t, err)
		counted, err := repo.CountOccurrences(t.Context(), 2, 1, 1, count)
		assert.NoError(t, err)
		assert.EqualValues(t, 0, counted.FilteredCount)
		assert.EqualValues(t, 2, counted.Count)
	})
}

func Test_GermlineCNV_GetOccurrences_WithInterpretation_Still_Keeps_Noted_Occurrences(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "multiple", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		notesRepo := postgres.NewOccurrenceNotesRepository(database.PostgresDB{DB: env.Postgres})

		_, err := notesRepo.Create(t.Context(), types.OccurrenceNote{
			CaseID:       2,
			SeqID:        1,
			TaskID:       1,
			OccurrenceID: "1",
			UserID:       "11111111-1111-1111-1111-111111111111",
			UserName:     "Test User",
			TenantCode:   types.DefaultTenantCode,
			Content:      "Test note",
		})
		assert.NoError(t, err)

		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, nil, nil, nil, types.WithNoteFilter(true), types.WithInterpretationFilter(true))
		assert.NoError(t, err)
		occurrences, err := repo.GetOccurrences(t.Context(), 2, 1, 1, query)
		assert.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			assert.Equal(t, "CNV1", occurrences[0].Name)
		}
	})
}

func listGermlineCNVNamesMatching(t *testing.T, env *testutils.Env, sqon *types.Sqon) []string {
	t.Helper()
	repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
	sort := []types.SortBody{{Field: "name", Order: "asc"}}
	query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, sqon, nil, sort)
	require.NoError(t, err)
	occurrences, err := repo.GetOccurrences(t.Context(), 1, 2, 2, query)
	require.NoError(t, err)
	return sliceutils.Map(occurrences, func(o GermlineCNVOccurrence, _ int, _ []GermlineCNVOccurrence) string {
		return o.Name
	})
}

func Test_GermlineCNV_GetOccurrences_Return_Occurrences_Matching_Tenant_Gene_Panel(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		sqon := &types.Sqon{Op: "in", Content: types.LeafContent{Field: "tenant_gene_panel", Value: []interface{}{"EPILEP"}}}
		assert.Equal(t, []string{"CNV3", "CNV4"}, listGermlineCNVNamesMatching(t, env, sqon))
	})
}

func Test_GermlineCNV_GetOccurrences_Return_Occurrences_Matching_Multiple_Tenant_Gene_Panels(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		sqon := &types.Sqon{Op: "in", Content: types.LeafContent{Field: "tenant_gene_panel", Value: []interface{}{"EPILEP", "ONCO"}}}
		// CNV4 overlaps BRAF and TP53, both in ONCO and BRAF also in EPILEP: it is listed once.
		assert.Equal(t, []string{"CNV3", "CNV4", "CNV5"}, listGermlineCNVNamesMatching(t, env, sqon))
	})
}

func Test_GermlineCNV_GetOccurrences_Return_Empty_List_When_Unknown_Tenant_Gene_Panel(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		sqon := &types.Sqon{Op: "in", Content: types.LeafContent{Field: "tenant_gene_panel", Value: []interface{}{"UNKNOWN"}}}
		assert.Empty(t, listGermlineCNVNamesMatching(t, env, sqon))
	})
}

func Test_GermlineCNV_CountOccurrences_Count_Each_Occurrence_Once_When_Matching_Tenant_Gene_Panel(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		sqon := &types.Sqon{Op: "in", Content: types.LeafContent{Field: "tenant_gene_panel", Value: []interface{}{"ONCO"}}}
		query, err := types.NewOccurrenceCountQueryFromSqon(sqon, types.GermlineCNVOccurrencesFields)
		require.NoError(t, err)
		count, err := repo.CountOccurrences(t.Context(), 1, 2, 2, query)
		require.NoError(t, err)
		// CNV4 overlaps two ONCO genes (BRAF, TP53) and is counted once.
		assert.EqualValues(t, 3, count.Count)
	})
}

func Test_GermlineCNV_AggregateOccurrences_Return_Only_Tenant_Gene_Panels_With_Hits(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewAggregationQueryFromSqon("tenant_gene_panel", nil, types.GermlineCNVOccurrencesFields)
		require.NoError(t, err)
		aggregate, err := repo.AggregateOccurrences(t.Context(), 1, 2, 2, query)
		require.NoError(t, err)
		// CARDIO (MYH7) overlaps no CNV of the case, so it is not a bucket. CNV4 counts once in ONCO.
		assert.Equal(t, []Aggregation{{Bucket: "EPILEP", Label: "Epilepsy", Count: 2}, {Bucket: "ONCO", Label: "Oncology", Count: 3}}, aggregate)
	})
}

func Test_GermlineCNV_GetGenesOverlap_Return_Tenant_Gene_Panels_Of_Each_Gene(t *testing.T) {
	// Need must match Test_SNVOccurrences_TenantIsolation_Executes exactly: the multi-tenant loader
	// builds globally named databases, so a different Need recreates them under the other tests.
	testutils.RunTest(t, testutils.Need{
		Starrocks:        "simple",
		Tenants:          []string{"tenant1", "tenant2"},
		TenantKeyColumns: []string{"seq_id"},
	},
		func(t *testing.T, env *testutils.Env) {
			repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
			overlaps, err := repo.GetGenesOverlap(env.TenantCtx("tenant1"), 1, 1, 1, 1)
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

			french, err := repo.GetGenesOverlap(types.ContextWithLocale(env.TenantCtx("tenant1"), types.LocaleFr), 1, 1, 1, 1)
			require.NoError(t, err)
			frenchPanelsBySymbol := map[string]types.JsonArray[string]{}
			for _, overlap := range french {
				frenchPanelsBySymbol[overlap.Symbol] = overlap.TenantGenePanels
			}
			// ONCO has no French name. Names sort by bytes, so É comes after O.
			assert.Equal(t, map[string]types.JsonArray[string]{
				"TSPAN6": {"Oncology", "Épilepsie"},
				"DPM1":   {"Oncology"},
				"TNMD":   {},
			}, frenchPanelsBySymbol)
		})
}

// In the gene_panels fixture, seq 2 / task 2 holds CNV3 (germline_pf_wgs 0.5), CNV4 (0.2) and CNV5, which has no
// frequency row.
func listGermlineCNVNamesWithFrequencyQuery(t *testing.T, env *testutils.Env, sqon *types.Sqon, sort []types.SortBody) []string {
	repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
	query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, nil, sqon, nil, sort)
	require.NoError(t, err)
	occurrences, err := repo.GetOccurrences(t.Context(), 1, 2, 2, query)
	require.NoError(t, err)
	return sliceutils.Map(occurrences, func(o GermlineCNVOccurrence, _ int, _ []GermlineCNVOccurrence) string { return o.Name })
}

func Test_GermlineCNV_GetOccurrences_Return_Frequencies_When_Selected(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		selected := []string{"germline_pc_wgs", "germline_pn_wgs", "germline_pf_wgs", "germline_pf_wgs_affected", "germline_pf_wxs_not_affected"}
		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, selected, nil, nil, nil)
		require.NoError(t, err)
		occurrences, err := repo.GetOccurrences(t.Context(), 1, 2, 2, query)
		require.NoError(t, err)
		require.Len(t, occurrences, 3)

		cnv3 := occurrences[0]
		assert.Equal(t, "CNV3", cnv3.Name)
		assert.Equal(t, 5, *cnv3.GermlinePcWgs)
		assert.Equal(t, 10, *cnv3.GermlinePnWgs)
		assert.InDelta(t, 0.5, *cnv3.GermlinePfWgs, 1e-9)
		assert.InDelta(t, 0.8333, *cnv3.GermlinePfWgsAffected, 1e-9)
		assert.Nil(t, cnv3.GermlinePfWxsNotAffected, "pf is NULL when the cohort is empty")

		cnv5 := occurrences[2]
		assert.Equal(t, "CNV5", cnv5.Name)
		assert.Nil(t, cnv5.GermlinePcWgs, "no frequency row")
		assert.Nil(t, cnv5.GermlinePfWgs, "no frequency row")
	})
}

func Test_GermlineCNV_GetOccurrences_Omit_Frequencies_When_Not_Selected(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, nil, nil, nil, nil)
		require.NoError(t, err)
		occurrences, err := repo.GetOccurrences(t.Context(), 1, 2, 2, query)
		require.NoError(t, err)
		require.Len(t, occurrences, 3)
		assert.Nil(t, occurrences[0].GermlinePfWgs)
	})
}

func Test_GermlineCNV_GetOccurrences_Sort_By_Frequency_Asc_Without_Selecting_It(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		names := listGermlineCNVNamesWithFrequencyQuery(t, env, nil, []types.SortBody{{Field: "germline_pf_wgs", Order: "asc"}})
		assert.Equal(t, []string{"CNV5", "CNV4", "CNV3"}, names, "NULL first in ascending order")
	})
}

func Test_GermlineCNV_GetOccurrences_Sort_By_Frequency_Desc_Without_Selecting_It(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		names := listGermlineCNVNamesWithFrequencyQuery(t, env, nil, []types.SortBody{{Field: "germline_pf_wgs", Order: "desc"}})
		assert.Equal(t, []string{"CNV3", "CNV4", "CNV5"}, names)
	})
}

func Test_GermlineCNV_GetOccurrences_Filter_By_Frequency(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		sqon := &types.Sqon{
			Content: types.SqonArray{{Op: ">=", Content: types.LeafContent{Field: "germline_pf_wgs", Value: []interface{}{0.3}}}},
			Op:      "and",
		}
		assert.Equal(t, []string{"CNV3"}, listGermlineCNVNamesWithFrequencyQuery(t, env, sqon, nil))
	})
}

func Test_GermlineCNV_CountOccurrences_Filter_By_Frequency(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		sqon := &types.Sqon{
			Content: types.SqonArray{{Op: "<", Content: types.LeafContent{Field: "germline_pf_wgs", Value: []interface{}{0.3}}}},
			Op:      "and",
		}
		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, nil, sqon, nil, nil)
		require.NoError(t, err)
		count, err := repo.CountOccurrences(t.Context(), 1, 2, 2, query)
		require.NoError(t, err)
		assert.Equal(t, int64(1), count.Count)
	})
}

func Test_GermlineCNV_GetStatisticsOccurrences_Frequency(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewStatisticsQueryFromSqon("germline_pf_wgs", nil, types.GermlineCNVOccurrencesFields)
		require.NoError(t, err)
		statistics, err := repo.GetStatisticsOccurrences(t.Context(), 1, 2, 2, query)
		require.NoError(t, err)
		assert.EqualValues(t, 0.2, statistics.Min)
		assert.EqualValues(t, 0.5, statistics.Max)
		assert.EqualValues(t, types.DecimalType, statistics.Type)
	})
}

func Test_GermlineCNV_GetOccurrences_Filter_By_Frequency_And_Panel(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		sqon := &types.Sqon{
			Content: types.SqonArray{
				{Op: "in", Content: types.LeafContent{Field: "omim_gene_panel", Value: []interface{}{"panel1", "panel2"}}},
				{Op: ">=", Content: types.LeafContent{Field: "germline_pf_wgs", Value: []interface{}{0.1}}},
			},
			Op: "and",
		}
		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, []string{"germline_pf_wgs"}, sqon, nil, nil)
		require.NoError(t, err)
		occurrences, err := repo.GetOccurrences(t.Context(), 1, 1, 1, query)
		require.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			assert.Equal(t, "CNV1", occurrences[0].Name)
			assert.InDelta(t, 0.1, *occurrences[0].GermlinePfWgs, 1e-9)
		}
	})
}

func listGermlineCNVNamesSortedBy(t *testing.T, env *testutils.Env, field string, order string) []string {
	repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
	query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, []string{field}, nil, nil, []types.SortBody{{Field: field, Order: order}})
	require.NoError(t, err)
	occurrences, err := repo.GetOccurrences(t.Context(), 1, 1, 1, query)
	require.NoError(t, err)
	return sliceutils.Map(occurrences, func(o types.GermlineCNVOccurrence, _ int, _ []types.GermlineCNVOccurrence) string { return o.Name })
}

func Test_GermlineCNV_GetOccurrences_Return_GnomadAF_And_AC(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "multiple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, []string{"gnomad_af", "gnomad_ac"}, nil, nil, []types.SortBody{{Field: "name", Order: "asc"}})
		require.NoError(t, err)
		occurrences, err := repo.GetOccurrences(t.Context(), 1, 1, 1, query)
		require.NoError(t, err)
		require.Len(t, occurrences, 2)

		assert.Equal(t, "CNV1", occurrences[0].Name)
		if assert.NotNil(t, occurrences[0].GnomadAF) && assert.NotNil(t, occurrences[0].GnomadAC) {
			assert.InDelta(t, 0.001, *occurrences[0].GnomadAF, 1e-6)
			assert.Equal(t, 15, *occurrences[0].GnomadAC)
		}
		assert.Equal(t, "CNV2", occurrences[1].Name)
		if assert.NotNil(t, occurrences[1].GnomadAF) && assert.NotNil(t, occurrences[1].GnomadAC) {
			assert.InDelta(t, 0.25, *occurrences[1].GnomadAF, 1e-6)
			assert.Equal(t, 3800, *occurrences[1].GnomadAC)
		}
	})
}

func Test_GermlineCNV_GetOccurrences_Sort_By_GnomadAC_Asc(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "multiple"}, func(t *testing.T, env *testutils.Env) {
		assert.Equal(t, []string{"CNV1", "CNV2"}, listGermlineCNVNamesSortedBy(t, env, "gnomad_ac", "asc"))
	})
}

func Test_GermlineCNV_GetOccurrences_Sort_By_GnomadAC_Desc(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "multiple"}, func(t *testing.T, env *testutils.Env) {
		assert.Equal(t, []string{"CNV2", "CNV1"}, listGermlineCNVNamesSortedBy(t, env, "gnomad_ac", "desc"))
	})
}

func Test_GermlineCNV_GetOccurrences_Sort_By_GnomadAF_Desc(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "multiple"}, func(t *testing.T, env *testutils.Env) {
		assert.Equal(t, []string{"CNV2", "CNV1"}, listGermlineCNVNamesSortedBy(t, env, "gnomad_af", "desc"))
	})
}

func Test_GermlineCNV_GetOccurrences_Filter_By_GnomadAF(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "multiple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		sqon := &types.Sqon{
			Content: types.SqonArray{{Op: ">", Content: types.LeafContent{Field: "gnomad_af", Value: []interface{}{0.1}}}},
			Op:      "and",
		}
		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, sqon, nil, nil)
		require.NoError(t, err)
		occurrences, err := repo.GetOccurrences(t.Context(), 1, 1, 1, query)
		require.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			assert.Equal(t, "CNV2", occurrences[0].Name)
		}
	})
}

func Test_GermlineCNV_GetOccurrences_Filter_By_GnomadAC(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "multiple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		sqon := &types.Sqon{
			Content: types.SqonArray{{Op: "<", Content: types.LeafContent{Field: "gnomad_ac", Value: []interface{}{100}}}},
			Op:      "and",
		}
		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, sqon, nil, nil)
		require.NoError(t, err)
		occurrences, err := repo.GetOccurrences(t.Context(), 1, 1, 1, query)
		require.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			assert.Equal(t, "CNV1", occurrences[0].Name)
		}
	})
}

// In the multiple fixture, seq 2 / task 2 holds CNV3 alone, with no gnomAD value.
func Test_GermlineCNV_Filter_GnomadAF_Below_Keeps_No_Value(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "multiple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		sqon := &types.Sqon{Op: "<", Content: types.LeafContent{Field: "gnomad_af", Value: []interface{}{0.01}}}
		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, sqon, nil, nil)
		require.NoError(t, err)
		occurrences, err := repo.GetOccurrences(t.Context(), 1, 2, 2, query)
		require.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			assert.Equal(t, "CNV3", occurrences[0].Name)
		}
		count, err := repo.CountOccurrences(t.Context(), 1, 2, 2, query)
		require.NoError(t, err)
		assert.Equal(t, int64(1), count.Count)
	})
}

func Test_GermlineCNV_DefaultFields_Exclude_GnomadAF_And_AC(t *testing.T) {
	names := sliceutils.Map(types.GermlineCNVOccurrencesDefaultFields, func(f types.Field, _ int, _ []types.Field) string { return f.Name })
	assert.NotContains(t, names, "gnomad_af")
	assert.NotContains(t, names, "gnomad_ac")
}

// The `simple` fixture holds the slivar set of seq 70 (case 70's proband) under CNV annotation task
// 86 (CNV1 de novo, CNV4 inherited from the mother), next to one DRAGEN row of alignment task 91020,
// a task the cases_tasks integration test inserts in Postgres. Alignment task 71 of seq 70 has no rows.
// Seq 71 (a parent) has one DRAGEN row under each of alignment tasks 72 and 91022, and none under 86.

func Test_GermlineCNV_GetOccurrences_SlivarSet_ReturnsInheritanceAndParentCalls(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		sort := []types.SortBody{{Field: "start", Order: "asc"}}
		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, nil, nil, sort)
		require.NoError(t, err)

		occurrences, err := repo.GetOccurrences(t.Context(), 70, 70, 86, query)

		require.NoError(t, err)
		require.Len(t, occurrences, 2)
		denovo := occurrences[0]
		assert.Equal(t, "CNV1", denovo.Name)
		assert.Equal(t, "denovo", denovo.TransmissionMode)
		assert.Equal(t, "DENOVO", denovo.ParentalOrigin)
		assert.Equal(t, types.JsonArray[int]{0, 0}, denovo.MotherCalls)
		assert.Equal(t, 2, *denovo.MotherCN)
		assert.Equal(t, 11, *denovo.MotherBC)
		assert.Equal(t, types.JsonArray[int]{0, 0}, denovo.MotherPE)
		assert.InDelta(t, 1.01, *denovo.MotherSM, 0.001)
		assert.Empty(t, denovo.MotherName)
		assert.Equal(t, types.JsonArray[int]{0, 1}, denovo.FatherPE)
		assert.Equal(t, 9, *denovo.FatherBC)

		maternal := occurrences[1]
		assert.Equal(t, "inherited_maternal", maternal.TransmissionMode)
		assert.Equal(t, "MOTHER", maternal.ParentalOrigin)
		assert.Equal(t, types.JsonArray[int]{0, 1}, maternal.MotherCalls)
		assert.Equal(t, 3, *maternal.MotherCN)
		assert.Equal(t, "CNV2", maternal.MotherName)
		assert.Equal(t, types.JsonArray[int]{0, 0}, maternal.FatherCalls)
		assert.Empty(t, maternal.FatherName)
	})
}

func Test_GermlineCNV_GetOccurrences_AlignmentSet_InheritanceFieldsEmpty(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, nil, nil, nil)
		require.NoError(t, err)

		occurrences, err := repo.GetOccurrences(t.Context(), 1, 1, 1, query)

		require.NoError(t, err)
		require.Len(t, occurrences, 1)
		o := occurrences[0]
		assert.Empty(t, o.TransmissionMode)
		assert.Empty(t, o.ParentalOrigin)
		assert.Nil(t, o.MotherCalls)
		assert.Nil(t, o.MotherCN)
		assert.Nil(t, o.MotherBC)
		assert.Nil(t, o.MotherPE)
		assert.Nil(t, o.MotherSM)
		assert.Empty(t, o.MotherName)
		assert.Nil(t, o.FatherCalls)
		assert.Nil(t, o.FatherCN)
		assert.Empty(t, o.FatherName)
	})
}

func Test_GermlineCNV_GetOccurrences_FilterByTransmissionMode(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		sqon := &types.Sqon{
			Content: types.SqonArray{{Op: "in", Content: types.LeafContent{Field: "transmission_mode", Value: []interface{}{"denovo"}}}},
			Op:      "and",
		}
		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, sqon, nil, nil)
		require.NoError(t, err)

		occurrences, err := repo.GetOccurrences(t.Context(), 70, 70, 86, query)

		require.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			assert.Equal(t, "CNV1", occurrences[0].Name)
		}
	})
}

func Test_GermlineCNV_CountOccurrences_FilterByParentalOrigin(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		sqon := &types.Sqon{
			Content: types.SqonArray{{Op: "in", Content: types.LeafContent{Field: "parental_origin", Value: []interface{}{"MOTHER"}}}},
			Op:      "and",
		}
		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, sqon, nil, nil)
		require.NoError(t, err)

		count, err := repo.CountOccurrences(t.Context(), 70, 70, 86, query)

		require.NoError(t, err)
		assert.Equal(t, int64(1), count.Count)
	})
}

func Test_GermlineCNV_GetOccurrences_FilterByParentalOrigin(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		sqon := &types.Sqon{
			Content: types.SqonArray{{Op: "in", Content: types.LeafContent{Field: "parental_origin", Value: []interface{}{"MOTHER"}}}},
			Op:      "and",
		}
		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, sqon, nil, nil)
		require.NoError(t, err)

		occurrences, err := repo.GetOccurrences(t.Context(), 70, 70, 86, query)

		require.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			assert.Equal(t, "CNV4", occurrences[0].Name)
		}
	})
}

func Test_GermlineCNV_CountOccurrences_FilterByTransmissionMode(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		sqon := &types.Sqon{
			Content: types.SqonArray{{Op: "in", Content: types.LeafContent{Field: "transmission_mode", Value: []interface{}{"denovo"}}}},
			Op:      "and",
		}
		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, sqon, nil, nil)
		require.NoError(t, err)

		count, err := repo.CountOccurrences(t.Context(), 70, 70, 86, query)

		require.NoError(t, err)
		assert.Equal(t, int64(1), count.Count)
	})
}

func Test_GermlineCNV_AggregateOccurrences_ByTransmissionMode(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewAggregationQueryFromSqon("transmission_mode", nil, GermlineCnvQueryConfigForTest.AllFields)
		require.NoError(t, err)

		aggregate, err := repo.AggregateOccurrences(t.Context(), 70, 70, 86, query)

		require.NoError(t, err)
		buckets := map[string]int64{}
		for _, a := range aggregate {
			buckets[a.Bucket] = a.Count
		}
		assert.Equal(t, map[string]int64{"denovo": 1, "inherited_maternal": 1}, buckets)
	})
}

// Task 92086 of seq 70 holds copy numbers 1, 4 and 6.
func Test_GermlineCNV_AggregateOccurrences_ByCn_FourAndMoreInOneBucket(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewAggregationQueryFromSqon("cn", nil, GermlineCnvQueryConfigForTest.AllFields)
		require.NoError(t, err)

		aggregate, err := repo.AggregateOccurrences(t.Context(), 70, 70, 92086, query)

		require.NoError(t, err)
		buckets := map[string]int64{}
		for _, a := range aggregate {
			buckets[a.Bucket] = a.Count
		}
		assert.Equal(t, map[string]int64{"1": 1, "4+": 2}, buckets)
	})
}

func Test_GermlineCNV_GetOccurrences_FilterByCnOpenBucket(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		sqon := &types.Sqon{
			Content: types.SqonArray{{Op: "in", Content: types.LeafContent{Field: "cn", Value: []interface{}{"4+"}}}},
			Op:      "and",
		}
		sort := []types.SortBody{{Field: "cn", Order: "asc"}}
		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, nil, sqon, nil, sort)
		require.NoError(t, err)

		occurrences, err := repo.GetOccurrences(t.Context(), 70, 70, 92086, query)

		require.NoError(t, err)
		names := sliceutils.Map(occurrences, func(o types.GermlineCNVOccurrence, _ int, _ []types.GermlineCNVOccurrence) string { return o.Name })
		assert.Equal(t, []string{"CNV10", "CNV11"}, names)
	})
}

func Test_GermlineCNV_AggregateOccurrences_ByParentalOrigin(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewAggregationQueryFromSqon("parental_origin", nil, GermlineCnvQueryConfigForTest.AllFields)
		require.NoError(t, err)

		aggregate, err := repo.AggregateOccurrences(t.Context(), 70, 70, 86, query)

		require.NoError(t, err)
		buckets := map[string]int64{}
		for _, a := range aggregate {
			buckets[a.Bucket] = a.Count
		}
		assert.Equal(t, map[string]int64{"DENOVO": 1, "MOTHER": 1}, buckets)
	})
}

func Test_GermlineCNV_GetOccurrences_SortByMotherCN(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		sort := []types.SortBody{{Field: "mother_cn", Order: "desc"}}
		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, nil, nil, sort)
		require.NoError(t, err)

		occurrences, err := repo.GetOccurrences(t.Context(), 70, 70, 86, query)

		require.NoError(t, err)
		require.Len(t, occurrences, 2)
		assert.Equal(t, "CNV4", occurrences[0].Name)
		assert.Equal(t, "CNV1", occurrences[1].Name)
	})
}

func germlineCNVTaskIDs(tasks []types.TaskOccurrenceType) []int {
	var ids []int
	for _, task := range tasks {
		ids = append(ids, task.ID)
	}
	return ids
}

func Test_GermlineCNV_ListTasks_ProbandSequencing_ReturnsCNVAnnotationTask(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})

		tasks, err := repo.ListTasks(t.Context(), 70, 70)

		require.NoError(t, err)
		require.Len(t, tasks, 1)
		assert.Equal(t, 86, tasks[0].ID)
		assert.Equal(t, types.RadiantGermlineCNVAnnotationTask, tasks[0].TaskTypeCode)
		assert.NotEmpty(t, tasks[0].TaskTypeName)
	})
}

func Test_GermlineCNV_ListTasks_ParentSequencing_ReturnsAlignmentTaskOnly(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})

		tasks, err := repo.ListTasks(t.Context(), 70, 71)

		require.NoError(t, err)
		assert.Equal(t, []int{72}, germlineCNVTaskIDs(tasks))
	})
}

func Test_GermlineCNV_ListTasks_CaseAgnosticTask_Listed(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})

		tasks, err := repo.ListTasks(t.Context(), 1, 1)

		require.NoError(t, err)
		assert.Equal(t, []int{1}, germlineCNVTaskIDs(tasks))
	})
}

func Test_GermlineCNV_ListTasks_SequencingWithNoRows_ReturnsEmpty(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})

		tasks, err := repo.ListTasks(t.Context(), 70, 72)

		require.NoError(t, err)
		assert.Empty(t, tasks)
	})
}

func Test_GermlineCNV_ListTasks_TaskOfOtherCase_NotListed(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})

		tasks, err := repo.ListTasks(t.Context(), 999, 70)

		require.NoError(t, err)
		assert.Empty(t, tasks)
	})
}

// In the `simple` fixture, CNV annotation task 86 of seq 70 carries the Exomiser result of its two slivar records
// (CNV1 rank 1 pathogenic, CNV4 rank 3 uncertain_significance). The DRAGEN row of alignment task 91020 has none.

func Test_GermlineCNV_GetOccurrences_SlivarSet_ReturnsExomiserFields(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		sort := []types.SortBody{{Field: "start", Order: "asc"}}
		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, nil, nil, sort)
		require.NoError(t, err)

		occurrences, err := repo.GetOccurrences(t.Context(), 70, 70, 86, query)

		require.NoError(t, err)
		require.Len(t, occurrences, 2)
		best := occurrences[0]
		assert.Equal(t, "CNV1", best.Name)
		if assert.NotNil(t, best.ExomiserRank) {
			assert.Equal(t, 1, *best.ExomiserRank)
		}
		if assert.NotNil(t, best.ExomiserVariantScore) {
			assert.InDelta(t, 0.95, *best.ExomiserVariantScore, 1e-6)
		}
		if assert.NotNil(t, best.ExomiserGeneCombinedScore) {
			assert.InDelta(t, 0.88, *best.ExomiserGeneCombinedScore, 1e-6)
		}
		assert.Equal(t, "AD", best.ExomiserMoi)
		assert.Equal(t, "pathogenic", best.ExomiserAcmgClassification)
		assert.Equal(t, types.JsonArray[string]{"PVS1", "PM2"}, best.ExomiserAcmgEvidence)

		other := occurrences[1]
		assert.Equal(t, "CNV4", other.Name)
		if assert.NotNil(t, other.ExomiserRank) {
			assert.Equal(t, 3, *other.ExomiserRank)
		}
		assert.Equal(t, "AR", other.ExomiserMoi)
		assert.Equal(t, "uncertain_significance", other.ExomiserAcmgClassification)
		assert.Equal(t, types.JsonArray[string]{"PM2"}, other.ExomiserAcmgEvidence)
	})
}

func Test_GermlineCNV_GetOccurrences_AlignmentSet_ExomiserFieldsEmpty(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, nil, nil, nil)
		require.NoError(t, err)

		occurrences, err := repo.GetOccurrences(t.Context(), 70, 70, 91020, query)

		require.NoError(t, err)
		require.Len(t, occurrences, 1)
		o := occurrences[0]
		assert.Nil(t, o.ExomiserRank)
		assert.Nil(t, o.ExomiserVariantScore)
		assert.Nil(t, o.ExomiserGeneCombinedScore)
		assert.Empty(t, o.ExomiserMoi)
		assert.Empty(t, o.ExomiserAcmgClassification)
		assert.Nil(t, o.ExomiserAcmgEvidence)
	})
}

func Test_GermlineCNV_GetOccurrences_SortByExomiserRank(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		sort := []types.SortBody{{Field: "exomiser_rank", Order: "desc"}}
		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, []string{"exomiser_rank"}, nil, nil, sort)
		require.NoError(t, err)

		occurrences, err := repo.GetOccurrences(t.Context(), 70, 70, 86, query)

		require.NoError(t, err)
		names := sliceutils.Map(occurrences, func(o types.GermlineCNVOccurrence, _ int, _ []types.GermlineCNVOccurrence) string { return o.Name })
		assert.Equal(t, []string{"CNV4", "CNV1"}, names)
	})
}

// Task 92086 of seq 70 holds a record Exomiser did not rank (CNV10) between rank 1 (CNV9) and rank 2 (CNV11).

func Test_GermlineCNV_GetOccurrences_SortByExomiserRankAsc_UnrankedLast(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		sort := []types.SortBody{{Field: "exomiser_rank", Order: "asc"}}
		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, []string{"exomiser_rank"}, nil, nil, sort)
		require.NoError(t, err)

		occurrences, err := repo.GetOccurrences(t.Context(), 70, 70, 92086, query)

		require.NoError(t, err)
		names := sliceutils.Map(occurrences, func(o types.GermlineCNVOccurrence, _ int, _ []types.GermlineCNVOccurrence) string { return o.Name })
		assert.Equal(t, []string{"CNV9", "CNV11", "CNV10"}, names)
	})
}

func Test_GermlineCNV_GetOccurrences_SortByExomiserRankDesc_UnrankedLast(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		sort := []types.SortBody{{Field: "exomiser_rank", Order: "desc"}}
		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, []string{"exomiser_rank"}, nil, nil, sort)
		require.NoError(t, err)

		occurrences, err := repo.GetOccurrences(t.Context(), 70, 70, 92086, query)

		require.NoError(t, err)
		names := sliceutils.Map(occurrences, func(o types.GermlineCNVOccurrence, _ int, _ []types.GermlineCNVOccurrence) string { return o.Name })
		assert.Equal(t, []string{"CNV11", "CNV9", "CNV10"}, names)
	})
}

func Test_GermlineCNV_GetOccurrences_FilterByExomiserAcmgClassification(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		sqon := &types.Sqon{
			Content: types.SqonArray{{Op: "in", Content: types.LeafContent{Field: "exomiser_acmg_classification", Value: []interface{}{"pathogenic"}}}},
			Op:      "and",
		}
		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, sqon, nil, nil)
		require.NoError(t, err)

		occurrences, err := repo.GetOccurrences(t.Context(), 70, 70, 86, query)

		require.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			assert.Equal(t, "CNV1", occurrences[0].Name)
		}
	})
}

func Test_GermlineCNV_CountOccurrences_FilterByExomiserAcmgClassification(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		sqon := &types.Sqon{
			Content: types.SqonArray{{Op: "in", Content: types.LeafContent{Field: "exomiser_acmg_classification", Value: []interface{}{"uncertain_significance"}}}},
			Op:      "and",
		}
		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, sqon, nil, nil)
		require.NoError(t, err)

		count, err := repo.CountOccurrences(t.Context(), 70, 70, 86, query)

		require.NoError(t, err)
		assert.Equal(t, int64(1), count.Count)
	})
}

func Test_GermlineCNV_GetOccurrences_FilterByExomiserGeneCombinedScore(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		sqon := &types.Sqon{
			Content: types.SqonArray{{Op: ">", Content: types.LeafContent{Field: "exomiser_gene_combined_score", Value: []interface{}{0.5}}}},
			Op:      "and",
		}
		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, sqon, nil, nil)
		require.NoError(t, err)

		occurrences, err := repo.GetOccurrences(t.Context(), 70, 70, 86, query)

		require.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			assert.Equal(t, "CNV1", occurrences[0].Name)
		}
	})
}

func Test_GermlineCNV_GetOccurrences_FilterByExomiserAcmgEvidence(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		sqon := &types.Sqon{
			Content: types.SqonArray{{Op: "in", Content: types.LeafContent{Field: "exomiser_acmg_evidence", Value: []interface{}{"PVS1"}}}},
			Op:      "and",
		}
		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, sqon, nil, nil)
		require.NoError(t, err)

		occurrences, err := repo.GetOccurrences(t.Context(), 70, 70, 86, query)

		require.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			assert.Equal(t, "CNV1", occurrences[0].Name)
		}
	})
}

func Test_GermlineCNV_AggregateOccurrences_ByExomiserAcmgClassification(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewAggregationQueryFromSqon("exomiser_acmg_classification", nil, GermlineCnvQueryConfigForTest.AllFields)
		require.NoError(t, err)

		aggregate, err := repo.AggregateOccurrences(t.Context(), 70, 70, 86, query)

		require.NoError(t, err)
		buckets := map[string]int64{}
		for _, a := range aggregate {
			buckets[a.Bucket] = a.Count
		}
		assert.Equal(t, map[string]int64{"pathogenic": 1, "uncertain_significance": 1}, buckets)
	})
}

func Test_GermlineCNV_GetOccurrences_FilterByExomiserMoi(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		sqon := &types.Sqon{
			Content: types.SqonArray{{Op: "in", Content: types.LeafContent{Field: "exomiser_moi", Value: []interface{}{"AR"}}}},
			Op:      "and",
		}
		query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, allGermlineCnvFields, sqon, nil, nil)
		require.NoError(t, err)

		occurrences, err := repo.GetOccurrences(t.Context(), 70, 70, 86, query)

		require.NoError(t, err)
		if assert.Len(t, occurrences, 1) {
			assert.Equal(t, "CNV4", occurrences[0].Name)
		}
	})
}

func Test_GermlineCNV_AggregateOccurrences_ByExomiserAcmgEvidence(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewAggregationQueryFromSqon("exomiser_acmg_evidence", nil, GermlineCnvQueryConfigForTest.AllFields)
		require.NoError(t, err)

		aggregate, err := repo.AggregateOccurrences(t.Context(), 70, 70, 86, query)

		require.NoError(t, err)
		buckets := map[string]int64{}
		for _, a := range aggregate {
			buckets[a.Bucket] = a.Count
		}
		assert.Equal(t, map[string]int64{"PVS1": 1, "PM2": 2}, buckets)
	})
}

func Test_GermlineCNV_GetStatisticsOccurrences_ExomiserGeneCombinedScore(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewStatisticsQueryFromSqon("exomiser_gene_combined_score", nil, GermlineCnvQueryConfigForTest.AllFields)
		require.NoError(t, err)

		statistics, err := repo.GetStatisticsOccurrences(t.Context(), 70, 70, 86, query)

		require.NoError(t, err)
		assert.InDelta(t, 0.42, statistics.Min, 1e-6)
		assert.InDelta(t, 0.88, statistics.Max, 1e-6)
	})
}
