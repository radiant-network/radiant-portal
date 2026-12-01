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

func Test_UniqueKeysMigration_ExistingDuplicates_Refused(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		migration, err := os.ReadFile(filepath.Join(testutils.ModuleRoot(), "scripts", "init-sql", "migrations", "000048_unique_sample_sequencing_experiment_document_keys.up.sql"))
		require.NoError(t, err)

		var migrationErr error
		_ = env.Postgres.Transaction(func(tx *gorm.DB) error {
			require.NoError(t, tx.Exec("DROP INDEX sample_submitter_sample_key, sequencing_experiment_lab_aliquot_key, document_url_key").Error)
			require.NoError(t, tx.Exec(`
				INSERT INTO document (name, data_category_code, data_type_code, format_code, size, url, hash, tenant_code)
				SELECT name, data_category_code, data_type_code, format_code, size, url, 'other-hash', tenant_code FROM document WHERE id = 1`).Error)

			migrationErr = tx.Exec(string(migration)).Error
			return errors.New("roll back")
		})

		require.Error(t, migrationErr)
		assert.Contains(t, migrationErr.Error(), "duplicated keys already exist (sample: 0, sequencing_experiment: 0, document: 1)")
	})
}
