package starrocks

import (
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

type panelSymbol struct {
	Panel  string
	Symbol string
}

// mvScratchTenant creates a throwaway tenant in Postgres, so the MV rows are only the test's
// own panels. Its StarRocks database is left behind: the test connection cannot DROP. Tests that
// use it need ExclusivePostgres: with tenant views off, the case filters list the panels of every
// tenant.
func mvScratchTenant(t *testing.T, env *testutils.Env) string {
	t.Helper()
	testutils.UseFixtureAsSharedDatabase(t, env.Starrocks)
	pg := env.Postgres
	code := fmt.Sprintf("mvtest_%d", time.Now().UnixNano())
	require.NoError(t, pg.Exec("INSERT INTO tenant (code, name) VALUES (?, ?)", code, code).Error)
	t.Cleanup(func() {
		pg.Exec("DELETE FROM panel_has_genes WHERE panel_id IN (SELECT id FROM panel WHERE tenant_code = ?)", code)
		pg.Exec("DELETE FROM panel WHERE tenant_code = ?", code)
		pg.Exec("DELETE FROM tenant WHERE code = ?", code)
	})
	return code
}

func insertPanel(t *testing.T, pg *gorm.DB, tenantCode, code, name string, genes map[string]string) {
	t.Helper()
	insertPanelOfType(t, pg, tenantCode, types.PanelTypeUploaded, code, name, genes)
}

func insertPanelOfType(t *testing.T, pg *gorm.DB, tenantCode, typeCode, code, name string, genes map[string]string) {
	t.Helper()
	var id int
	require.NoError(t, pg.Raw("INSERT INTO panel (code, name_en, type_code, tenant_code) VALUES (?, ?, ?, ?) RETURNING id",
		code, name, typeCode, tenantCode).Scan(&id).Error)
	for ensemblID, symbol := range genes {
		require.NoError(t, pg.Exec("INSERT INTO panel_has_genes (panel_id, ensembl_id, symbol) VALUES (?, ?, ?)",
			id, ensemblID, symbol).Error)
	}
}

func readGenePanelMV(t *testing.T, sr *gorm.DB, tenantCode string) []panelSymbol {
	t.Helper()
	var rows []panelSymbol
	require.NoError(t, sr.Raw(fmt.Sprintf("SELECT panel, symbol FROM `%s_tenant`.`gene_panel_mv` ORDER BY panel, symbol", tenantCode)).
		Scan(&rows).Error)
	return rows
}

func Test_EnsureGenePanelMV_LoadsTenantPanelsAtCreation(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		code := mvScratchTenant(t, env)
		insertPanel(t, env.Postgres, code, "EPI", "Epilepsy", map[string]string{"ENSG01": "SCN1A", "ENSG02": "KCNQ2"})
		repo := NewStarrocksTenantRepository(database.StarrocksDB{DB: env.Starrocks})
		require.NoError(t, env.Starrocks.Exec(fmt.Sprintf("CREATE DATABASE IF NOT EXISTS `%s_tenant`", code)).Error)

		require.NoError(t, repo.EnsureGenePanelMV(t.Context(), code))

		assert.Equal(t, []panelSymbol{{"EPI", "KCNQ2"}, {"EPI", "SCN1A"}}, readGenePanelMV(t, env.Starrocks, code))
	})
}

func Test_EnsureGenePanelMV_ExcludesOtherTenantsPanels(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		code := mvScratchTenant(t, env)
		other := mvScratchTenant(t, env)
		insertPanel(t, env.Postgres, code, "EPI", "Epilepsy", map[string]string{"ENSG01": "SCN1A"})
		insertPanel(t, env.Postgres, other, "HRT", "Heart", map[string]string{"ENSG03": "MYH7"})
		repo := NewStarrocksTenantRepository(database.StarrocksDB{DB: env.Starrocks})
		require.NoError(t, env.Starrocks.Exec(fmt.Sprintf("CREATE DATABASE IF NOT EXISTS `%s_tenant`", code)).Error)

		require.NoError(t, repo.EnsureGenePanelMV(t.Context(), code))

		assert.Equal(t, []panelSymbol{{"EPI", "SCN1A"}}, readGenePanelMV(t, env.Starrocks, code))
	})
}

func Test_EnsureGenePanelMV_IncludesPrescriptionPanels(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		code := mvScratchTenant(t, env)
		insertPanel(t, env.Postgres, code, "EPI", "Epilepsy", map[string]string{"ENSG01": "SCN1A"})
		insertPanelOfType(t, env.Postgres, code, "physical", "PRESC", "Epilepsy prescription", map[string]string{"ENSG02": "KCNQ2"})
		repo := NewStarrocksTenantRepository(database.StarrocksDB{DB: env.Starrocks})
		require.NoError(t, env.Starrocks.Exec(fmt.Sprintf("CREATE DATABASE IF NOT EXISTS `%s_tenant`", code)).Error)

		require.NoError(t, repo.EnsureGenePanelMV(t.Context(), code))

		assert.Equal(t, []panelSymbol{{"EPI", "SCN1A"}, {"PRESC", "KCNQ2"}}, readGenePanelMV(t, env.Starrocks, code))
	})
}

func Test_EnsureGenePanelMV_DeduplicatesSymbolsSharedByTwoEnsemblIDs(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		code := mvScratchTenant(t, env)
		insertPanel(t, env.Postgres, code, "EPI", "Epilepsy", map[string]string{"ENSG01": "SCN1A", "ENSG99": "SCN1A"})
		repo := NewStarrocksTenantRepository(database.StarrocksDB{DB: env.Starrocks})
		require.NoError(t, env.Starrocks.Exec(fmt.Sprintf("CREATE DATABASE IF NOT EXISTS `%s_tenant`", code)).Error)

		require.NoError(t, repo.EnsureGenePanelMV(t.Context(), code))

		assert.Equal(t, []panelSymbol{{"EPI", "SCN1A"}}, readGenePanelMV(t, env.Starrocks, code))
	})
}

func Test_EnsureGenePanelMV_TakesTheHgncIDFromEnsemblGene(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "renamed_gene", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		code := mvScratchTenant(t, env)
		insertPanel(t, env.Postgres, code, "EPI", "Epilepsy", map[string]string{"ENSG00000000460": "C1orf112", "ENSG99": "NOHGNC1"})
		repo := NewStarrocksTenantRepository(database.StarrocksDB{DB: env.Starrocks})
		require.NoError(t, env.Starrocks.Exec(fmt.Sprintf("CREATE DATABASE IF NOT EXISTS `%s_tenant`", code)).Error)

		require.NoError(t, repo.EnsureGenePanelMV(t.Context(), code))

		var rows []struct{ HgncID *string }
		require.NoError(t, env.Starrocks.Raw(fmt.Sprintf("SELECT hgnc_id FROM `%s_tenant`.`gene_panel_mv` ORDER BY symbol", code)).Scan(&rows).Error)
		require.Len(t, rows, 2, "a gene that Ensembl lacks stays in its panel")
		require.NotNil(t, rows[0].HgncID)
		assert.Equal(t, "HGNC:25565", *rows[0].HgncID)
		assert.Nil(t, rows[1].HgncID)
	})
}

func Test_EnsureGenePanelMV_IsIdempotent(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		code := mvScratchTenant(t, env)
		repo := NewStarrocksTenantRepository(database.StarrocksDB{DB: env.Starrocks})
		require.NoError(t, env.Starrocks.Exec(fmt.Sprintf("CREATE DATABASE IF NOT EXISTS `%s_tenant`", code)).Error)

		require.NoError(t, repo.EnsureGenePanelMV(t.Context(), code))
		require.NoError(t, repo.EnsureGenePanelMV(t.Context(), code), "a second create must be a no-op")

		_, definition, err := genePanelMVStatement(code)
		require.NoError(t, err)
		current, err := repo.genePanelMVIsCurrent(t.Context(), code, definition)
		require.NoError(t, err)
		assert.True(t, current, "the MV it created must not be re-created on the next run")
	})
}

func Test_EnsureGenePanelMV_RecreatesAnMVWithAnotherDefinition(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		code := mvScratchTenant(t, env)
		insertPanel(t, env.Postgres, code, "EPI", "Epilepsy", map[string]string{"ENSG01": "SCN1A"})
		repo := NewStarrocksTenantRepository(database.StarrocksDB{DB: env.Starrocks})
		require.NoError(t, env.Starrocks.Exec(fmt.Sprintf("CREATE DATABASE IF NOT EXISTS `%s_tenant`", code)).Error)
		require.NoError(t, env.Starrocks.Exec(fmt.Sprintf("CREATE MATERIALIZED VIEW `%s_tenant`.`gene_panel_mv` "+
			"DISTRIBUTED BY HASH(`symbol`) REFRESH DEFERRED MANUAL "+
			"AS SELECT DISTINCT p.name_en AS panel, g.symbol AS symbol FROM radiant_jdbc.public.panel p "+
			"JOIN radiant_jdbc.public.panel_has_genes g ON g.panel_id = p.id WHERE p.tenant_code = '%s'", code, code)).Error)

		require.NoError(t, repo.EnsureGenePanelMV(t.Context(), code))

		assert.Equal(t, []panelSymbol{{"EPI", "SCN1A"}}, readGenePanelMV(t, env.Starrocks, code))
	})
}

func Test_genePanelMVIsCurrent_FailsWhenTheMVIsMissing(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewStarrocksTenantRepository(database.StarrocksDB{DB: env.Starrocks})

		_, err := repo.genePanelMVIsCurrent(t.Context(), "nomv_tenant_code", "definition 0")

		assert.ErrorContains(t, err, `check gene panel mv of "nomv_tenant_code"`)
	})
}

func Test_RefreshGenePanelMV_ReflectsPostgresWritesSinceCreation(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		code := mvScratchTenant(t, env)
		insertPanel(t, env.Postgres, code, "EPI", "Epilepsy", map[string]string{"ENSG01": "SCN1A"})
		repo := NewStarrocksTenantRepository(database.StarrocksDB{DB: env.Starrocks})
		require.NoError(t, env.Starrocks.Exec(fmt.Sprintf("CREATE DATABASE IF NOT EXISTS `%s_tenant`", code)).Error)
		require.NoError(t, repo.EnsureGenePanelMV(t.Context(), code))

		require.NoError(t, env.Postgres.Exec("DELETE FROM panel_has_genes WHERE panel_id IN (SELECT id FROM panel WHERE tenant_code = ?)", code).Error)
		require.NoError(t, env.Postgres.Exec("DELETE FROM panel WHERE tenant_code = ?", code).Error)
		insertPanel(t, env.Postgres, code, "HRT", "Heart", map[string]string{"ENSG03": "MYH7"})

		require.NoError(t, repo.RefreshGenePanelMV(t.Context(), code))

		assert.Equal(t, []panelSymbol{{"HRT", "MYH7"}}, readGenePanelMV(t, env.Starrocks, code),
			"the sync refresh returns only after the MV holds the new panels")
	})
}

func Test_RefreshGenePanelMV_RunsOnRootPoolEvenWithAUserPoolBound(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		code := mvScratchTenant(t, env)
		repo := NewStarrocksTenantRepository(database.StarrocksDB{DB: env.Starrocks})
		require.NoError(t, env.Starrocks.Exec(fmt.Sprintf("CREATE DATABASE IF NOT EXISTS `%s_tenant`", code)).Error)
		require.NoError(t, repo.EnsureGenePanelMV(t.Context(), code))

		assert.NoError(t, repo.RefreshGenePanelMV(withClosedUserPool(t, t.Context()), code))
	})
}

func Test_RefreshGenePanelMV_FailsWhenMVIsMissing(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewStarrocksTenantRepository(database.StarrocksDB{DB: env.Starrocks})

		err := repo.RefreshGenePanelMV(t.Context(), "nomv_tenant_code")

		assert.Error(t, err)
	})
}
