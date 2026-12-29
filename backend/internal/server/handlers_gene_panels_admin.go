package server

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/radiant-network/radiant-api/internal/report"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/internal/utils"
)

type genePanelLister interface {
	ListPanels(ctx context.Context, tenantCode, gene string) ([]types.GenePanelSummary, error)
}

// ListGenePanelsHandler
// @Summary List the gene panels of the tenant with their current version
// @Id listGenePanels
// @Description Returns every gene panel of the tenant, ordered by code, unpaged. With `gene`, returns only the
// @Description panels whose current version has this gene, by symbol or Ensembl gene ID, case ignored, and gives its
// @Description symbol in `matched_gene`. Requires the `can_manage_analysis_catalog` or the `can_view_kb` action.
// @Tags gene_panels
// @Security bearerauth
// @Param tenant path string true "Tenant code"
// @Param gene query string false "Gene symbol or Ensembl gene ID; keeps the panels that have it"
// @Produce json
// @Success 200 {array} types.GenePanelSummary
// @Failure 401 {object} types.ApiError
// @Failure 403 {object} types.ApiError
// @Failure 500 {object} types.ApiError
// @Header 500 {string} X-Correlation-ID "Unique id correlating this error with the server-side log entry"
// @Router /{tenant}/gene_panels/list [get]
func ListGenePanelsHandler(repo genePanelLister) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenant, err := GetTenant(c)
		if err != nil {
			HandleError(c, err)
			return
		}
		panels, err := repo.ListPanels(c.Request.Context(), *tenant, strings.TrimSpace(c.Query("gene")))
		if err != nil {
			HandleError(c, err)
			return
		}
		c.JSON(http.StatusOK, panels)
	}
}

type genePanelReader interface {
	GetPanel(ctx context.Context, tenantCode string, panelID int) (*types.GenePanelDetail, error)
}

// GetGenePanelHandler
// @Summary Get a gene panel with its version history
// @Id getGenePanel
// @Description Returns the panel and its versions, newest first, each with the genes added and removed since the
// @Description previous one. A panel of another tenant is not found. Requires the `can_manage_analysis_catalog` or the `can_view_kb` action.
// @Tags gene_panels
// @Security bearerauth
// @Param tenant path string true "Tenant code"
// @Param panel_id path int true "Gene panel ID"
// @Produce json
// @Success 200 {object} types.GenePanelDetail
// @Failure 401 {object} types.ApiError
// @Failure 403 {object} types.ApiError
// @Failure 404 {object} types.ApiError
// @Failure 500 {object} types.ApiError
// @Header 500 {string} X-Correlation-ID "Unique id correlating this error with the server-side log entry"
// @Router /{tenant}/gene_panels/{panel_id} [get]
func GetGenePanelHandler(repo genePanelReader) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenant, panelID, ok := genePanelParams(c)
		if !ok {
			return
		}
		panel, err := repo.GetPanel(c.Request.Context(), tenant, panelID)
		if err != nil {
			handleGenePanelError(c, err)
			return
		}
		c.JSON(http.StatusOK, panel)
	}
}

type genePanelVersionReader interface {
	GetVersionGenes(ctx context.Context, tenantCode string, panelID, version int) ([]types.GenePanelVersionGene, error)
}

// GetGenePanelVersionGenesHandler
// @Summary List the genes of a version of a gene panel
// @Id getGenePanelVersionGenes
// @Description Returns the genes ordered by symbol, as they were named when the version was saved, each with the
// @Description version since which the panel has it without interruption. Requires the `can_manage_analysis_catalog` or the `can_view_kb` action.
// @Tags gene_panels
// @Security bearerauth
// @Param tenant path string true "Tenant code"
// @Param panel_id path int true "Gene panel ID"
// @Param version path int true "Version number"
// @Produce json
// @Success 200 {array} types.GenePanelVersionGene
// @Failure 401 {object} types.ApiError
// @Failure 403 {object} types.ApiError
// @Failure 404 {object} types.ApiError
// @Failure 500 {object} types.ApiError
// @Header 500 {string} X-Correlation-ID "Unique id correlating this error with the server-side log entry"
// @Router /{tenant}/gene_panels/{panel_id}/versions/{version}/genes [get]
func GetGenePanelVersionGenesHandler(repo genePanelVersionReader) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenant, panelID, ok := genePanelParams(c)
		if !ok {
			return
		}
		version, err := strconv.Atoi(c.Param("version"))
		if err != nil {
			HandleNotFoundError(c, "gene panel version")
			return
		}
		genes, err := repo.GetVersionGenes(c.Request.Context(), tenant, panelID, version)
		if err != nil {
			handleGenePanelError(c, err)
			return
		}
		c.JSON(http.StatusOK, genes)
	}
}

type genePanelHgncReader interface {
	HgncChanges(ctx context.Context, tenantCode string) ([]types.GenePanelHgncChange, error)
}

// ListGenePanelHgncChangesHandler
// @Summary List the genes of the current versions that HGNC renamed or withdrew
// @Id listGenePanelHgncChanges
// @Description Returns each gene with the panels that have it. A gene is `renamed` when its current HGNC symbol is
// @Description not the one saved, `withdrawn` when HGNC no longer has it. Nothing is changed in the panels.
// @Description Requires the `can_manage_analysis_catalog` or the `can_view_kb` action.
// @Tags gene_panels
// @Security bearerauth
// @Param tenant path string true "Tenant code"
// @Produce json
// @Success 200 {array} types.GenePanelHgncChange
// @Failure 401 {object} types.ApiError
// @Failure 403 {object} types.ApiError
// @Failure 500 {object} types.ApiError
// @Header 500 {string} X-Correlation-ID "Unique id correlating this error with the server-side log entry"
// @Router /{tenant}/gene_panels/hgnc_changes [get]
func ListGenePanelHgncChangesHandler(panels genePanelHgncReader) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenant, err := GetTenant(c)
		if err != nil {
			HandleError(c, err)
			return
		}
		changes, err := panels.HgncChanges(c.Request.Context(), *tenant)
		if err != nil {
			HandleError(c, err)
			return
		}
		c.JSON(http.StatusOK, changes)
	}
}

type genePanelMatcher interface {
	Match(ctx context.Context, inputs []string) (*types.GenePanelMatch, error)
}

// MatchGenePanelGenesHandler
// @Summary Find the genes that a list names
// @Id matchGenePanelGenes
// @Description Splits the entries into those that name genes and the others. An entry is an Ensembl gene name or ID,
// @Description or a current or previous HGNC symbol that leads to one gene, case ignored. HGNC aliases are not
// @Description recognised. A symbol that several Ensembl genes share gives them all. Entries are trimmed and kept
// @Description once. Requires the `can_manage_analysis_catalog` action.
// @Tags gene_panels
// @Security bearerauth
// @Param tenant path string true "Tenant code"
// @Param message body types.GenePanelMatchBody true "Entries to look up"
// @Accept json
// @Produce json
// @Success 200 {object} types.GenePanelMatch
// @Failure 400 {object} types.ApiError
// @Failure 401 {object} types.ApiError
// @Failure 403 {object} types.ApiError
// @Failure 500 {object} types.ApiError
// @Header 500 {string} X-Correlation-ID "Unique id correlating this error with the server-side log entry"
// @Router /{tenant}/gene_panels/match [post]
func MatchGenePanelGenesHandler(panels genePanelMatcher) gin.HandlerFunc {
	return func(c *gin.Context) {
		var body types.GenePanelMatchBody
		if err := c.ShouldBindJSON(&body); err != nil {
			HandleValidationError(c, err)
			return
		}
		match, err := panels.Match(c.Request.Context(), body.Inputs)
		if err != nil {
			HandleError(c, err)
			return
		}
		c.JSON(http.StatusOK, match)
	}
}

type genePanelCreator interface {
	Create(ctx context.Context, tenantCode, userID string, req types.CreateGenePanelRequest) (*types.GenePanelWriteResult, error)
}

// PostGenePanelHandler
// @Summary Create a gene panel
// @Id createGenePanel
// @Description Creates a panel with its version 1. Requires the `can_manage_analysis_catalog` action.
// @Description
// @Description `code` is immutable, saved in upper case and unique per tenant, case-insensitive (409). `gene_ids`
// @Description holds at least one Ensembl gene ID, each known (422, the unknown ones in `detail.gene_ids`).
// @Description The filters use the change when the call returns, unless `filters_refreshed` is false: the
// @Description change is saved, and must not be sent again.
// @Tags gene_panels
// @Security bearerauth
// @Param tenant path string true "Tenant code"
// @Param message body types.CreateGenePanelRequest true "Gene panel to create"
// @Accept json
// @Produce json
// @Success 201 {object} types.GenePanelWriteResult
// @Failure 400 {object} types.ApiError
// @Failure 401 {object} types.ApiError
// @Failure 403 {object} types.ApiError
// @Failure 404 {object} types.ApiError
// @Failure 409 {object} types.ApiError
// @Failure 422 {object} types.ApiError
// @Failure 500 {object} types.ApiError
// @Header 500 {string} X-Correlation-ID "Unique id correlating this error with the server-side log entry"
// @Router /{tenant}/gene_panels [post]
func PostGenePanelHandler(panels genePanelCreator, auth utils.Auth) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req types.CreateGenePanelRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			HandleValidationError(c, err)
			return
		}
		if err := req.Validate(); err != nil {
			HandleValidationError(c, err)
			return
		}
		tenant, err := GetTenant(c)
		if err != nil {
			HandleError(c, err)
			return
		}
		userID, err := auth.RetrieveUserIdFromToken(c)
		if err != nil {
			HandleUnauthorizedError(c)
			return
		}
		result, err := panels.Create(c.Request.Context(), *tenant, *userID, req)
		if err != nil {
			handleGenePanelError(c, err)
			return
		}
		c.JSON(http.StatusCreated, result)
	}
}

type genePanelUpdater interface {
	UpdatePanel(ctx context.Context, tenantCode string, panelID int, req types.UpdateGenePanelRequest) error
}

// PutGenePanelHandler
// @Summary Edit the label and the description of a gene panel
// @Id updateGenePanel
// @Description Replaces the label and the description: an omitted optional field is cleared. The code and the genes
// @Description stay, and no version is created. Requires the `can_manage_analysis_catalog` action. Returns an empty 200.
// @Tags gene_panels
// @Security bearerauth
// @Param tenant path string true "Tenant code"
// @Param panel_id path int true "Gene panel ID"
// @Param message body types.UpdateGenePanelRequest true "Desired label and description"
// @Accept json
// @Produce json
// @Success 200
// @Failure 400 {object} types.ApiError
// @Failure 401 {object} types.ApiError
// @Failure 403 {object} types.ApiError
// @Failure 404 {object} types.ApiError
// @Failure 500 {object} types.ApiError
// @Header 500 {string} X-Correlation-ID "Unique id correlating this error with the server-side log entry"
// @Router /{tenant}/gene_panels/{panel_id} [put]
func PutGenePanelHandler(repo genePanelUpdater) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req types.UpdateGenePanelRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			HandleValidationError(c, err)
			return
		}
		tenant, panelID, ok := genePanelParams(c)
		if !ok {
			return
		}
		if err := repo.UpdatePanel(c.Request.Context(), tenant, panelID, req); err != nil {
			handleGenePanelError(c, err)
			return
		}
		c.Status(http.StatusOK)
	}
}

type genePanelPublisher interface {
	Publish(ctx context.Context, tenantCode, userID string, panelID int, req types.PublishGenePanelVersionRequest) (*types.GenePanelWriteResult, error)
}

// PostGenePanelVersionHandler
// @Summary Publish a new version of a gene panel
// @Id publishGenePanelVersion
// @Description Gives the panel the genes listed, as its next version. Requires the `can_manage_analysis_catalog` action.
// @Description
// @Description `base_version` is the version the change started from: 409 when it is no longer the current one, so
// @Description that nobody overwrites the version of someone else. A list with the genes of the current version gives
// @Description 400. `gene_ids` holds at least one Ensembl gene ID, each known or already in the panel (422, the
// @Description unknown ones in `detail.gene_ids`).
// @Description The filters use the change when the call returns, unless `filters_refreshed` is false: the
// @Description change is saved, and must not be sent again.
// @Tags gene_panels
// @Security bearerauth
// @Param tenant path string true "Tenant code"
// @Param panel_id path int true "Gene panel ID"
// @Param message body types.PublishGenePanelVersionRequest true "Genes of the new version"
// @Accept json
// @Produce json
// @Success 201 {object} types.GenePanelWriteResult
// @Failure 400 {object} types.ApiError
// @Failure 401 {object} types.ApiError
// @Failure 403 {object} types.ApiError
// @Failure 404 {object} types.ApiError
// @Failure 409 {object} types.ApiError
// @Failure 422 {object} types.ApiError
// @Failure 500 {object} types.ApiError
// @Header 500 {string} X-Correlation-ID "Unique id correlating this error with the server-side log entry"
// @Router /{tenant}/gene_panels/{panel_id}/versions [post]
func PostGenePanelVersionHandler(panels genePanelPublisher, auth utils.Auth) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req types.PublishGenePanelVersionRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			HandleValidationError(c, err)
			return
		}
		if err := req.Validate(); err != nil {
			HandleValidationError(c, err)
			return
		}
		tenant, panelID, ok := genePanelParams(c)
		if !ok {
			return
		}
		userID, err := auth.RetrieveUserIdFromToken(c)
		if err != nil {
			HandleUnauthorizedError(c)
			return
		}
		result, err := panels.Publish(c.Request.Context(), tenant, *userID, panelID, req)
		if err != nil {
			handleGenePanelError(c, err)
			return
		}
		c.JSON(http.StatusCreated, result)
	}
}

type genePanelDeleter interface {
	Delete(ctx context.Context, tenantCode string, panelID int) (*types.GenePanelWriteResult, error)
}

// DeleteGenePanelHandler
// @Summary Delete a gene panel with its history
// @Id deleteGenePanel
// @Description Deletes the panel and all its versions, for good. Requires the `can_manage_analysis_catalog` action. A panel that
// @Description the analysis catalog uses cannot be deleted (409, the codes of the analyses in `detail.analyses`).
// @Description The filters use the change when the call returns, unless `filters_refreshed` is false: the
// @Description change is saved, and must not be sent again.
// @Tags gene_panels
// @Security bearerauth
// @Param tenant path string true "Tenant code"
// @Param panel_id path int true "Gene panel ID"
// @Produce json
// @Success 200 {object} types.GenePanelWriteResult
// @Failure 401 {object} types.ApiError
// @Failure 403 {object} types.ApiError
// @Failure 404 {object} types.ApiError
// @Failure 409 {object} types.ApiError
// @Failure 500 {object} types.ApiError
// @Header 500 {string} X-Correlation-ID "Unique id correlating this error with the server-side log entry"
// @Router /{tenant}/gene_panels/{panel_id} [delete]
func DeleteGenePanelHandler(panels genePanelDeleter) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenant, panelID, ok := genePanelParams(c)
		if !ok {
			return
		}
		result, err := panels.Delete(c.Request.Context(), tenant, panelID)
		if err != nil {
			handleGenePanelError(c, err)
			return
		}
		c.JSON(http.StatusOK, result)
	}
}

// ExportGenePanelsHandler
// @Summary Export gene panels to Excel
// @Id exportGenePanels
// @Description Returns a workbook of the versions asked for, or of the current one of each panel when none is: a
// @Description sheet that describes them, one sheet with the genes of each and, from two versions, a combined sheet
// @Description that tells which gene is in which (1 or 0). The headers follow the request language. At most 200
// @Description versions. Requires the `can_manage_analysis_catalog` or the `can_view_kb` action.
// @Tags gene_panels
// @Security bearerauth
// @Param tenant path string true "Tenant code"
// @Param Accept-Language header string false "Language of the headers and labels: fr, otherwise en"
// @Param message body types.GenePanelExportBody true "Panels to export"
// @Accept json
// @Produce application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
// @Success 200 {string} binary "xlsx workbook"
// @Header 200 {string} Content-Disposition "attachment; filename=panel_<code>_v<version>.xlsx"
// @Failure 400 {object} types.ApiError
// @Failure 401 {object} types.ApiError
// @Failure 403 {object} types.ApiError
// @Failure 404 {object} types.ApiError
// @Failure 500 {object} types.ApiError
// @Header 500 {string} X-Correlation-ID "Unique id correlating this error with the server-side log entry"
// @Router /{tenant}/gene_panels/export [post]
func ExportGenePanelsHandler(repo genePanelReader) gin.HandlerFunc {
	return func(c *gin.Context) {
		var body types.GenePanelExportBody
		if err := c.ShouldBindJSON(&body); err != nil {
			HandleValidationError(c, err)
			return
		}
		if err := body.Validate(); err != nil {
			HandleValidationError(c, err)
			return
		}
		tenant, err := GetTenant(c)
		if err != nil {
			HandleError(c, err)
			return
		}
		var exports []types.GenePanelExport
		for _, item := range body.Panels {
			panel, err := repo.GetPanel(c.Request.Context(), *tenant, item.PanelID)
			if err != nil {
				handleGenePanelError(c, err)
				return
			}
			versions, err := exportedVersions(panel, item.Versions)
			if err != nil {
				handleGenePanelError(c, err)
				return
			}
			exports = append(exports, versions...)
		}
		workbook, err := report.GenePanelsWorkbook(types.LocaleFromContext(c.Request.Context()), exports)
		if err != nil {
			HandleError(c, err)
			return
		}
		c.Header("Content-Disposition", fmt.Sprintf("attachment; filename=%q", report.GenePanelsFileName(exports, time.Now())))
		c.Data(http.StatusOK, xlsxContentType, workbook)
	}
}

// exportedVersions returns the versions asked for, or the current one when none is: version 0 for a panel
// without genes.
func exportedVersions(panel *types.GenePanelDetail, versions []int) ([]types.GenePanelExport, error) {
	if len(versions) == 0 {
		current := types.GenePanelExport{Panel: panel.GenePanelSummary}
		if len(panel.Versions) > 0 {
			current.Version = panel.Versions[0]
		}
		return []types.GenePanelExport{current}, nil
	}
	exports := make([]types.GenePanelExport, len(versions))
	for i, version := range versions {
		found := slices.IndexFunc(panel.Versions, func(v types.GenePanelVersion) bool { return v.Version == version })
		if found < 0 {
			return nil, types.ErrGenePanelVersionNotFound
		}
		exports[i] = types.GenePanelExport{Panel: panel.GenePanelSummary, Version: panel.Versions[found]}
	}
	return exports, nil
}

func genePanelParams(c *gin.Context) (string, int, bool) {
	panelID, err := strconv.Atoi(c.Param("panel_id"))
	if err != nil {
		HandleNotFoundError(c, "gene panel")
		return "", 0, false
	}
	tenant, err := GetTenant(c)
	if err != nil {
		HandleError(c, err)
		return "", 0, false
	}
	return *tenant, panelID, true
}

func handleGenePanelError(c *gin.Context, err error) {
	var (
		inUse   *types.GenePanelInUseError
		unknown *types.UnknownGenesError
	)
	switch {
	case errors.Is(err, types.ErrGenePanelNotFound):
		HandleNotFoundError(c, "gene panel")
	case errors.Is(err, types.ErrGenePanelVersionNotFound):
		HandleNotFoundError(c, "gene panel version")
	case errors.Is(err, types.ErrGenePanelCodeExists):
		HandleFieldConflictError(c, err.Error(), types.GenePanelFieldCode)
	case errors.Is(err, types.ErrGenePanelVersionConflict):
		HandleConflictError(c, err.Error())
	case errors.Is(err, types.ErrGenePanelUnchanged):
		HandleValidationError(c, err)
	case errors.As(err, &inUse):
		c.JSON(http.StatusConflict, types.ApiError{Status: http.StatusConflict, Message: inUse.Error(), Detail: gin.H{"analyses": inUse.Analyses}})
	case errors.As(err, &unknown):
		c.JSON(http.StatusUnprocessableEntity, types.ApiError{Status: http.StatusUnprocessableEntity, Message: unknown.Error(), Detail: gin.H{types.GenePanelFieldGenes: unknown.IDs}})
	default:
		HandleError(c, err)
	}
}
