package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/repository/postgres"
	"github.com/radiant-network/radiant-api/internal/repository/starrocks"
	"github.com/radiant-network/radiant-api/internal/server"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// analysisCatalogRouter mirrors production's wiring, reading through the radiant_jdbc federation
// (unbindTenant): the single-database fixture has no <code>_tenant views. A test that keeps an
// analysis or a lab row runs ExclusivePostgres: with no tenant bound, the case filters list them all.
func analysisCatalogRouter(env *testutils.Env) *gin.Engine {
	authRepo := postgres.NewAuthRepository(database.PostgresDB{DB: env.Postgres})
	readRepo := starrocks.NewAnalysisCatalogRepository(database.StarrocksDB{DB: env.Starrocks})
	writeRepo := postgres.NewAnalysisCatalogRepository(database.PostgresDB{DB: env.Postgres})
	terms := starrocks.NewTermsRepository(database.StarrocksDB{DB: env.Starrocks})
	auth := &testutils.MockAuth{Id: taraID}
	gate := server.RequireAction(auth, authRepo, types.ActionManageAnalysisCatalog)

	router := gin.Default()
	group := router.Group("/:tenant/analysis_catalog")
	group.Use(server.Locale(), server.RequireTenantAccess(auth, authRepo), unbindTenant)
	group.GET("", gate, server.ListAnalysisCatalogHandler(readRepo))
	group.GET("/:code", gate, server.GetAnalysisCatalogHandler(readRepo))
	group.POST("", gate, server.PostAnalysisCatalogHandler(writeRepo, terms))
	group.PUT("/:code", gate, server.PutAnalysisCatalogHandler(writeRepo, terms))
	group.DELETE("/:code", gate, server.DeleteAnalysisCatalogHandler(writeRepo))
	return router
}

func serveAnalysisCatalog(router *gin.Engine, method, path, body string) *httptest.ResponseRecorder {
	req, _ := http.NewRequest(method, "/radiant/analysis_catalog"+path, strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	return w
}

func Test_AnalysisCatalog_CreateGetUpdateDelete(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		defer env.Postgres.Exec("DELETE FROM analysis_catalog WHERE code = 'ZZ-INT-CRUD'")
		router := analysisCatalogRouter(env)

		w := serveAnalysisCatalog(router, "POST", "", `{"code":"ZZ-INT-CRUD","name_en":"Before","name_fr":"Avant",
			"case_type_code":"germline","diagnosis_lab_codes":[" LDM-CHUSJ ","LDM-CHOP"],
			"primary_condition":" MONDO:0000001","phenotype_ids":["HP:0000003 ","HP:0000001"]}`)
		require.Equal(t, http.StatusCreated, w.Code, w.Body.String())
		assert.Empty(t, w.Body.String())

		w = serveAnalysisCatalog(router, "GET", "/zz-int-crud", "")
		require.Equal(t, http.StatusOK, w.Code)
		assert.JSONEq(t, `{
			"code":"ZZ-INT-CRUD","name_en":"Before","name_fr":"Avant","case_type_code":"germline",
			"priority_code":"routine",
			"primary_condition":{"id":"MONDO:0000001","name":"blood group incompatibility"},
			"diagnosis_labs":[
				{"code":"LDM-CHOP","name":"Molecular Diagnostic Laboratory, CHOP"},
				{"code":"LDM-CHUSJ","name":"Laboratoire de diagnostic moléculaire, CHU Sainte-Justine"}],
			"phenotypes":[{"id":"HP:0000003","name":"Multicystic kidney dysplasia"},{"id":"HP:0000001","name":"Nocturia"}],
			"panel":null}`, w.Body.String())

		require.NoError(t, env.Postgres.Exec(`UPDATE analysis_catalog SET description = 'Kept',
			panel_id = (SELECT id FROM panel WHERE code = 'EPILEP') WHERE code = 'ZZ-INT-CRUD'`).Error)
		w = serveAnalysisCatalog(router, "PUT", "/zz-int-crud", `{"name_en":"After","name_fr":"Après","case_type_code":"somatic",
			"priority_code":"urgent","diagnosis_lab_codes":["LDM-CHOP"],"phenotype_ids":["HP:0000001","HP:0000003"]}`)
		require.Equal(t, http.StatusOK, w.Code, w.Body.String())
		assert.Empty(t, w.Body.String())

		w = serveAnalysisCatalog(router, "GET", "/ZZ-INT-CRUD", "")
		require.Equal(t, http.StatusOK, w.Code)
		assert.JSONEq(t, `{
			"code":"ZZ-INT-CRUD","name_en":"After","name_fr":"Après","case_type_code":"somatic","priority_code":"urgent",
			"primary_condition":null,
			"diagnosis_labs":[{"code":"LDM-CHOP","name":"Molecular Diagnostic Laboratory, CHOP"}],
			"phenotypes":[{"id":"HP:0000001","name":"Nocturia"},{"id":"HP:0000003","name":"Multicystic kidney dysplasia"}],
			"panel":{"code":"EPILEP","name":"Epilepsy"},"description":"Kept"}`, w.Body.String())

		// Seeded case 1 is a WGA case.
		w = serveAnalysisCatalog(router, "DELETE", "/WGA", "")
		assert.Equal(t, http.StatusConflict, w.Code)
		assert.JSONEq(t, `{"status":409,"message":"the analysis is used by at least one case, so it cannot be deleted"}`, w.Body.String())

		w = serveAnalysisCatalog(router, "DELETE", "/zz-int-crud", "")
		require.Equal(t, http.StatusNoContent, w.Code)
		assert.Empty(t, w.Body.String())
		assert.Equal(t, http.StatusNotFound, serveAnalysisCatalog(router, "GET", "/ZZ-INT-CRUD", "").Code)
		assert.Equal(t, http.StatusNotFound, serveAnalysisCatalog(router, "DELETE", "/ZZ-INT-CRUD", "").Code)
	})
}

func Test_AnalysisCatalog_Create_CodeTakenWithAnotherCase_Conflict(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		defer env.Postgres.Exec("DELETE FROM analysis_catalog WHERE code = 'wga'")

		// WGA is seeded in radiant.
		w := serveAnalysisCatalog(analysisCatalogRouter(env), "POST", "",
			`{"code":"wga","name_en":"x","name_fr":"x","case_type_code":"germline","diagnosis_lab_codes":["LDM-CHUSJ"]}`)

		assert.Equal(t, http.StatusConflict, w.Code)
		assert.JSONEq(t, `{"status":409,"message":"an analysis with the same code already exists in this tenant","detail":{"field":"code"}}`, w.Body.String())
	})
}

func Test_AnalysisCatalog_Create_UnknownMondo_Unprocessable(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		defer env.Postgres.Exec("DELETE FROM analysis_catalog WHERE code = 'ZZ-INT-MONDO'")

		w := serveAnalysisCatalog(analysisCatalogRouter(env), "POST", "", `{"code":"ZZ-INT-MONDO","name_en":"x","name_fr":"x",
			"case_type_code":"germline","diagnosis_lab_codes":["LDM-CHUSJ"],"primary_condition":"MONDO:9999999"}`)

		assert.Equal(t, http.StatusUnprocessableEntity, w.Code)
		assert.JSONEq(t, `{"status":422,"message":"primary_condition: unknown MONDO:9999999","detail":{"field":"primary_condition"}}`, w.Body.String())
	})
}

func Test_AnalysisCatalog_Create_UnknownHPO_Unprocessable(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		defer env.Postgres.Exec("DELETE FROM analysis_catalog WHERE code = 'ZZ-INT-HPO'")

		w := serveAnalysisCatalog(analysisCatalogRouter(env), "POST", "", `{"code":"ZZ-INT-HPO","name_en":"x","name_fr":"x",
			"case_type_code":"germline","diagnosis_lab_codes":["LDM-CHUSJ"],"phenotype_ids":["HP:0000001","HP:9999999"]}`)

		assert.Equal(t, http.StatusUnprocessableEntity, w.Code)
		assert.JSONEq(t, `{"status":422,"message":"phenotype_ids: unknown HP:9999999","detail":{"field":"phenotype_ids"}}`, w.Body.String())
	})
}

func Test_AnalysisCatalog_Create_NotADiagnosticLabOfTheTenant_Unprocessable(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		defer env.Postgres.Exec("DELETE FROM analysis_catalog WHERE code = 'ZZ-INT-LAB'")
		defer env.Postgres.Exec("DELETE FROM organization WHERE code = 'ZZ_B_LAB'")
		require.NoError(t, env.Postgres.Exec(`INSERT INTO organization (code, name, category_code, tenant_code)
			VALUES ('ZZ_B_LAB', 'Tenant B lab', 'diagnostic_laboratory', 'tenant_b')`).Error)

		// CHOP is a healthcare provider of radiant, ZZ_B_LAB a laboratory of tenant_b.
		w := serveAnalysisCatalog(analysisCatalogRouter(env), "POST", "", `{"code":"ZZ-INT-LAB","name_en":"x","name_fr":"x",
			"case_type_code":"germline","diagnosis_lab_codes":["LDM-CHUSJ","CHOP","ZZ_B_LAB"]}`)

		assert.Equal(t, http.StatusUnprocessableEntity, w.Code)
		assert.JSONEq(t, `{"status":422,"message":"diagnosis_lab_codes: unknown CHOP, ZZ_B_LAB","detail":{"field":"diagnosis_lab_codes"}}`, w.Body.String())
	})
}

func Test_AnalysisCatalog_Create_NoLab_BadRequest(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		w := serveAnalysisCatalog(analysisCatalogRouter(env), "POST", "",
			`{"code":"ZZ-INT-NOLAB","name_en":"x","name_fr":"x","case_type_code":"germline","diagnosis_lab_codes":[]}`)

		assert.Equal(t, http.StatusBadRequest, w.Code)
		assert.JSONEq(t, `{"status":400,"message":"diagnosis_lab_codes must list at least one laboratory"}`, w.Body.String())
	})
}

func Test_AnalysisCatalog_Update_UnknownCode_NotFound(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		w := serveAnalysisCatalog(analysisCatalogRouter(env), "PUT", "/ZZ-INT-NONE",
			`{"name_en":"x","name_fr":"x","case_type_code":"germline","diagnosis_lab_codes":["LDM-CHUSJ"]}`)

		assert.Equal(t, http.StatusNotFound, w.Code)
	})
}

func Test_AnalysisCatalog_List_SortedByCodeWithLocalizedPanelName(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		req, _ := http.NewRequest("GET", "/radiant/analysis_catalog", nil)
		req.Header.Set("Accept-Language", "fr")
		w := httptest.NewRecorder()
		analysisCatalogRouter(env).ServeHTTP(w, req)
		require.Equal(t, http.StatusOK, w.Code)

		var analyses []json.RawMessage
		require.NoError(t, json.Unmarshal(w.Body.Bytes(), &analyses))
		codes := make([]string, len(analyses))
		wga := ""
		for i, raw := range analyses {
			var analysis types.AnalysisCatalogResult
			require.NoError(t, json.Unmarshal(raw, &analysis))
			codes[i] = strings.ToLower(analysis.Code)
			if analysis.Code == "WGA" {
				wga = string(raw)
			}
		}
		assert.True(t, slices.IsSorted(codes), "sorted by code: %v", codes)
		assert.JSONEq(t, `{"code":"WGA","name_en":"Whole Genome Analysis","name_fr":"Analyse du génome entier",
			"priority_code":"routine","primary_condition":null,"diagnosis_labs":[],"phenotypes":[],
			"panel":{"code":"EPILEP","name":"Épilepsie"},"description":"A description of this analysis"}`, wga)
	})
}
