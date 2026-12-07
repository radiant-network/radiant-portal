package postgres

import (
	"encoding/json"
	"fmt"
	"testing"
	"time"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
)

func Test_GetUserPreference(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewUserPreferencesRepository(database.PostgresDB{DB: env.Postgres})

		userId := "b3a74785-b0a9-4a45-879e-f13c476976f7"
		userPreference, err := repo.GetUserPreferences(t.Context(), userId, "table_1")
		assert.NoError(t, err)
		assert.NotNil(t, userPreference)
	})
}

func Test_GetUserPreference_NotFound(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewUserPreferencesRepository(database.PostgresDB{DB: env.Postgres})
		userId := "b3a74785-b0a9-4a45-879e-f13c476976f7"
		userPreference, err := repo.GetUserPreferences(t.Context(), userId, "not_found")
		assert.NoError(t, err)
		assert.Nil(t, userPreference)
	})
}

func Test_UpdateUserPreference_Create(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewUserPreferencesRepository(database.PostgresDB{DB: env.Postgres})

		userId := "610de5c4-a192-45f9-aeac-bb1d5728a006"
		userPref := types.JsonMap[string, interface{}]{
			"content": "test content",
		}

		userPreference, err := repo.GetUserPreferences(t.Context(), userId, "table_1") // No existing preferences
		assert.NoError(t, err)
		assert.Nil(t, userPreference)

		userPreference, err = repo.UpdateUserPreferences(t.Context(), userId, "table_1", userPref)
		assert.NoError(t, err)
		assert.NotNil(t, userPreference)

		userPreference, err = repo.GetUserPreferences(t.Context(), userId, "table_1") // Preferences have been inserted
		assert.NoError(t, err)
		assert.NotNil(t, userPreference)
		assert.Equal(t, types.JsonMap[string, interface{}]{
			"content": "test content",
		}, *userPreference)
	})
}

func Test_UpdateUserPreference_Update(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewUserPreferencesRepository(database.PostgresDB{DB: env.Postgres})

		userId := "a86f047c-eb72-4e24-a344-e15944ca42be"
		userPref := types.JsonMap[string, interface{}]{
			"content": "test content",
		}

		userPreference, err := repo.GetUserPreferences(t.Context(), userId, "table_1") // No existing preferences
		assert.NoError(t, err)
		assert.Nil(t, userPreference)

		userPreference, err = repo.UpdateUserPreferences(t.Context(), userId, "table_1", userPref)
		assert.NoError(t, err)
		assert.NotNil(t, userPreference)

		userPreference, err = repo.GetUserPreferences(t.Context(), userId, "table_1") // Preferences have been inserted
		assert.NoError(t, err)
		assert.NotNil(t, userPreference)
		assert.Equal(t, types.JsonMap[string, interface{}]{
			"content": "test content",
		}, *userPreference)

		updatedContent := types.JsonMap[string, interface{}]{
			"content": "test content updated",
		}

		userPreference, err = repo.UpdateUserPreferences(t.Context(), userId, "table_1", updatedContent)
		assert.NoError(t, err)
		assert.NotNil(t, userPreference)

		userPreference, err = repo.GetUserPreferences(t.Context(), userId, "table_1") // Preferences have been updated
		assert.NoError(t, err)
		assert.NotNil(t, userPreference)
		assert.Equal(t, types.JsonMap[string, interface{}]{
			"content": "test content updated",
		}, *userPreference)
	})
}

const tenantGenePanelPreference = `{"sqons":[{"op":"and","content":[{"op":"in","content":{"field":"tenant_gene_panel","value":["Epilepsy"]}}]}]}`

func insertUserPreference(t *testing.T, db *gorm.DB, userID, key, content string) {
	t.Helper()
	require.NoError(t, db.Exec("INSERT INTO user_preference (user_id, key, content) VALUES (?, ?, ?::jsonb)", userID, key, content).Error)
}

func Test_ListUserPreferencesWithField_ReturnsTheStoredContentOfThePreferencesThatMentionIt(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		userID := fmt.Sprintf("panelprefs_%d", time.Now().UnixNano())
		insertUserPreference(t, env.Postgres, userID, "query-builder-snv", tenantGenePanelPreference)
		insertUserPreference(t, env.Postgres, userID, "query-builder-cnv", `{"sqons":[{"op":"in","content":{"field":"omim_gene_panel","value":["Epilepsy"]}}]}`)
		repo := NewUserPreferencesRepository(database.PostgresDB{DB: env.Postgres})

		preferences, err := repo.ListUserPreferencesWithField(t.Context(), "tenant_gene_panel")

		require.NoError(t, err)
		var mine []types.UserPreferenceContent
		for _, p := range preferences {
			if p.UserID == userID {
				mine = append(mine, p)
			}
		}
		require.Len(t, mine, 1)
		assert.Equal(t, "query-builder-snv", mine[0].Key)
		assert.JSONEq(t, tenantGenePanelPreference, string(mine[0].Content))
	})
}

func Test_UpdateUserPreferenceContents_ReplacesTheContentStillAsReadAndSkipsTheOthers(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		userID := fmt.Sprintf("panelprefs_%d", time.Now().UnixNano())
		insertUserPreference(t, env.Postgres, userID, "query-builder-snv", tenantGenePanelPreference)
		insertUserPreference(t, env.Postgres, userID, "query-builder-cnv", tenantGenePanelPreference)
		repo := NewUserPreferencesRepository(database.PostgresDB{DB: env.Postgres})
		converted := `{"sqons":[{"op":"and","content":[{"op":"in","content":{"field":"tenant_gene_panel","value":["EPILEP"]}}]}]}`
		changedSince := `{"sqons":[{"op":"and","content":[{"op":"in","content":{"field":"tenant_gene_panel","value":["Heart diseases"]}}]}]}`

		skipped, err := repo.UpdateUserPreferenceContents(t.Context(), []types.UserPreferenceContent{
			{UserID: userID, Key: "query-builder-snv", Content: json.RawMessage(converted), Previous: json.RawMessage(tenantGenePanelPreference)},
			{UserID: userID, Key: "query-builder-cnv", Content: json.RawMessage(converted), Previous: json.RawMessage(changedSince)},
		})

		require.NoError(t, err)
		require.Len(t, skipped, 1)
		assert.Equal(t, "query-builder-cnv", skipped[0].Key)
		var stored, kept string
		require.NoError(t, env.Postgres.Raw("SELECT content::text FROM user_preference WHERE user_id = ? AND key = ?", userID, "query-builder-snv").Scan(&stored).Error)
		assert.JSONEq(t, converted, stored)
		require.NoError(t, env.Postgres.Raw("SELECT content::text FROM user_preference WHERE user_id = ? AND key = ?", userID, "query-builder-cnv").Scan(&kept).Error)
		assert.JSONEq(t, tenantGenePanelPreference, kept)
	})
}
