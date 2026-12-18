package server

import (
	"context"
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/radiant-network/radiant-api/internal/types"
)

type analysisCatalogReader interface {
	ListAnalyses(ctx context.Context) ([]types.AnalysisCatalogResult, error)
}

// ListAnalysisCatalogHandler
// @Summary List the tenant's analysis catalog
// @Id listAnalysisCatalog
// @Description Returns every analysis of the tenant in the path, sorted by code, with the values a
// @Description case of it gets by default. Requires the `can_manage_analysis_catalog` action. The
// @Description catalog is small, so it is returned unpaged. The panel is read-only here.
// @Tags analysis_catalog
// @Security bearerauth
// @Param tenant path string true "Tenant code"
// @Produce json
// @Success 200 {array} types.AnalysisCatalogResult
// @Failure 401 {object} types.ApiError
// @Failure 403 {object} types.ApiError
// @Failure 500 {object} types.ApiError
// @Header 500 {string} X-Correlation-ID "Unique id correlating this error with the server-side log entry"
// @Router /{tenant}/analysis_catalog [get]
func ListAnalysisCatalogHandler(repo analysisCatalogReader) gin.HandlerFunc {
	return func(c *gin.Context) {
		analyses, err := repo.ListAnalyses(c.Request.Context())
		if err != nil {
			HandleError(c, err)
			return
		}
		c.JSON(http.StatusOK, analyses)
	}
}

type analysisCatalogDetailReader interface {
	GetAnalysis(ctx context.Context, code string) (*types.AnalysisCatalogResult, error)
}

// GetAnalysisCatalogHandler
// @Summary Get one analysis of the tenant's catalog
// @Id getAnalysisCatalog
// @Description Returns the analysis with the code in the path (case-insensitive), in the shape the
// @Description list serves it. Requires the `can_manage_analysis_catalog` action. An analysis of
// @Description another tenant is not found.
// @Tags analysis_catalog
// @Security bearerauth
// @Param tenant path string true "Tenant code"
// @Param code path string true "Analysis code"
// @Produce json
// @Success 200 {object} types.AnalysisCatalogResult
// @Failure 401 {object} types.ApiError
// @Failure 403 {object} types.ApiError
// @Failure 404 {object} types.ApiError
// @Failure 500 {object} types.ApiError
// @Header 500 {string} X-Correlation-ID "Unique id correlating this error with the server-side log entry"
// @Router /{tenant}/analysis_catalog/{code} [get]
func GetAnalysisCatalogHandler(repo analysisCatalogDetailReader) gin.HandlerFunc {
	return func(c *gin.Context) {
		analysis, err := repo.GetAnalysis(c.Request.Context(), c.Param("code"))
		if err != nil {
			HandleError(c, err)
			return
		}
		if analysis == nil {
			HandleNotFoundError(c, "analysis")
			return
		}
		c.JSON(http.StatusOK, analysis)
	}
}

type termIDChecker interface {
	UnknownMondoIDs(ctx context.Context, ids []string) ([]string, error)
	UnknownHPOIDs(ctx context.Context, ids []string) ([]string, error)
}

type analysisCatalogCreator interface {
	CreateAnalysis(ctx context.Context, tenantCode string, req types.CreateAnalysisCatalogRequest) error
}

// PostAnalysisCatalogHandler
// @Summary Create an analysis
// @Id createAnalysisCatalog
// @Description Creates an analysis in the catalog of the tenant in the path. Requires the
// @Description `can_manage_analysis_catalog` action. Returns an empty 201.
// @Description
// @Description `code` is immutable after creation and unique per tenant, case-insensitive (409).
// @Description `priority_code` defaults to `routine`. Each diagnosis lab must be a diagnostic
// @Description laboratory of the tenant, `primary_condition` a MONDO term and each phenotype an HPO
// @Description term (422). Phenotypes keep their order.
// @Tags analysis_catalog
// @Security bearerauth
// @Param tenant path string true "Tenant code"
// @Param message body types.CreateAnalysisCatalogRequest true "Analysis to create"
// @Accept json
// @Produce json
// @Success 201
// @Failure 400 {object} types.ApiError
// @Failure 401 {object} types.ApiError
// @Failure 403 {object} types.ApiError
// @Failure 409 {object} types.ApiError
// @Failure 422 {object} types.ApiError
// @Failure 500 {object} types.ApiError
// @Header 500 {string} X-Correlation-ID "Unique id correlating this error with the server-side log entry"
// @Router /{tenant}/analysis_catalog [post]
func PostAnalysisCatalogHandler(repo analysisCatalogCreator, terms termIDChecker) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req types.CreateAnalysisCatalogRequest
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

		err = checkAnalysisCatalogTerms(c.Request.Context(), terms, req.UpdateAnalysisCatalogRequest)
		if err == nil {
			err = repo.CreateAnalysis(c.Request.Context(), *tenant, req)
		}
		if err != nil {
			handleAnalysisCatalogWriteError(c, err)
			return
		}
		c.Status(http.StatusCreated)
	}
}

type analysisCatalogUpdater interface {
	UpdateAnalysis(ctx context.Context, tenantCode, code string, req types.UpdateAnalysisCatalogRequest) error
}

// PutAnalysisCatalogHandler
// @Summary Edit an analysis
// @Id updateAnalysisCatalog
// @Description Replaces the editable fields of the analysis with the code in the path
// @Description (case-insensitive). Requires the `can_manage_analysis_catalog` action. Returns an
// @Description empty 200.
// @Description
// @Description Full replacement, not a patch: an omitted optional field is cleared, and the labs and
// @Description phenotypes listed become the whole lists. The code, the panel and the description
// @Description stay as they are. A lab removed here stays the lab of the cases that have it. Same
// @Description reference checks as the creation (422).
// @Tags analysis_catalog
// @Security bearerauth
// @Param tenant path string true "Tenant code"
// @Param code path string true "Analysis code"
// @Param message body types.UpdateAnalysisCatalogRequest true "Desired state of the analysis"
// @Accept json
// @Produce json
// @Success 200
// @Failure 400 {object} types.ApiError
// @Failure 401 {object} types.ApiError
// @Failure 403 {object} types.ApiError
// @Failure 404 {object} types.ApiError
// @Failure 422 {object} types.ApiError
// @Failure 500 {object} types.ApiError
// @Header 500 {string} X-Correlation-ID "Unique id correlating this error with the server-side log entry"
// @Router /{tenant}/analysis_catalog/{code} [put]
func PutAnalysisCatalogHandler(repo analysisCatalogUpdater, terms termIDChecker) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req types.UpdateAnalysisCatalogRequest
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

		err = checkAnalysisCatalogTerms(c.Request.Context(), terms, req)
		if err == nil {
			err = repo.UpdateAnalysis(c.Request.Context(), *tenant, c.Param("code"), req)
		}
		if err != nil {
			handleAnalysisCatalogWriteError(c, err)
			return
		}
		c.Status(http.StatusOK)
	}
}

type analysisCatalogDeleter interface {
	DeleteAnalysis(ctx context.Context, tenantCode, code string) error
}

// DeleteAnalysisCatalogHandler
// @Summary Delete an analysis
// @Id deleteAnalysisCatalog
// @Description Deletes the analysis with the code in the path (case-insensitive). Requires the
// @Description `can_manage_analysis_catalog` action. Returns an empty 204. An analysis that a case
// @Description uses cannot be deleted (409).
// @Tags analysis_catalog
// @Security bearerauth
// @Param tenant path string true "Tenant code"
// @Param code path string true "Analysis code"
// @Produce json
// @Success 204
// @Failure 401 {object} types.ApiError
// @Failure 403 {object} types.ApiError
// @Failure 404 {object} types.ApiError
// @Failure 409 {object} types.ApiError
// @Failure 500 {object} types.ApiError
// @Header 500 {string} X-Correlation-ID "Unique id correlating this error with the server-side log entry"
// @Router /{tenant}/analysis_catalog/{code} [delete]
func DeleteAnalysisCatalogHandler(repo analysisCatalogDeleter) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenant, err := GetTenant(c)
		if err != nil {
			HandleError(c, err)
			return
		}

		switch err := repo.DeleteAnalysis(c.Request.Context(), *tenant, c.Param("code")); {
		case err == nil:
			c.Status(http.StatusNoContent)
		case errors.Is(err, types.ErrAnalysisCatalogNotFound):
			HandleNotFoundError(c, "analysis")
		case errors.Is(err, types.ErrAnalysisCatalogInUse):
			HandleConflictError(c, err.Error())
		default:
			HandleError(c, err)
		}
	}
}

// checkAnalysisCatalogTerms refuses the MONDO and HPO ids that StarRocks does not know. The labs
// are checked by the repository, in Postgres.
func checkAnalysisCatalogTerms(ctx context.Context, terms termIDChecker, req types.UpdateAnalysisCatalogRequest) error {
	if req.PrimaryCondition != "" {
		unknown, err := terms.UnknownMondoIDs(ctx, []string{req.PrimaryCondition.String()})
		if err != nil {
			return err
		}
		if len(unknown) > 0 {
			return &types.AnalysisCatalogReferenceError{Field: "primary_condition", IDs: unknown}
		}
	}
	unknown, err := terms.UnknownHPOIDs(ctx, req.PhenotypeIDs)
	if err != nil {
		return err
	}
	if len(unknown) > 0 {
		return &types.AnalysisCatalogReferenceError{Field: types.AnalysisCatalogFieldPhenotypes, IDs: unknown}
	}
	return nil
}

func handleAnalysisCatalogWriteError(c *gin.Context, err error) {
	var reference *types.AnalysisCatalogReferenceError
	switch {
	case errors.Is(err, types.ErrAnalysisCatalogNotFound):
		HandleNotFoundError(c, "analysis")
	case errors.Is(err, types.ErrAnalysisCatalogCodeExists):
		HandleFieldConflictError(c, err.Error(), "code")
	case errors.As(err, &reference):
		c.JSON(http.StatusUnprocessableEntity, types.ApiError{
			Status:  http.StatusUnprocessableEntity,
			Message: reference.Error(),
			Detail:  gin.H{"field": reference.Field},
		})
	default:
		HandleError(c, err)
	}
}
