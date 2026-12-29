package server

import (
	"context"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/internal/utils"
)

type dbHealthChecker interface {
	CheckDatabaseConnection() string
}

type templateStatusReporter interface {
	Status() string
}

// StatusHandler handles the status endpoint
// @Summary Get API status
// @Description Returns the current status of the API
// @Tags status
// @Produce json
// @Success 200 {object} map[string]string
// @Router /status [get]
func StatusHandler(repoStarrocks dbHealthChecker, repoPostgres dbHealthChecker, notificationTemplates templateStatusReporter, reportTemplates templateStatusReporter) gin.HandlerFunc {
	return func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{
			"status": gin.H{
				"starrocks":              repoStarrocks.CheckDatabaseConnection(),
				"postgres":               repoPostgres.CheckDatabaseConnection(),
				"notification_templates": notificationTemplates.Status(),
				"report_templates":       reportTemplates.Status(),
			},
		})
	}
}

const defaultAutocompleteLimit = 25

// autocompleteLimit bounds the limit query parameter: GORM writes no LIMIT clause for a negative value.
func autocompleteLimit(c *gin.Context) int {
	limit, err := strconv.Atoi(c.Query("limit"))
	if err != nil || limit <= 0 {
		return defaultAutocompleteLimit
	}
	return min(limit, utils.MaxLimit)
}

type termAutoCompleter interface {
	GetTermAutoComplete(ctx context.Context, termsTable string, input string, limit int) (*[]types.AutoCompleteTerm, error)
}

// GetMondoTermAutoComplete handles retrieving mondo terms by autocomplete
// @Summary Get AutoCompleteTerm list of matching input string with highlighted
// @Id mondoTermAutoComplete
// @Description Retrieve AutoCompleteTerm list of mondo terms matching input string with highlighted
// @Tags mondo
// @Security bearerauth
// @Param tenant path string true "Tenant code"
// @Param prefix query string true "Prefix"
// @Param limit query string false "Limit"
// @Produce json
// @Success 200 {array} types.AutoCompleteTerm
// @Failure 401 {object} types.ApiError
// @Failure 403 {object} types.ApiError
// @Failure 500 {object} types.ApiError
// @Header 500 {string} X-Correlation-ID "Unique id correlating this error with the server-side log entry"
// @Router /{tenant}/mondo/autocomplete [get]
func GetMondoTermAutoComplete(repo termAutoCompleter) gin.HandlerFunc {
	return func(c *gin.Context) {
		prefix := c.Query("prefix")
		limit := autocompleteLimit(c)
		mondoTerms, err := repo.GetTermAutoComplete(c.Request.Context(), types.MondoTable.TenantQualifiedName(c.Request.Context()), prefix, limit)
		if err != nil {
			HandleError(c, err)
			return
		}
		c.JSON(http.StatusOK, mondoTerms)
	}
}

// GetHPOTermAutoComplete handles retrieving HPO terms by autocomplete
// @Summary Get AutoCompleteTerm list of matching input string with highlighted
// @Id hpoTermAutoComplete
// @Description Retrieve AutoCompleteTerm list of HPO terms matching input string with highlighted
// @Tags hpo
// @Security bearerauth
// @Param tenant path string true "Tenant code"
// @Param prefix query string true "Prefix"
// @Param limit query string false "Limit"
// @Produce json
// @Success 200 {array} types.AutoCompleteTerm
// @Failure 401 {object} types.ApiError
// @Failure 403 {object} types.ApiError
// @Failure 500 {object} types.ApiError
// @Header 500 {string} X-Correlation-ID "Unique id correlating this error with the server-side log entry"
// @Router /{tenant}/hpo/autocomplete [get]
func GetHPOTermAutoComplete(repo termAutoCompleter) gin.HandlerFunc {
	return func(c *gin.Context) {
		prefix := c.Query("prefix")
		limit := autocompleteLimit(c)
		hpoTerms, err := repo.GetTermAutoComplete(c.Request.Context(), types.HPOTable.TenantQualifiedName(c.Request.Context()), prefix, limit)
		if err != nil {
			HandleError(c, err)
			return
		}
		c.JSON(http.StatusOK, hpoTerms)
	}
}

func termTreeHandler(getTree func(context.Context) ([]types.TreeTerm, error)) gin.HandlerFunc {
	return func(c *gin.Context) {
		tree, err := getTree(c.Request.Context())
		if err != nil {
			HandleError(c, err)
			return
		}
		c.JSON(http.StatusOK, tree)
	}
}

type mondoTreeReader interface {
	GetMondoTree(ctx context.Context) ([]types.TreeTerm, error)
}

// GetMondoTreeHandler handles retrieving the MONDO human disease sub-tree
// @Summary Get the MONDO human disease sub-tree
// @Id mondoTree
// @Description Retrieve every MONDO term under MONDO:0700096 (human disease), root included, each with its direct parents inside that sub-tree. A term with several parents is listed once. Names are in English.
// @Tags mondo
// @Security bearerauth
// @Param tenant path string true "Tenant code"
// @Produce json
// @Success 200 {array} types.TreeTerm
// @Failure 401 {object} types.ApiError
// @Failure 403 {object} types.ApiError
// @Failure 500 {object} types.ApiError
// @Header 500 {string} X-Correlation-ID "Unique id correlating this error with the server-side log entry"
// @Router /{tenant}/mondo/tree [get]
func GetMondoTreeHandler(repo mondoTreeReader) gin.HandlerFunc {
	return termTreeHandler(repo.GetMondoTree)
}

type hpoTreeReader interface {
	GetHPOTree(ctx context.Context) ([]types.TreeTerm, error)
}

// GetHPOTreeHandler handles retrieving the HPO phenotypic abnormality sub-tree
// @Summary Get the HPO phenotypic abnormality sub-tree
// @Id hpoTree
// @Description Retrieve every HPO term under HP:0000118 (Phenotypic abnormality), root included, each with its direct parents inside that sub-tree. A term with several parents is listed once. Names are in the request's language, English when there is no translation.
// @Tags hpo
// @Security bearerauth
// @Param tenant path string true "Tenant code"
// @Produce json
// @Success 200 {array} types.TreeTerm
// @Failure 401 {object} types.ApiError
// @Failure 403 {object} types.ApiError
// @Failure 500 {object} types.ApiError
// @Header 500 {string} X-Correlation-ID "Unique id correlating this error with the server-side log entry"
// @Router /{tenant}/hpo/tree [get]
func GetHPOTreeHandler(repo hpoTreeReader) gin.HandlerFunc {
	return termTreeHandler(repo.GetHPOTree)
}
