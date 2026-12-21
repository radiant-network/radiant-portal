package main

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/repository/starrocks"
	"github.com/radiant-network/radiant-api/internal/server"
	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
)

func Test_ListGeneCoverageHandler(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_coverage"}, func(t *testing.T, env *testutils.Env) {
		repo := starrocks.NewGeneCoverageRepository(database.StarrocksDB{DB: env.Starrocks})
		router := tenantRouter()
		router.POST("/:tenant/cases/:case_id/:seq_id/gene_coverage/list", server.ListGeneCoverageHandler(repo))

		body := `{"criteria":{"depth":15,"completeness":100},"search_criteria":[{"field":"gene","operator":"starts_with","value":["cdk"]}],"limit":10}`
		req := httptest.NewRequest(http.MethodPost, "/radiant/cases/1/1/gene_coverage/list", strings.NewReader(body))
		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusOK, w.Code)
		assert.JSONEq(t, `{"count":1,"list":[{
			"symbol":"CDKL5","ensembl_gene_id":"ENSG00000008086","chromosome":"X","size":1000,"average_coverage":61,
			"coverage":{"5":99.8,"15":97,"30":95,"50":50,"100":25,"200":10,"300":0,"400":0,"500":0,"1000":0},
			"status":"warning","status_by_depth":{"5":"warning","15":"warning"}
		}]}`, w.Body.String())
	})
}
