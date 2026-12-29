package main

import (
	"fmt"
	"math/rand"
	"net/http"
	"os"
	"testing"
	"time"

	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
)

func Test_SecureRoutes(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {

		os.Setenv("CORS_ALLOWED_ORIGINS", "*")
		defer os.Unsetenv("CORS_ALLOWED_ORIGINS")

		router := setupRouter(env.Starrocks, env.Postgres, true, "")
		randomPort := 10000 + rand.Intn(50000)

		srv := &http.Server{
			Addr:    fmt.Sprintf(":%d", randomPort),
			Handler: router,
		}
		go func() {
			_ = srv.ListenAndServe()
		}()
		defer srv.Close()

		time.Sleep(500 * time.Millisecond)

		// Run your HTTP request tests
		resp, err := http.Get(fmt.Sprintf("http://localhost:%d/status", randomPort))
		assert.NoError(t, err)
		assert.Equal(t, 200, resp.StatusCode)

		resp, err = http.Get(fmt.Sprintf("http://localhost:%d/config", randomPort))
		assert.NoError(t, err)
		assert.Equal(t, 200, resp.StatusCode)

		// Validate all the other routes are private

		// GET requests. Tenant-scoped routes now live under /{tenant}/; a missing token is
		// still rejected (401) by the Keycloak middleware before tenant resolution, so the
		// tenant segment value is irrelevant here. Global routes (users/*) stay at root.
		for _, route := range []string{
			"radiant/analysis_catalog",
			"radiant/analysis_catalog/WGA",
			"radiant/sequencing/1/details",
			"radiant/organizations",
			"radiant/patients/lookup?organization_code=CHUSJ&submitter_patient_id=MRN-283773",
			"radiant/case_groups/run_1",
			"radiant/roles",
			"radiant/roles/geneticist",
			"radiant/users",
			"radiant/access_logs",
			"radiant/access_logs/export",
			"radiant/cases/1",
			"radiant/cases/filters",
			"radiant/cases/autocomplete",
			"radiant/gene_panels",
			"radiant/gene_panels/list",
			"radiant/gene_panels/hgnc_changes",
			"radiant/gene_panels/1",
			"radiant/gene_panels/1/versions/1/genes",
			"radiant/patients/autocomplete",
			"radiant/patients/filters",
			"radiant/patients/0b8c3a52-6f2e-4b55-9d7a-2c1f0e4a9b31",
			"radiant/patients/0b8c3a52-6f2e-4b55-9d7a-2c1f0e4a9b31/external_records",
			"radiant/patients/0b8c3a52-6f2e-4b55-9d7a-2c1f0e4a9b31/processing_report/download_url",
			"radiant/patients/0b8c3a52-6f2e-4b55-9d7a-2c1f0e4a9b31/trial_eligibilities",
			"radiant/patients/0b8c3a52-6f2e-4b55-9d7a-2c1f0e4a9b31/tumor_board",
			"radiant/patients/0b8c3a52-6f2e-4b55-9d7a-2c1f0e4a9b31/tumor_board/deck/download_url",
			"radiant/patients/0b8c3a52-6f2e-4b55-9d7a-2c1f0e4a9b31/tumor_board/sessions/1/download_url",
			"radiant/cases/1/assignment_candidates",
			"radiant/genes/autocomplete",
			"radiant/hpo/autocomplete",
			"radiant/hpo/tree",
			"radiant/igv/1",
			"radiant/interpretations/pubmed/1",
			"radiant/interpretations/germline",
			"radiant/interpretations/somatic",
			"radiant/interpretations/v2/germline/1/1/1/1",
			"radiant/interpretations/v2/somatic/1/1/1/1",
			"radiant/mondo/autocomplete",
			"radiant/occurrences/germline/snv/1/1/1/1/expanded",
			"radiant/occurrences/germline/snv/1/1/1/reports/transcripts?locus_ids=1",
			"radiant/occurrences/somatic/snv/1/1/1/reports/transcripts?locus_ids=1",
			"radiant/occurrences/somatic/snv/1/1/1/1/expanded",
			"users/preferences/table_1",
			"value_sets/organization_category",
			"actions",
			"radiant/variants/germline/1/header",
			"radiant/variants/germline/1/overview",
			"radiant/variants/germline/1/consequences",
			"radiant/variants/germline/1/cases/count",
			"radiant/variants/germline/cases/filters",
			"radiant/variants/germline/1/conditions/omim",
			"radiant/variants/germline/1/conditions/clinvar",
			"radiant/variants/germline/1/external_frequencies",
			"radiant/variants/germline/1/internal_frequencies",
			"radiant/notes/1/1/1/10000",
			"radiant/cases/1/1/tasks_with_occurrences?data_type=germline_snv",
			"radiant/cases/1/1/gene_coverage/panels",
		} {
			resp, err = http.Get(fmt.Sprintf("http://localhost:%d/%s", randomPort, route))
			assert.NoError(t, err)
			assert.Equal(t, 401, resp.StatusCode)
		}

		// POST requests
		for _, route := range []string{
			"radiant/analysis_catalog",
			"radiant/organizations",
			"radiant/case_groups",
			"radiant/case_groups/run_1/notify",
			"radiant/roles",
			"radiant/users",
			"radiant/cases/search",
			"radiant/cases/1/1/gene_coverage/list",
			"radiant/cases/1/1/gene_coverage/summary",
			"radiant/cases/1/1/gene_coverage/export",
			"radiant/cases/1/1/gene_coverage/match",
			"radiant/patients/search",
			"radiant/genes/search",
			"radiant/interpretations/v2/germline/1/1/1/1",
			"radiant/interpretations/v2/somatic/1/1/1/1",
			"radiant/occurrences/germline/snv/1/1/1/count",
			"radiant/occurrences/germline/snv/1/1/1/list",
			"radiant/occurrences/germline/snv/1/1/1/aggregate",
			"radiant/occurrences/germline/snv/1/1/1/statistics",
			"radiant/occurrences/germline/snv/1/1/1/search",
			"radiant/occurrences/somatic/snv/1/1/1/count",
			"radiant/occurrences/somatic/snv/1/1/1/list",
			"radiant/occurrences/somatic/snv/1/1/1/search",
			"radiant/occurrences/somatic/snv/1/1/1/aggregate",
			"radiant/occurrences/somatic/snv/1/1/1/statistics",
			"radiant/occurrences/germline/cnv/1/1/1/list",
			"radiant/occurrences/somatic/cnv/1/1/1/list",
			"radiant/occurrences/flags/1/1/1/10000",
			"users/preferences/table_1",
			"radiant/variants/germline/1/cases/interpreted",
			"radiant/variants/germline/1/cases/uninterpreted",
			"radiant/notes",
			"radiant/gene_panels",
			"radiant/gene_panels/match",
			"radiant/gene_panels/export",
			"radiant/gene_panels/1/versions",
		} {
			resp, err = http.Post(fmt.Sprintf("http://localhost:%d/%s", randomPort, route), "application/json", nil)
			assert.NoError(t, err)
			assert.Equal(t, 401, resp.StatusCode)
		}

		// DELETE requests
		for _, route := range []string{
			"radiant/analysis_catalog/WGA",
			"radiant/gene_panels/1",
			"radiant/occurrences/flags/1/1/1/10000",
			"radiant/roles/researcher",
			"radiant/users/b3f1-keycloak-sub",
		} {
			req, err := http.NewRequest(http.MethodDelete, fmt.Sprintf("http://localhost:%d/%s", randomPort, route), nil)
			assert.NoError(t, err)
			resp, err = http.DefaultClient.Do(req)
			assert.NoError(t, err)
			assert.Equal(t, 401, resp.StatusCode)
		}

		// PUT requests
		for _, route := range []string{
			"radiant/analysis_catalog/WGA",
			"radiant/gene_panels/1",
			"radiant/organizations/CHOP",
			"radiant/roles/researcher",
			"radiant/users/b3f1-keycloak-sub",
			"radiant/patients/batch",
			"radiant/samples/batch",
			"radiant/sequencing/batch",
			"radiant/cases/batch",
			"radiant/cases/1/assignments",
		} {
			req, err := http.NewRequest(http.MethodPut, fmt.Sprintf("http://localhost:%d/%s", randomPort, route), nil)
			assert.NoError(t, err)
			resp, err = http.DefaultClient.Do(req)
			assert.NoError(t, err)
			assert.Equal(t, 401, resp.StatusCode)
		}

		// PATCH requests
		for _, route := range []string{
			"radiant/cases/batch",
			"radiant/cases/status",
			"radiant/cases/1",
		} {
			req, err := http.NewRequest(http.MethodPatch, fmt.Sprintf("http://localhost:%d/%s", randomPort, route), nil)
			assert.NoError(t, err)
			resp, err = http.DefaultClient.Do(req)
			assert.NoError(t, err)
			assert.Equal(t, 401, resp.StatusCode)
		}
	})
}

func TestMain(m *testing.M) {
	testutils.StartAllContainers()
	code := m.Run()
	testutils.StopAllContainers()
	os.Exit(code)
}
