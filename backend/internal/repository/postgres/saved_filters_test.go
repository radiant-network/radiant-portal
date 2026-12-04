package postgres

import (
	"encoding/json"
	"fmt"
	"testing"
	"time"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/internal/utils"
	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
)

func Test_GetSavedFilterByID(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewSavedFiltersRepository(database.PostgresDB{DB: env.Postgres})
		savedFilter, err := repo.GetSavedFilterByID(t.Context(), "1e1c5bc3-4f65-496a-ad61-cab239bf72d5")
		assert.NoError(t, err)
		if assert.NotNil(t, savedFilter) {
			assert.Equal(t, "1e1c5bc3-4f65-496a-ad61-cab239bf72d5", savedFilter.ID)
			assert.Equal(t, "1", savedFilter.UserID)
			assert.Equal(t, "saved_filter_snv_1", savedFilter.Name)
			assert.Equal(t, types.GERMLINE_SNV_OCCURRENCE, savedFilter.Type)
			assert.Equal(t, false, *(savedFilter.Favorite))
			assert.NotNil(t, savedFilter.CreatedOn)
			assert.NotNil(t, savedFilter.UpdatedOn)
			assert.Len(t, savedFilter.Queries, 1)
			assert.Equal(t, "193de905-b6f2-4fd8-ac51-c92d9f3f4bb5", savedFilter.Queries[0].Id)
		}
	})
}

func Test_GetSavedFilterByID_NotFound(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewSavedFiltersRepository(database.PostgresDB{DB: env.Postgres})
		savedFilter, err := repo.GetSavedFilterByID(t.Context(), "ac2df672-9702-4dcf-8cfd-457494384762")
		assert.NoError(t, err)
		assert.Nil(t, savedFilter)
	})
}

func Test_GetSavedFiltersByUserID_NotType(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewSavedFiltersRepository(database.PostgresDB{DB: env.Postgres})
		savedFilters, err := repo.GetSavedFiltersByUserID(t.Context(), "1", "")
		assert.NoError(t, err)
		assert.NotNil(t, savedFilters)
		assert.Len(t, *savedFilters, 2)
	})
}

func Test_GetSavedFiltersByUserID_UserIdNotFound(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewSavedFiltersRepository(database.PostgresDB{DB: env.Postgres})
		savedFilters, err := repo.GetSavedFiltersByUserID(t.Context(), "not_existing_user", "")
		assert.NoError(t, err)
		assert.NotNil(t, savedFilters)
		assert.Len(t, *savedFilters, 0)
	})
}

func Test_GetSavedFiltersByUserID(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewSavedFiltersRepository(database.PostgresDB{DB: env.Postgres})
		savedFilters, err := repo.GetSavedFiltersByUserID(t.Context(), "1", types.GERMLINE_SNV_OCCURRENCE)
		assert.NoError(t, err)
		assert.NotNil(t, savedFilters)
		assert.Len(t, *savedFilters, 1)
	})
}

func Test_GetSavedFiltersByUserID_NotFound(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewSavedFiltersRepository(database.PostgresDB{DB: env.Postgres})
		savedFilters, err := repo.GetSavedFiltersByUserID(t.Context(), "1", types.SOMATIC_SNV_VARIANT)
		assert.NoError(t, err)
		assert.NotNil(t, savedFilters)
		assert.Len(t, *savedFilters, 0)
	})
}

func Test_CreateSavedFilter(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewSavedFiltersRepository(database.PostgresDB{DB: env.Postgres})
		savedFilterInput := types.SavedFilterCreationInput{
			Name: "new_saved_filter_somatic_snv_occurrence",
			Type: types.SOMATIC_SNV_OCCURRENCE,
			Queries: types.JsonArray[types.Sqon]{
				{
					Id: "UUID_of_the_query_1",
					Op: "and",
					Content: types.SqonArray{
						{
							Op: "in",
							Content: types.LeafContent{
								Field: "chromosome",
								Value: []interface{}{"1"},
							},
						},
					},
				},
			},
		}
		savedFilter, err := repo.CreateSavedFilter(t.Context(), savedFilterInput, "3")
		assert.NoError(t, err)
		assert.NotNil(t, savedFilter)
		assert.Equal(t, savedFilterInput.Name, (*savedFilter).Name)
		assert.Equal(t, savedFilterInput.Type, (*savedFilter).Type)
		assert.Equal(t, savedFilterInput.Queries, (*savedFilter).Queries)
		assert.Equal(t, "3", (*savedFilter).UserID)
		assert.NotEmpty(t, (*savedFilter).CreatedOn)
		assert.NotEmpty(t, (*savedFilter).UpdatedOn)
		assert.NotEmpty(t, (*savedFilter).ID)
		assert.False(t, *((*savedFilter).Favorite))
	})
}

func Test_CreateSavedFilter_KeepsOverrideValuesName(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewSavedFiltersRepository(database.PostgresDB{DB: env.Postgres})
		savedFilterInput := types.SavedFilterCreationInput{
			Name: "new_saved_filter_with_override_values_name",
			Type: types.GERMLINE_SNV_OCCURRENCE,
			Queries: types.JsonArray[types.Sqon]{
				{
					Id: "UUID_of_the_query_1",
					Op: "and",
					Content: types.SqonArray{
						{
							Op: "in",
							Content: types.LeafContent{
								Field:              "comphet_of",
								Value:              []interface{}{"-8889630551825186816"},
								OverrideValuesName: "chr1:g.169542092T>C",
							},
						},
					},
				},
			},
		}
		created, err := repo.CreateSavedFilter(t.Context(), savedFilterInput, "3")
		assert.NoError(t, err)
		assert.NotNil(t, created)

		savedFilter, err := repo.GetSavedFilterByID(t.Context(), created.ID)
		assert.NoError(t, err)
		assert.NotNil(t, savedFilter)
		assert.Equal(t, savedFilterInput.Queries, savedFilter.Queries)
	})
}

func Test_CreateSavedFilter_ErrorUniqueConstraint(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewSavedFiltersRepository(database.PostgresDB{DB: env.Postgres})
		savedFilterInput := types.SavedFilterCreationInput{
			Name: "new_saved_filter_somatic_snv_occurrence_1",
			Type: types.SOMATIC_SNV_OCCURRENCE,
			Queries: types.JsonArray[types.Sqon]{
				{
					Id: "UUID_of_the_query_1",
					Op: "and",
					Content: types.SqonArray{
						{
							Op: "in",
							Content: types.LeafContent{
								Field: "chromosome",
								Value: []interface{}{"1"},
							},
						},
					},
				},
			},
		}
		savedFilter1, err1 := repo.CreateSavedFilter(t.Context(), savedFilterInput, "3")
		assert.NoError(t, err1)
		assert.NotNil(t, savedFilter1)

		savedFilter2, err2 := repo.CreateSavedFilter(t.Context(), savedFilterInput, "3")
		assert.Error(t, err2)
		assert.Nil(t, savedFilter2)
	})
}

func Test_UpdateSavedFilter(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewSavedFiltersRepository(database.PostgresDB{DB: env.Postgres})
		savedFilterCreationInput := types.SavedFilterCreationInput{
			Name: "new_saved_filter_somatic_snv_occurrence_2",
			Type: types.SOMATIC_SNV_OCCURRENCE,
			Queries: types.JsonArray[types.Sqon]{
				{
					Id: "UUID_of_the_query_1",
					Op: "and",
					Content: types.SqonArray{
						{
							Op: "in",
							Content: types.LeafContent{
								Field: "chromosome",
								Value: []interface{}{"1"},
							},
						},
					},
				},
			},
		}
		savedFilter, err1 := repo.CreateSavedFilter(t.Context(), savedFilterCreationInput, "3")
		assert.NoError(t, err1)
		assert.NotNil(t, savedFilter)

		savedFilterUpdateInput := types.SavedFilterUpdateInput{
			Name: "new_saved_filter_somatic_snv_occurrence_updated",
			Queries: types.JsonArray[types.Sqon]{
				{
					Id: "UUID_of_the_query_2",
					Op: "and",
					Content: types.SqonArray{
						{
							Op: "in",
							Content: types.LeafContent{
								Field: "chromosome",
								Value: []interface{}{"2"},
							},
						},
					},
				},
			},
			Favorite: utils.BoolPointer(true),
		}

		savedFilterUpdated, err2 := repo.UpdateSavedFilter(t.Context(), savedFilterUpdateInput, savedFilter.ID, "3")
		assert.NoError(t, err2)
		assert.NotNil(t, savedFilterUpdated)
		assert.Equal(t, savedFilterUpdateInput.Name, (*savedFilterUpdated).Name)
		assert.Equal(t, savedFilter.ID, (*savedFilterUpdated).ID)
		assert.Equal(t, savedFilterUpdateInput.Queries, (*savedFilterUpdated).Queries)
		assert.Equal(t, savedFilterUpdateInput.Favorite, (*savedFilterUpdated).Favorite)
	})
}

func Test_UpdateSavedFilter_ErrorUniqueConstraint(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewSavedFiltersRepository(database.PostgresDB{DB: env.Postgres})
		savedFilterCreationInput := types.SavedFilterCreationInput{
			Name:    "new_saved_filter_somatic_snv_occurrence",
			Type:    types.GERMLINE_SNV_OCCURRENCE,
			Queries: types.JsonArray[types.Sqon]{},
		}
		savedFilter, err1 := repo.CreateSavedFilter(t.Context(), savedFilterCreationInput, "3")
		assert.NoError(t, err1)
		assert.NotNil(t, savedFilter)

		savedFilterCreationInput = types.SavedFilterCreationInput{
			Name:    "saved_filter_snv_1",
			Type:    types.GERMLINE_SNV_OCCURRENCE,
			Queries: types.JsonArray[types.Sqon]{},
		}
		savedFilter2, err1 := repo.CreateSavedFilter(t.Context(), savedFilterCreationInput, "3")
		assert.NoError(t, err1)
		assert.NotNil(t, savedFilter2)

		savedFilterUpdateInput := types.SavedFilterUpdateInput{
			Name:     "saved_filter_snv_1", // existing name
			Queries:  types.JsonArray[types.Sqon]{},
			Favorite: utils.BoolPointer(true),
		}

		savedFilterUpdated, err2 := repo.UpdateSavedFilter(t.Context(), savedFilterUpdateInput, savedFilter.ID, "3")
		assert.Error(t, err2)
		assert.Nil(t, savedFilterUpdated)
	})
}

func Test_DeleteSavedFilter(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewSavedFiltersRepository(database.PostgresDB{DB: env.Postgres})
		savedFilterCreationInput := types.SavedFilterCreationInput{
			Name:    "new_saved_filter_somatic_snv_occurrence",
			Type:    types.GERMLINE_SNV_OCCURRENCE,
			Queries: types.JsonArray[types.Sqon]{},
		}
		savedFilter, err1 := repo.CreateSavedFilter(t.Context(), savedFilterCreationInput, "3")
		assert.NoError(t, err1)
		assert.NotNil(t, savedFilter)

		err2 := repo.DeleteSavedFilter(t.Context(), savedFilter.ID, "3")
		assert.NoError(t, err2)

		savedFilter, err3 := repo.GetSavedFilterByID(t.Context(), savedFilter.ID)
		assert.NoError(t, err3)
		assert.Nil(t, savedFilter)
	})
}

func insertSavedFilter(t *testing.T, db *gorm.DB, userID, name, queries string) string {
	t.Helper()
	var id string
	require.NoError(t, db.Raw("INSERT INTO saved_filter (user_id, name, type, queries) VALUES (?, ?, 'germline_snv_occurrence', ?::jsonb) RETURNING id",
		userID, name, queries).Scan(&id).Error)
	return id
}

const tenantGenePanelQueries = `[{"op":"in","content":{"field":"tenant_gene_panel","value":["Epilepsy"]}}]`

func Test_ListSavedFilterQueriesWithField_ReturnsTheStoredQueriesOfTheFiltersThatMentionIt(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		userID := fmt.Sprintf("panelfilters_%d", time.Now().UnixNano())
		id := insertSavedFilter(t, env.Postgres, userID, "with panel", tenantGenePanelQueries)
		insertSavedFilter(t, env.Postgres, userID, "without panel", `[{"op":"in","content":{"field":"omim_gene_panel","value":["Epilepsy"]}}]`)
		repo := NewSavedFiltersRepository(database.PostgresDB{DB: env.Postgres})

		filters, err := repo.ListSavedFilterQueriesWithField(t.Context(), "tenant_gene_panel")

		require.NoError(t, err)
		var mine []types.SavedFilterQueries
		for _, f := range filters {
			if f.UserID == userID {
				mine = append(mine, f)
			}
		}
		require.Len(t, mine, 1)
		assert.Equal(t, id, mine[0].ID)
		assert.JSONEq(t, tenantGenePanelQueries, string(mine[0].Queries))
	})
}

func Test_UpdateSavedFilterQueries_ReplacesTheQueriesStillAsReadAndSkipsTheOthers(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		userID := fmt.Sprintf("panelfilters_%d", time.Now().UnixNano())
		id := insertSavedFilter(t, env.Postgres, userID, "with panel", tenantGenePanelQueries)
		changedID := insertSavedFilter(t, env.Postgres, userID, "changed since read", tenantGenePanelQueries)
		repo := NewSavedFiltersRepository(database.PostgresDB{DB: env.Postgres})
		converted := `[{"op":"in","content":{"field":"tenant_gene_panel","value":["EPILEP"]}}]`
		changedSince := `[{"op":"in","content":{"field":"tenant_gene_panel","value":["Heart diseases"]}}]`

		skipped, err := repo.UpdateSavedFilterQueries(t.Context(), []types.SavedFilterQueries{
			{ID: id, UserID: userID, Queries: json.RawMessage(converted), Previous: json.RawMessage(tenantGenePanelQueries)},
			{ID: changedID, UserID: userID, Queries: json.RawMessage(converted), Previous: json.RawMessage(changedSince)},
		})

		require.NoError(t, err)
		require.Len(t, skipped, 1)
		assert.Equal(t, changedID, skipped[0].ID)
		var stored, kept string
		require.NoError(t, env.Postgres.Raw("SELECT queries::text FROM saved_filter WHERE id = ?", id).Scan(&stored).Error)
		assert.JSONEq(t, converted, stored)
		require.NoError(t, env.Postgres.Raw("SELECT queries::text FROM saved_filter WHERE id = ?", changedID).Scan(&kept).Error)
		assert.JSONEq(t, tenantGenePanelQueries, kept)
	})
}
