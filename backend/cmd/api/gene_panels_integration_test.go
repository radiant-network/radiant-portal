package main

import (
	"bytes"
	"context"
	"fmt"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/repository/postgres"
	"github.com/radiant-network/radiant-api/internal/repository/starrocks"
	"github.com/radiant-network/radiant-api/internal/server"
	"github.com/radiant-network/radiant-api/internal/service"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
)

type genePanelMVRow struct {
	Panel  string
	Symbol string
}

// genePanelUploadRouter serves the upload and the HGNC changes of the gene panels with the real repositories. The tenant
// is set from the path: access and action checks have their own tests.
func genePanelUploadRouter(env *testutils.Env) *gin.Engine {
	sr := database.StarrocksDB{DB: env.Starrocks}
	genes, panels, mviews := starrocks.NewGenesRepository(sr), postgres.NewGenePanelsRepository(database.PostgresDB{DB: env.Postgres}), starrocks.NewStarrocksTenantRepository(sr)
	auth := &testutils.MockAuth{Id: "gene-panel-user"}
	admin := service.NewGenePanelAdmin(genes, panels)
	router := gin.New()
	group := router.Group("/:tenant")
	group.Use(func(c *gin.Context) { c.Set(server.TenantContextKey, c.Param("tenant")) })
	group.PUT("/gene_panels", server.PutGenePanelsHandler(service.NewGenePanelUploader(genes, panels, mviews), auth))
	group.GET("/gene_panels/hgnc_changes", server.ListGenePanelHgncChangesHandler(admin))
	return router
}

func putGenePanelFile(t *testing.T, router *gin.Engine, tenant, query, content string) *httptest.ResponseRecorder {
	t.Helper()
	body := &bytes.Buffer{}
	writer := multipart.NewWriter(body)
	part, err := writer.CreateFormFile("file", "gene_panels.tsv")
	require.NoError(t, err)
	_, err = part.Write([]byte(content))
	require.NoError(t, err)
	require.NoError(t, writer.Close())

	req, _ := http.NewRequest(http.MethodPut, "/"+tenant+"/gene_panels"+query, body)
	req.Header.Set("Content-Type", writer.FormDataContentType())
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	return w
}

// genePanelUploadTenant creates a throwaway tenant with its StarRocks database and gene panel MV.
// The StarRocks database is left behind: the test connection cannot DROP. Tests that use it need
// ExclusivePostgres: with tenant views off, the case filters list the panels of every tenant.
func genePanelUploadTenant(t *testing.T, env *testutils.Env) string {
	t.Helper()
	testutils.UseFixtureAsSharedDatabase(t, env.Starrocks)
	code := fmt.Sprintf("gpapi_%d", time.Now().UnixNano())
	require.NoError(t, env.Postgres.Exec("INSERT INTO tenant (code, name) VALUES (?, ?)", code, code).Error)
	t.Cleanup(func() {
		env.Postgres.Exec("DELETE FROM panel WHERE tenant_code = ?", code)
		env.Postgres.Exec("DELETE FROM tenant WHERE code = ?", code)
	})
	require.NoError(t, env.Starrocks.Exec(fmt.Sprintf("CREATE DATABASE IF NOT EXISTS `%s_tenant`", code)).Error)
	require.NoError(t, starrocks.NewStarrocksTenantRepository(database.StarrocksDB{DB: env.Starrocks}).EnsureGenePanelMV(t.Context(), code))
	return code
}

func readTenantGenePanelMV(t *testing.T, sr *gorm.DB, tenant string) []genePanelMVRow {
	t.Helper()
	var rows []genePanelMVRow
	require.NoError(t, sr.Raw(fmt.Sprintf("SELECT panel, symbol FROM `%s_tenant`.`gene_panel_mv` ORDER BY panel, symbol", tenant)).Scan(&rows).Error)
	return rows
}

func Test_PutGenePanels_UploadFillsTheTenantMV(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		tenant := genePanelUploadTenant(t, env)
		router := genePanelUploadRouter(env)

		w := putGenePanelFile(t, router, tenant, "", "symbol\tpanels\tversion\n"+
			"tnmd\tGPEPI\tGPEPI_v2\n"+
			"NOTAGENE\tGPEPI,GPONC\tGPEPI_v2,GPONC_v1\n"+
			"BRAF\tGPONC\tGPONC_v1\n")

		assert.Equal(t, http.StatusOK, w.Code)
		assert.JSONEq(t, `{"panels":2,"genes":2,"warnings":[
			{"line":3,"symbol":"NOTAGENE","message":"symbol matches no Ensembl gene, row skipped"}
		]}`, w.Body.String())
		assert.Equal(t, []genePanelMVRow{{"GPEPI", "TNMD"}, {"GPONC", "BRAF"}}, readTenantGenePanelMV(t, env.Starrocks, tenant))
	})
}

func Test_PutGenePanels_SecondUploadLeavesThePanelsMissingFromIt(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		tenant := genePanelUploadTenant(t, env)
		router := genePanelUploadRouter(env)
		require.Equal(t, http.StatusOK, putGenePanelFile(t, router, tenant, "", "symbol\tpanels\nTNMD\tGPEPI\n").Code)

		w := putGenePanelFile(t, router, tenant, "", "symbol\tpanels\nBRAF\tGPONC\n")

		assert.Equal(t, http.StatusOK, w.Code)
		assert.Equal(t, []genePanelMVRow{{"GPEPI", "TNMD"}, {"GPONC", "BRAF"}}, readTenantGenePanelMV(t, env.Starrocks, tenant))
	})
}

func Test_PutGenePanels_StrictUnmatchedKeepsThePreviousPanels(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		tenant := genePanelUploadTenant(t, env)
		router := genePanelUploadRouter(env)
		require.Equal(t, http.StatusOK, putGenePanelFile(t, router, tenant, "", "symbol\tpanels\nTNMD\tGPEPI\n").Code)

		w := putGenePanelFile(t, router, tenant, "?strict=true", "symbol\tpanels\nNOTAGENE\tGPONC\n")

		assert.Equal(t, http.StatusUnprocessableEntity, w.Code)
		assert.Equal(t, []genePanelMVRow{{"GPEPI", "TNMD"}}, readTenantGenePanelMV(t, env.Starrocks, tenant))
	})
}

func Test_PutGenePanels_FileWithoutVersionColumnIsAccepted(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		tenant := genePanelUploadTenant(t, env)
		router := genePanelUploadRouter(env)

		w := putGenePanelFile(t, router, tenant, "", "symbol\tpanels\nTNMD\tGPEPI,GPONC\n")

		assert.Equal(t, http.StatusOK, w.Code)
		assert.JSONEq(t, `{"panels":2,"genes":2,"warnings":[]}`, w.Body.String())
		assert.Equal(t, []genePanelMVRow{{"GPEPI", "TNMD"}, {"GPONC", "TNMD"}}, readTenantGenePanelMV(t, env.Starrocks, tenant))
	})
}

func Test_PutGenePanels_FillsTheGenesOfAnAnalysisCatalogPanel(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		tenant := genePanelUploadTenant(t, env)
		require.NoError(t, env.Postgres.Exec("INSERT INTO panel (code, name_en, type_code, tenant_code) VALUES ('GPEPI', 'Epilepsy', 'physical', ?)", tenant).Error)
		router := genePanelUploadRouter(env)

		w := putGenePanelFile(t, router, tenant, "", "symbol\tpanels\tversion\nTNMD\tgpepi\tgpepi_v2\n")

		assert.Equal(t, http.StatusOK, w.Code)
		assert.Equal(t, []genePanelMVRow{{"GPEPI", "TNMD"}}, readTenantGenePanelMV(t, env.Starrocks, tenant))
		var name string
		require.NoError(t, env.Postgres.Raw("SELECT name_en FROM panel WHERE code = 'GPEPI' AND tenant_code = ?", tenant).Scan(&name).Error)
		assert.Equal(t, "Epilepsy", name, "the catalog panel keeps its name")
	})
}

// genePanelsFixtureDB is the database the "gene_panels" fixture folder is loaded into.
const genePanelsFixtureDB = "gene_panels"

// bindTenantToGenePanelsFixture makes the tenant read path resolve against the "gene_panels"
// fixture: per-tenant occurrence tables become views in <tenant>_tenant over the fixture tables,
// next to the real gene_panel_mv and the production panel view. genePanelUploadTenant points the shared
// database at the fixture database.
func bindTenantToGenePanelsFixture(t *testing.T, env *testutils.Env, tenant string) context.Context {
	t.Helper()
	for _, table := range []types.Table{types.GermlineSNVOccurrenceTable, types.SomaticSNVOccurrenceTable, types.VariantTable} {
		require.NoError(t, env.Starrocks.Exec(fmt.Sprintf("CREATE VIEW `%s_tenant`.`%s` AS SELECT * FROM `%s`.`%s`",
			tenant, table.Name, genePanelsFixtureDB, table.Name)).Error)
	}
	columns, err := postgres.NewTenantRepository(database.PostgresDB{DB: env.Postgres}).FederatableColumns(t.Context(), []string{types.PanelTable.Name})
	require.NoError(t, err)
	views, err := starrocks.BuildViewStatements(tenant, columns)
	require.NoError(t, err)
	for _, view := range views {
		require.NoError(t, env.Starrocks.Exec(view).Error)
	}
	return types.ContextWithTenant(t.Context(), tenant)
}

func aggregateTenantGenePanel(t *testing.T, ctx context.Context, snvFields []types.Field, aggregate func(context.Context, types.AggQuery) ([]types.Aggregation, error)) []types.Aggregation {
	t.Helper()
	query, err := types.NewAggregationQueryFromSqon("tenant_gene_panel", nil, snvFields)
	require.NoError(t, err)
	buckets, err := aggregate(ctx, query)
	require.NoError(t, err)
	return buckets
}

func Test_PutGenePanels_UploadedPanelsFilterAndAggregateSNVOccurrences(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: genePanelsFixtureDB, Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		tenant := genePanelUploadTenant(t, env)
		router := genePanelUploadRouter(env)
		w := putGenePanelFile(t, router, tenant, "", "symbol\tpanels\n"+
			"BRAF\tGPEPI,GPONC\n"+
			"TP53\tGPONC\n"+
			"MYH7\tCARDIO\n")
		require.Equal(t, http.StatusOK, w.Code, w.Body.String())

		ctx := bindTenantToGenePanelsFixture(t, env, tenant)
		sr := database.StarrocksDB{DB: env.Starrocks}
		germline := starrocks.NewGermlineSNVOccurrencesRepository(sr)
		somatic := starrocks.NewSomaticSNVOccurrencesRepository(sr)

		// The buckets are the panel codes: the upload names a new panel by its code. CARDIO (MYH7)
		// has no consequence in the case, so it is not a bucket.
		assert.Equal(t, []types.Aggregation{{Bucket: "GPEPI", Label: "GPEPI", Count: 2}, {Bucket: "GPONC", Label: "GPONC", Count: 3}},
			aggregateTenantGenePanel(t, ctx, types.GermlineSNVOccurrencesFields, func(ctx context.Context, q types.AggQuery) ([]types.Aggregation, error) {
				return germline.AggregateOccurrences(ctx, 1, 1, 1, q)
			}))
		assert.Equal(t, []types.Aggregation{{Bucket: "GPEPI", Label: "GPEPI", Count: 1}, {Bucket: "GPONC", Label: "GPONC", Count: 2}},
			aggregateTenantGenePanel(t, ctx, types.SomaticSNVOccurrencesFields, func(ctx context.Context, q types.AggQuery) ([]types.Aggregation, error) {
				return somatic.AggregateOccurrences(ctx, 1, 1, 1, q)
			}))

		sqon := &types.Sqon{Op: "in", Content: types.LeafContent{Field: "tenant_gene_panel", Value: []any{"GPEPI"}}}
		countQuery, err := types.NewOccurrenceCountQueryFromSqon(sqon, types.GermlineSNVOccurrencesFields)
		require.NoError(t, err)
		count, err := germline.CountOccurrences(ctx, 1, 1, 1, countQuery)
		require.NoError(t, err)
		assert.EqualValues(t, 2, count.Count)
	})
}

func Test_PutGenePanels_ReuploadUpdatesTheTenantGenePanelFacet(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: genePanelsFixtureDB, Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		tenant := genePanelUploadTenant(t, env)
		router := genePanelUploadRouter(env)
		require.Equal(t, http.StatusOK, putGenePanelFile(t, router, tenant, "", "symbol\tpanels\nBRAF\tGPEPI,GPONC\n").Code)
		require.Equal(t, http.StatusOK, putGenePanelFile(t, router, tenant, "", "symbol\tpanels\nTP53\tGPONC\n").Code)

		ctx := bindTenantToGenePanelsFixture(t, env, tenant)
		germline := starrocks.NewGermlineSNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})

		// GPEPI is not in the second file, so it keeps BRAF; GPONC now holds TP53 only (loci 1000 and 1001).
		assert.Equal(t, []types.Aggregation{{Bucket: "GPEPI", Label: "GPEPI", Count: 2}, {Bucket: "GPONC", Label: "GPONC", Count: 2}},
			aggregateTenantGenePanel(t, ctx, types.GermlineSNVOccurrencesFields, func(ctx context.Context, q types.AggQuery) ([]types.Aggregation, error) {
				return germline.AggregateOccurrences(ctx, 1, 1, 1, q)
			}))
	})
}

func callGenePanels(router *gin.Engine, method, path, body string) *httptest.ResponseRecorder {
	w := httptest.NewRecorder()
	router.ServeHTTP(w, httptest.NewRequest(method, path, strings.NewReader(body)))
	return w
}

func Test_ListGenePanelHgncChanges_MarksARenamedAndAWithdrawnGene(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "renamed_gene", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		tenant := genePanelUploadTenant(t, env)
		var id int
		require.NoError(t, env.Postgres.Raw("INSERT INTO panel (code, name_en, type_code, tenant_code) VALUES ('GPOLD', 'Old', 'uploaded', ?) RETURNING id", tenant).Scan(&id).Error)
		testutils.InsertPanelVersion(t, env.Postgres, id, 1, map[string]string{"ENSG00000000460": "C1orf112", "ENSG99": "GONE1", "ENSG98": "NOHGNC1"})
		require.NoError(t, env.Postgres.Exec("UPDATE panel_version_gene SET hgnc_id = 'HGNC:1' WHERE symbol = 'GONE1' AND panel_version_id IN (SELECT id FROM panel_version WHERE panel_id = ?)", id).Error)

		w := callGenePanels(genePanelUploadRouter(env), http.MethodGet, "/"+tenant+"/gene_panels/hgnc_changes", "")

		assert.Equal(t, http.StatusOK, w.Code)
		assert.JSONEq(t, fmt.Sprintf(`[
			{"ensembl_id":"ENSG00000000460","symbol":"C1orf112","status":"renamed","current_symbol":"FIRRM","panel_ids":[%[1]d]},
			{"ensembl_id":"ENSG99","symbol":"GONE1","status":"withdrawn","panel_ids":[%[1]d]}
		]`, id), w.Body.String())
	})
}
