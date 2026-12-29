package server

import (
	"bytes"
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/xuri/excelize/v2"
)

// serveGenePanel serves handler at route, a path under /:tenant/gene_panels, and calls it at path.
func serveGenePanel(handler gin.HandlerFunc, method, route, path, body string) *httptest.ResponseRecorder {
	router := gin.New()
	router.Use(Locale())
	group := router.Group("/:tenant/gene_panels")
	group.Use(func(c *gin.Context) { c.Set(TenantContextKey, c.Param("tenant")) })
	group.Handle(method, route, handler)
	w := httptest.NewRecorder()
	router.ServeHTTP(w, httptest.NewRequest(method, "/radiant/gene_panels"+path, strings.NewReader(body)))
	return w
}

type mockGenePanels struct {
	err       error
	panels    []types.GenePanelSummary
	details   map[int]*types.GenePanelDetail
	genes     []types.GenePanelVersionGene
	match     *types.GenePanelMatch
	result    *types.GenePanelWriteResult
	gotTenant string
	gotUser   string
	gotGene   string
	gotID     int
	gotCreate types.CreateGenePanelRequest
	gotUpdate types.UpdateGenePanelRequest
	called    bool
}

func (m *mockGenePanels) ListPanels(_ context.Context, tenantCode, gene string) ([]types.GenePanelSummary, error) {
	m.gotTenant, m.gotGene = tenantCode, gene
	return m.panels, m.err
}

func (m *mockGenePanels) GetPanel(_ context.Context, _ string, panelID int) (*types.GenePanelDetail, error) {
	if panel, ok := m.details[panelID]; ok {
		return panel, m.err
	}
	return nil, types.ErrGenePanelNotFound
}

func (m *mockGenePanels) GetVersionGenes(_ context.Context, _ string, _, _ int) ([]types.GenePanelVersionGene, error) {
	return m.genes, m.err
}

func (m *mockGenePanels) Match(_ context.Context, _ []string) (*types.GenePanelMatch, error) {
	return m.match, m.err
}

func (m *mockGenePanels) Create(_ context.Context, tenantCode, userID string, req types.CreateGenePanelRequest) (*types.GenePanelWriteResult, error) {
	m.called, m.gotTenant, m.gotUser, m.gotCreate = true, tenantCode, userID, req
	return m.result, m.err
}

func (m *mockGenePanels) UpdatePanel(_ context.Context, _ string, panelID int, req types.UpdateGenePanelRequest) error {
	m.called, m.gotID, m.gotUpdate = true, panelID, req
	return m.err
}

func (m *mockGenePanels) Publish(_ context.Context, _, userID string, panelID int, _ types.PublishGenePanelVersionRequest) (*types.GenePanelWriteResult, error) {
	m.called, m.gotUser, m.gotID = true, userID, panelID
	return m.result, m.err
}

func (m *mockGenePanels) Delete(_ context.Context, _ string, panelID int) (*types.GenePanelWriteResult, error) {
	m.called, m.gotID = true, panelID
	return m.result, m.err
}

var genePanelUser = &testutils.MockAuth{Id: "user-1"}

func Test_ListGenePanelsHandler_PassesTheTrimmedGene(t *testing.T) {
	panels := &mockGenePanels{panels: []types.GenePanelSummary{{ID: 1, Code: "EPI", NameEn: "Epilepsy", Version: 2, GeneCount: 3, MatchedGene: "SCN1A"}}}

	w := serveGenePanel(ListGenePanelsHandler(panels), http.MethodGet, "/list", "/list?gene=%20scn1a%20", "")

	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, `[{"id":1,"code":"EPI","name_en":"Epilepsy","name_fr":"","description":"","version":2,"version_author":"","gene_count":3,"matched_gene":"SCN1A"}]`, w.Body.String())
	assert.Equal(t, "radiant", panels.gotTenant)
	assert.Equal(t, "scn1a", panels.gotGene)
}

func Test_GetGenePanelHandler_AnUnknownPanelGives404(t *testing.T) {
	w := serveGenePanel(GetGenePanelHandler(&mockGenePanels{}), http.MethodGet, "/:panel_id", "/7", "")

	assert.Equal(t, http.StatusNotFound, w.Code)
	assert.JSONEq(t, `{"status":404,"message":"gene panel not found"}`, w.Body.String())
}

func Test_GetGenePanelHandler_AnIDThatCannotExistGives404(t *testing.T) {
	for _, id := range []string{"abc", "99999999999"} {
		w := serveGenePanel(GetGenePanelHandler(&mockGenePanels{}), http.MethodGet, "/:panel_id", "/"+id, "")

		assert.Equal(t, http.StatusNotFound, w.Code, id)
	}
}

func Test_GetGenePanelHandler_ReturnsThePanelWithItsVersions(t *testing.T) {
	created := time.Date(2026, 5, 4, 12, 0, 0, 0, time.UTC)
	panels := &mockGenePanels{details: map[int]*types.GenePanelDetail{7: {
		GenePanelSummary: types.GenePanelSummary{ID: 7, Code: "EPI", NameEn: "Epilepsy", Version: 1, GeneCount: 1},
		Versions:         []types.GenePanelVersion{{Version: 1, Note: "First.", CreatedOn: created, GeneCount: 1, Added: []types.GenePanelGene{}, Removed: []types.GenePanelGene{}}},
	}}}

	w := serveGenePanel(GetGenePanelHandler(panels), http.MethodGet, "/:panel_id", "/7", "")

	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, `{"id":7,"code":"EPI","name_en":"Epilepsy","name_fr":"","description":"","version":1,"version_author":"","gene_count":1,
		"versions":[{"version":1,"note":"First.","created_on":"2026-05-04T12:00:00Z","author":"","gene_count":1,"added":[],"removed":[]}]}`, w.Body.String())
}

func Test_GetGenePanelVersionGenesHandler_AnUnknownVersionGives404(t *testing.T) {
	w := serveGenePanel(GetGenePanelVersionGenesHandler(&mockGenePanels{err: types.ErrGenePanelVersionNotFound}),
		http.MethodGet, "/:panel_id/versions/:version/genes", "/7/versions/9/genes", "")

	assert.Equal(t, http.StatusNotFound, w.Code)
	assert.JSONEq(t, `{"status":404,"message":"gene panel version not found"}`, w.Body.String())
}

func Test_MatchGenePanelGenesHandler_WithoutInputsGives400(t *testing.T) {
	w := serveGenePanel(MatchGenePanelGenesHandler(&mockGenePanels{}), http.MethodPost, "/match", "/match", `{}`)

	assert.Equal(t, http.StatusBadRequest, w.Code)
}

const createGenePanelBody = `{"code":" rgdi ","name_en":" Label ","gene_ids":["ENSG1"],"note":"Initial version."}`

func Test_PostGenePanelHandler_CreatesWithTheNormalizedCodeAndTheCaller(t *testing.T) {
	panels := &mockGenePanels{result: &types.GenePanelWriteResult{ID: 7, Version: 1}}

	w := serveGenePanel(PostGenePanelHandler(panels, genePanelUser), http.MethodPost, "", "", createGenePanelBody)

	assert.Equal(t, http.StatusCreated, w.Code)
	assert.JSONEq(t, `{"id":7,"version":1,"filters_refreshed":false}`, w.Body.String())
	assert.Equal(t, "radiant", panels.gotTenant)
	assert.Equal(t, "user-1", panels.gotUser)
	assert.Equal(t, "RGDI", panels.gotCreate.Code.String())
	assert.Equal(t, "Label", panels.gotCreate.NameEn.String())
}

func Test_PostGenePanelHandler_WithoutGenesGives400(t *testing.T) {
	panels := &mockGenePanels{}

	w := serveGenePanel(PostGenePanelHandler(panels, genePanelUser), http.MethodPost, "", "", `{"code":"RGDI","name_en":"Label","gene_ids":[],"note":"x"}`)

	assert.Equal(t, http.StatusBadRequest, w.Code)
	assert.False(t, panels.called)
}

func Test_PostGenePanelHandler_ATakenCodeGives409OnTheCode(t *testing.T) {
	w := serveGenePanel(PostGenePanelHandler(&mockGenePanels{err: types.ErrGenePanelCodeExists}, genePanelUser), http.MethodPost, "", "", createGenePanelBody)

	assert.Equal(t, http.StatusConflict, w.Code)
	assert.JSONEq(t, `{"status":409,"message":"a gene panel with the same code already exists in this tenant","detail":{"field":"code"}}`, w.Body.String())
}

func Test_PostGenePanelHandler_UnknownGenesGive422WithTheirIDs(t *testing.T) {
	w := serveGenePanel(PostGenePanelHandler(&mockGenePanels{err: &types.UnknownGenesError{IDs: []string{"ENSG1"}}}, genePanelUser), http.MethodPost, "", "", createGenePanelBody)

	assert.Equal(t, http.StatusUnprocessableEntity, w.Code)
	assert.JSONEq(t, `{"status":422,"message":"gene_ids: unknown ENSG1","detail":{"gene_ids":["ENSG1"]}}`, w.Body.String())
}

func Test_PutGenePanelHandler_PassesTheFields(t *testing.T) {
	panels := &mockGenePanels{}

	w := serveGenePanel(PutGenePanelHandler(panels), http.MethodPut, "/:panel_id", "/7", `{"name_en":"New","description":"About"}`)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.Equal(t, 7, panels.gotID)
	assert.Equal(t, types.UpdateGenePanelRequest{NameEn: "New", Description: "About"}, panels.gotUpdate)
}

func Test_PutGenePanelHandler_ABlankLabelGives400(t *testing.T) {
	panels := &mockGenePanels{}

	w := serveGenePanel(PutGenePanelHandler(panels), http.MethodPut, "/:panel_id", "/7", `{"name_en":"  "}`)

	assert.Equal(t, http.StatusBadRequest, w.Code)
	assert.False(t, panels.called)
}

const publishGenePanelBody = `{"base_version":0,"gene_ids":["ENSG1"],"note":"Because."}`

func Test_PostGenePanelVersionHandler_AcceptsTheBaseVersionZero(t *testing.T) {
	panels := &mockGenePanels{result: &types.GenePanelWriteResult{ID: 7, Version: 1, FiltersRefreshed: true}}

	w := serveGenePanel(PostGenePanelVersionHandler(panels, genePanelUser), http.MethodPost, "/:panel_id/versions", "/7/versions", publishGenePanelBody)

	assert.Equal(t, http.StatusCreated, w.Code)
	assert.JSONEq(t, `{"id":7,"version":1,"filters_refreshed":true}`, w.Body.String())
	assert.Equal(t, "user-1", panels.gotUser)
}

func Test_PostGenePanelVersionHandler_WithoutANoteGives400(t *testing.T) {
	panels := &mockGenePanels{}

	w := serveGenePanel(PostGenePanelVersionHandler(panels, genePanelUser), http.MethodPost, "/:panel_id/versions", "/7/versions", `{"base_version":1,"gene_ids":["ENSG1"],"note":" "}`)

	assert.Equal(t, http.StatusBadRequest, w.Code)
	assert.False(t, panels.called)
}

func Test_PostGenePanelVersionHandler_WithoutABaseVersionGives400(t *testing.T) {
	w := serveGenePanel(PostGenePanelVersionHandler(&mockGenePanels{}, genePanelUser), http.MethodPost, "/:panel_id/versions", "/7/versions", `{"gene_ids":["ENSG1"],"note":"x"}`)

	assert.Equal(t, http.StatusBadRequest, w.Code)
}

func Test_PostGenePanelVersionHandler_AnotherVersionInTheMeantimeGives409(t *testing.T) {
	w := serveGenePanel(PostGenePanelVersionHandler(&mockGenePanels{err: types.ErrGenePanelVersionConflict}, genePanelUser), http.MethodPost, "/:panel_id/versions", "/7/versions", publishGenePanelBody)

	assert.Equal(t, http.StatusConflict, w.Code)
}

func Test_PostGenePanelVersionHandler_UnchangedGenesGive400(t *testing.T) {
	w := serveGenePanel(PostGenePanelVersionHandler(&mockGenePanels{err: types.ErrGenePanelUnchanged}, genePanelUser), http.MethodPost, "/:panel_id/versions", "/7/versions", publishGenePanelBody)

	assert.Equal(t, http.StatusBadRequest, w.Code)
}

func Test_DeleteGenePanelHandler_APanelInUseGives409WithTheAnalyses(t *testing.T) {
	w := serveGenePanel(DeleteGenePanelHandler(&mockGenePanels{err: &types.GenePanelInUseError{Analyses: []string{"WGA", "RGDI"}}}), http.MethodDelete, "/:panel_id", "/7", "")

	assert.Equal(t, http.StatusConflict, w.Code)
	assert.JSONEq(t, `{"status":409,"message":"the gene panel is used by the analysis catalog: WGA, RGDI","detail":{"analyses":["WGA","RGDI"]}}`, w.Body.String())
}

func Test_DeleteGenePanelHandler_OtherErrorGives500(t *testing.T) {
	w := serveGenePanel(DeleteGenePanelHandler(&mockGenePanels{err: errors.New("postgres down")}), http.MethodDelete, "/:panel_id", "/7", "")

	assert.Equal(t, http.StatusInternalServerError, w.Code)
	assert.JSONEq(t, `{"status":500,"message":"Internal Server Error"}`, w.Body.String())
}

type mockGenePanelExporter struct {
	exports     []types.GenePanelExport
	err         error
	gotVersions []int
}

func (m *mockGenePanelExporter) ExportPanel(_ context.Context, _ string, _ int, versions []int) ([]types.GenePanelExport, error) {
	m.gotVersions = versions
	return m.exports, m.err
}

func exportOf(version, genes int) types.GenePanelExport {
	return types.GenePanelExport{Panel: types.GenePanelSummary{ID: 7, Code: "EPI", NameEn: "Epilepsy"},
		Version: types.GenePanelVersion{Version: version, Genes: make([]types.GenePanelGene, genes)}}
}

func workbookSheets(t *testing.T, w *httptest.ResponseRecorder) []string {
	t.Helper()
	f, err := excelize.OpenReader(bytes.NewReader(w.Body.Bytes()))
	require.NoError(t, err)
	defer func() { _ = f.Close() }()
	return f.GetSheetList()
}

func Test_ExportGenePanelsHandler_ReturnsTheWorkbook(t *testing.T) {
	panels := &mockGenePanelExporter{exports: []types.GenePanelExport{exportOf(1, 1), exportOf(2, 1)}}

	w := serveGenePanel(ExportGenePanelsHandler(panels), http.MethodPost, "/export", "/export", `{"panels":[{"panel_id":7,"versions":[1,2]}]}`)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.Equal(t, []int{1, 2}, panels.gotVersions)
	assert.Equal(t, `attachment; filename="panels_EPI_v1_EPI_v2.xlsx"`, w.Header().Get("Content-Disposition"))
	assert.Equal(t, []string{"Panels", "Combined view", "EPI_v1", "EPI_v2"}, workbookSheets(t, w))
}

func Test_ExportGenePanelsHandler_TooManyGenesGives400(t *testing.T) {
	panels := &mockGenePanelExporter{exports: []types.GenePanelExport{exportOf(1, types.GenePanelExportMaxGenes+1)}}

	w := serveGenePanel(ExportGenePanelsHandler(panels), http.MethodPost, "/export", "/export", `{"panels":[{"panel_id":7}]}`)

	assert.Equal(t, http.StatusBadRequest, w.Code)
}

func Test_ExportGenePanelsHandler_AnUnknownVersionGives404(t *testing.T) {
	panels := &mockGenePanelExporter{err: types.ErrGenePanelVersionNotFound}

	w := serveGenePanel(ExportGenePanelsHandler(panels), http.MethodPost, "/export", "/export", `{"panels":[{"panel_id":7,"versions":[3]}]}`)

	assert.Equal(t, http.StatusNotFound, w.Code)
}

func Test_ExportGenePanelsHandler_WithoutPanelsGives400(t *testing.T) {
	w := serveGenePanel(ExportGenePanelsHandler(&mockGenePanelExporter{}), http.MethodPost, "/export", "/export", `{"panels":[]}`)

	assert.Equal(t, http.StatusBadRequest, w.Code)
}
