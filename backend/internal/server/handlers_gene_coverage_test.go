package server

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/stretchr/testify/assert"
)

type mockGeneCoverageReader struct {
	sample *types.GeneCoverageSample
	genes  []types.GeneCoverage
	err    error
}

func (m *mockGeneCoverageReader) GetGeneCoverageSample(context.Context, int, int) (*types.GeneCoverageSample, error) {
	return m.sample, nil
}

func (m *mockGeneCoverageReader) ListGeneCoverage(context.Context, types.GeneCoverageSample, types.GeneCoverageQuery) ([]types.GeneCoverage, int64, error) {
	return m.genes, int64(len(m.genes)), m.err
}

func (m *mockGeneCoverageReader) SummarizeGeneCoverage(_ context.Context, _ types.GeneCoverageSample, query types.GeneCoverageQuery) (*types.GeneCoverageSummary, error) {
	return &types.GeneCoverageSummary{CountByStatus: map[types.CoverageStatus]int64{"pass": 0}, Rule: query.AppliedRule()}, m.err
}

func (m *mockGeneCoverageReader) ListGeneCoveragePanels(context.Context, types.GeneCoverageSample) ([]types.GeneCoveragePanel, error) {
	return nil, m.err
}

func serveGeneCoverage(repo geneCoverageReader, method string, path string, body string) *httptest.ResponseRecorder {
	router := gin.New()
	router.POST("/:tenant/cases/:case_id/:seq_id/gene_coverage/list", ListGeneCoverageHandler(repo))
	router.POST("/:tenant/cases/:case_id/:seq_id/gene_coverage/summary", SummarizeGeneCoverageHandler(repo))
	router.GET("/:tenant/cases/:case_id/:seq_id/gene_coverage/panels", ListGeneCoveragePanelsHandler(repo))
	req := httptest.NewRequest(method, "/radiant/cases/"+path, strings.NewReader(body))
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	return w
}

var germlineCoverageSample = &types.GeneCoverageSample{SeqID: 1, CaseTypeCode: "germline", HistologyCode: "normal"}

func Test_ListGeneCoverageHandler_ReturnsGenes(t *testing.T) {
	repo := &mockGeneCoverageReader{sample: germlineCoverageSample, genes: []types.GeneCoverage{{
		Symbol: "SCN1A", EnsemblGeneID: "ENSG00000144285", Chromosome: "2", Size: 2000, AverageCoverage: 88.1,
		Coverage: map[string]float64{"5": 100}, Status: "warning", StatusByDepth: map[string]types.CoverageStatus{"5": "pass"},
	}}}

	w := serveGeneCoverage(repo, http.MethodPost, "1/1/gene_coverage/list", `{}`)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, `{"count":1,"list":[{"symbol":"SCN1A","ensembl_gene_id":"ENSG00000144285","chromosome":"2","size":2000,
		"average_coverage":88.1,"coverage":{"5":100},"status":"warning","status_by_depth":{"5":"pass"}}]}`, w.Body.String())
}

func Test_ListGeneCoverageHandler_NoCoverage_EmptyList(t *testing.T) {
	w := serveGeneCoverage(&mockGeneCoverageReader{sample: germlineCoverageSample}, http.MethodPost, "1/1/gene_coverage/list", `{}`)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, `{"list":[],"count":0}`, w.Body.String())
}

func Test_SummarizeGeneCoverageHandler_ReturnsTheAppliedRule(t *testing.T) {
	w := serveGeneCoverage(&mockGeneCoverageReader{sample: germlineCoverageSample}, http.MethodPost, "1/1/gene_coverage/summary", `{"criteria":{"depth":15}}`)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, `{"total":0,"count_by_status":{"pass":0},"rule":{
		"depths":[5,15,30,50,100,200,300,400,500,1000],"completeness_options":[100,98,95,90],
		"default":{"depth":30,"completeness":98},"applied":{"depth":15,"completeness":98},"warning_floor":95,
		"unmappable":{"average_coverage_below":5,"coverage_5x_below":10},
		"status_order":["fail","warning","unmappable","pass"]}}`, w.Body.String())
}

func Test_ListGeneCoveragePanelsHandler_NoPanel_EmptyList(t *testing.T) {
	w := serveGeneCoverage(&mockGeneCoverageReader{sample: germlineCoverageSample}, http.MethodGet, "1/1/gene_coverage/panels", "")

	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, `[]`, w.Body.String())
}

func Test_GeneCoverageHandlers_InvalidCriteria_400(t *testing.T) {
	repo := &mockGeneCoverageReader{sample: germlineCoverageSample}
	for _, path := range []string{"1/1/gene_coverage/list", "1/1/gene_coverage/summary"} {
		w := serveGeneCoverage(repo, http.MethodPost, path, `{"criteria":{"depth":20}}`)

		assert.Equal(t, http.StatusBadRequest, w.Code)
		assert.JSONEq(t, `{"status":400,"message":"depth 20 is not one of [5 15 30 50 100 200 300 400 500 1000]"}`, w.Body.String())
	}
}

func Test_GeneCoverageHandlers_SequencingNotInCase_404(t *testing.T) {
	w := serveGeneCoverage(&mockGeneCoverageReader{}, http.MethodGet, "1/4/gene_coverage/panels", "")

	assert.Equal(t, http.StatusNotFound, w.Code)
	assert.JSONEq(t, `{"status":404,"message":"sequencing not found"}`, w.Body.String())
}

func Test_GeneCoverageHandlers_InvalidSeqID_404(t *testing.T) {
	w := serveGeneCoverage(&mockGeneCoverageReader{}, http.MethodGet, "1/abc/gene_coverage/panels", "")

	assert.Equal(t, http.StatusNotFound, w.Code)
	assert.JSONEq(t, `{"status":404,"message":"seq_id not found"}`, w.Body.String())
}

func Test_GeneCoverageHandlers_RepositoryError_500(t *testing.T) {
	repo := &mockGeneCoverageReader{sample: germlineCoverageSample, err: errors.New("boom")}

	w := serveGeneCoverage(repo, http.MethodPost, "1/1/gene_coverage/list", `{}`)

	assert.Equal(t, http.StatusInternalServerError, w.Code)
	assert.JSONEq(t, `{"status":500,"message":"Internal Server Error"}`, w.Body.String())
}
