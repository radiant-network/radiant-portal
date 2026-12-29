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
	switch {
	case errors.Is(err, types.ErrGenePanelNotFound):
		HandleNotFoundError(c, "gene panel")
	case errors.Is(err, types.ErrGenePanelVersionNotFound):
		HandleNotFoundError(c, "gene panel version")
	default:
		HandleError(c, err)
	}
}
