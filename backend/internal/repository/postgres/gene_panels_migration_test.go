package postgres

import (
	"fmt"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func Test_GenePanelVersionMigration_GivesThePanelsWithGenesAVersionOneWithTheSameGenes(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		// The version before 000060.
		db := testutils.PostgresMigratedTo(t, fmt.Sprintf("gene_panel_migration_%d", time.Now().UnixNano()), 59)
		migration, err := os.ReadFile(filepath.Join(testutils.ModuleRoot(), "scripts", "init-sql", "migrations", "000060_version_gene_panels.up.sql"))
		require.NoError(t, err)
		require.NoError(t, db.Exec(`
			INSERT INTO panel (id, code, name_en, type_code, tenant_code) VALUES
			    (900, 'EPI', 'Epilepsy', 'uploaded', 'radiant'), (901, 'EMPTY', 'Empty', 'physical', 'radiant');
			INSERT INTO panel_has_genes (panel_id, ensembl_id, symbol) VALUES (900, 'ENSG01', 'SCN1A'), (900, 'ENSG02', 'KCNQ2');
		`).Error)
		const readGenes = "SELECT panel_id || ' ' || ensembl_id || ' ' || symbol FROM panel_has_genes ORDER BY 1"
		var before, after, versions []string
		require.NoError(t, db.Raw(readGenes).Scan(&before).Error)

		require.NoError(t, db.Exec(string(migration)).Error)

		require.NoError(t, db.Raw(readGenes).Scan(&after).Error)
		assert.Equal(t, []string{"900 ENSG01 SCN1A", "900 ENSG02 KCNQ2"}, after)
		assert.Equal(t, before, after)
		require.NoError(t, db.Raw("SELECT panel_id || ' v' || version FROM panel_version").Scan(&versions).Error)
		assert.Equal(t, []string{"900 v1"}, versions, "a panel without genes has no version")
		var dated int
		require.NoError(t, db.Raw("SELECT count(created_on) FROM panel").Scan(&dated).Error)
		assert.Zero(t, dated, "the creation date of an existing panel is unknown")
	})
}
