package server

import (
	"context"
	"errors"
	"fmt"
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

func (m *mockGeneCoverageReader) ExportGeneCoverage(_ context.Context, _ types.GeneCoverageSample, _ types.GeneCoverageQuery, each func(types.GeneCoverage) error) error {
	if m.err != nil {
		return m.err
	}
	for _, gene := range m.genes {
		if err := each(gene); err != nil {
			return err
		}
	}
	return nil
}

func (m *mockGeneCoverageReader) FindGeneCoverageGenes(context.Context, types.GeneCoverageSample, []string) ([]types.GeneCoverage, error) {
	return m.genes, m.err
}

func serveGeneCoverage(repo geneCoverageReader, method string, path string, body string) *httptest.ResponseRecorder {
	router := gin.New()
	router.POST("/:tenant/cases/:case_id/:seq_id/gene_coverage/list", ListGeneCoverageHandler(repo))
	router.POST("/:tenant/cases/:case_id/:seq_id/gene_coverage/summary", SummarizeGeneCoverageHandler(repo))
	router.GET("/:tenant/cases/:case_id/:seq_id/gene_coverage/panels", ListGeneCoveragePanelsHandler(repo))
	router.POST("/:tenant/cases/:case_id/:seq_id/gene_coverage/export", ExportGeneCoverageHandler(repo))
	router.POST("/:tenant/cases/:case_id/:seq_id/gene_coverage/match", MatchGeneCoverageHandler(repo))
	req := httptest.NewRequest(method, "/radiant/cases/"+path, strings.NewReader(body))
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	return w
}

var germlineCoverageSample = &types.GeneCoverageSample{SeqID: 1, HistologyCode: "normal"}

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
	for _, path := range []string{"1/1/gene_coverage/list", "1/1/gene_coverage/summary", "1/1/gene_coverage/export"} {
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

func Test_ExportGeneCoverageHandler_WritesTheCSV(t *testing.T) {
	repo := &mockGeneCoverageReader{sample: germlineCoverageSample, genes: []types.GeneCoverage{{
		Symbol: "CDKL5", EnsemblGeneID: "ENSG00000008086", Chromosome: "X", Size: 1000, AverageCoverage: 61.5, Status: "warning",
		Coverage: map[string]float64{"5": 99.8, "15": 97, "30": 95, "50": 50, "100": 25, "200": 10, "300": 0, "400": 0, "500": 0, "1000": 0},
	}}}

	w := serveGeneCoverage(repo, http.MethodPost, "1/1/gene_coverage/export", `{"criteria":{"depth":15}}`)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.Equal(t, "text/csv; charset=utf-8", w.Header().Get("Content-Type"))
	assert.Equal(t, "\ufeff"+
		"gene,ensembl_gene_id,chromosome,status,size_bp,mean_coverage,pct_5x,pct_15x,pct_30x,pct_50x,pct_100x,pct_200x,pct_300x,pct_400x,pct_500x,pct_1000x,depth,completeness\r\n"+
		"CDKL5,ENSG00000008086,X,warning,1000,61.5,99.8,97,95,50,25,10,0,0,0,0,15,98\r\n", w.Body.String())
}

func Test_ExportGeneCoverageHandler_RepositoryError_500(t *testing.T) {
	repo := &mockGeneCoverageReader{sample: germlineCoverageSample, err: errors.New("boom")}

	w := serveGeneCoverage(repo, http.MethodPost, "1/1/gene_coverage/export", `{}`)

	assert.Equal(t, http.StatusInternalServerError, w.Code)
	assert.Equal(t, "application/json; charset=utf-8", w.Header().Get("Content-Type"))
	assert.JSONEq(t, `{"status":500,"message":"Internal Server Error"}`, w.Body.String())
}

func Test_MatchGeneCoverageHandler_SplitsTheEntries(t *testing.T) {
	repo := &mockGeneCoverageReader{sample: germlineCoverageSample, genes: []types.GeneCoverage{{Symbol: "BRCA1", EnsemblGeneID: "ENSG00000012048"}}}

	w := serveGeneCoverage(repo, http.MethodPost, "1/1/gene_coverage/match", `{"genes":[" brca1 ","BRCAX","BRCA1"]}`)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, `{"matched":[{"entry":"brca1","symbol":"BRCA1"}],"unmatched":["BRCAX"]}`, w.Body.String())
}

func Test_GeneCoverageHandlers_GenesCap_20000(t *testing.T) {
	genesBody := func(count int) string {
		genes := make([]string, count)
		for i := range genes {
			genes[i] = fmt.Sprintf(`"GENE%d"`, i)
		}
		return `{"genes":[` + strings.Join(genes, ",") + `]}`
	}
	for _, route := range []string{"export", "match"} {
		atMax := serveGeneCoverage(&mockGeneCoverageReader{sample: germlineCoverageSample}, http.MethodPost, "1/1/gene_coverage/"+route, genesBody(20000))
		pastMax := serveGeneCoverage(&mockGeneCoverageReader{sample: germlineCoverageSample}, http.MethodPost, "1/1/gene_coverage/"+route, genesBody(20001))

		assert.Equal(t, http.StatusOK, atMax.Code, route)
		assert.Equal(t, http.StatusBadRequest, pastMax.Code, route)
	}
}

func Test_MatchGeneCoverageHandler_NoEntry_400(t *testing.T) {
	for _, body := range []string{`{"genes":[]}`, `{"genes":[" ",""]}`} {
		w := serveGeneCoverage(&mockGeneCoverageReader{sample: germlineCoverageSample}, http.MethodPost, "1/1/gene_coverage/match", body)

		assert.Equal(t, http.StatusBadRequest, w.Code, body)
	}
}
