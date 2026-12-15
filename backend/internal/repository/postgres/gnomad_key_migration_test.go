package postgres

import (
	"errors"
	"os"
	"path/filepath"
	"testing"

	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
)

func Test_GnomadKeyMigration_RenamesWholeStringInSavedFiltersAndPreferences(t *testing.T) {
	assertGnomadKeyMigrationRenames(t, "000052_rename_gnomad_v3_af_in_saved_filters_and_preferences.up.sql", "gnomad-key-migration-user", "6b0e8d6e-2f0a-4d43-9a49-7d1b1c0e5a52")
}

func Test_GnomadKeyMigration_SecondPass_RenamesKeysWrittenAfterTheFirst(t *testing.T) {
	assertGnomadKeyMigrationRenames(t, "000053_rename_gnomad_v3_af_again_in_saved_filters_and_preferences.up.sql", "gnomad-key-migration-user-2", "6b0e8d6e-2f0a-4d43-9a49-7d1b1c0e5a53")
}

func assertGnomadKeyMigrationRenames(t *testing.T, file, userID, filterID string) {
	t.Helper()
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		migration, err := os.ReadFile(filepath.Join(testutils.ModuleRoot(), "scripts", "init-sql", "migrations", file))
		require.NoError(t, err)

		var queries, content string
		_ = env.Postgres.Transaction(func(tx *gorm.DB) error {
			require.NoError(t, tx.Exec(`INSERT INTO saved_filter (id, user_id, name, type, queries) VALUES (?, ?, 'gnomad', 'germline_snv_occurrence', ?)`, filterID, userID,
				`[{"id": "q1", "op": "and", "content": [{"op": "<", "content": {"field": "gnomad_v3_af", "value": [0.01]}}, {"op": "in", "content": {"field": "gnomad_v3_af_extra", "value": ["gnomad_v3_af"]}}]}]`).Error)
			require.NoError(t, tx.Exec(`INSERT INTO user_preference (user_id, key, content) VALUES (?, 'table_gnomad', ?)`, userID,
				`{"columnOrder": ["row_expand", "gnomad_v3_af"], "columnSizing": {"gnomad_v3_af": 120}, "columnVisibility": {"gnomad_v3_af": true}}`).Error)

			require.NoError(t, tx.Exec(string(migration)).Error)
			require.NoError(t, tx.Exec(string(migration)).Error)

			require.NoError(t, tx.Raw(`SELECT queries::text FROM saved_filter WHERE id = ?`, filterID).Scan(&queries).Error)
			require.NoError(t, tx.Raw(`SELECT content::text FROM user_preference WHERE user_id = ? AND key = 'table_gnomad'`, userID).Scan(&content).Error)
			return errors.New("roll back")
		})

		assert.JSONEq(t, `[{"id": "q1", "op": "and", "content": [{"op": "<", "content": {"field": "gnomad_af", "value": [0.01]}}, {"op": "in", "content": {"field": "gnomad_v3_af_extra", "value": ["gnomad_af"]}}]}]`, queries)
		assert.JSONEq(t, `{"columnOrder": ["row_expand", "gnomad_af"], "columnSizing": {"gnomad_af": 120}, "columnVisibility": {"gnomad_af": true}}`, content)
	})
}
