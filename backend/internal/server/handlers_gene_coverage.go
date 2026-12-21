package server

import (
	"context"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"github.com/radiant-network/radiant-api/internal/types"
)

type geneCoverageReader interface {
	GetGeneCoverageSample(ctx context.Context, caseID int, seqID int) (*types.GeneCoverageSample, error)
	ListGeneCoverage(ctx context.Context, sample types.GeneCoverageSample, query types.GeneCoverageQuery) ([]types.GeneCoverage, int64, error)
	SummarizeGeneCoverage(ctx context.Context, sample types.GeneCoverageSample, query types.GeneCoverageQuery) (*types.GeneCoverageSummary, error)
	ListGeneCoveragePanels(ctx context.Context, sample types.GeneCoverageSample) ([]types.GeneCoveragePanel, error)
}

// ListGeneCoverageHandler
// @Summary List the gene coverage of a sample
// @Id listGeneCoverage
// @Description Returns one page of the genes of a sequencing of the case, with their coverage and status, and the
// @Description total of the filtered genes. The limit is 200 at most.
// @Description
// @Description `criteria` gives the depth and the completeness (% of bases at that depth or above) a gene must reach.
// @Description
// @Description `search_criteria`, combined with AND: `gene` (`starts_with`, or `in` for exact symbols or Ensembl
// @Description IDs, case ignored in both), `tenant_gene_panel` (`in`, panel codes) and `status` (`in`). A gene without a
// @Description symbol goes by its Ensembl ID.
// @Description
// @Description `sort` fields: `gene`, `chromosome`, `size`, `average_coverage`, `status` and `coverage_5x` to
// @Description `coverage_1000x`. `status` in `desc` order gives the worst first, then the lowest coverage at the applied
// @Description depth: it is the default sort.
// @Description
// @Description A sample without coverage gives an empty list.
// @Tags gene_coverage
// @Security bearerauth
// @Param tenant path string true "Tenant code"
// @Param case_id path int true "Case ID"
// @Param seq_id path int true "Sequence ID"
// @Param message body types.GeneCoverageListBody true "List body"
// @Accept json
// @Produce json
// @Success 200 {object} types.GeneCoverageSearchResponse
// @Failure 400 {object} types.ApiError
// @Failure 401 {object} types.ApiError
// @Failure 403 {object} types.ApiError
// @Failure 404 {object} types.ApiError
// @Failure 500 {object} types.ApiError
// @Header 500 {string} X-Correlation-ID "Unique id correlating this error with the server-side log entry"
// @Router /{tenant}/cases/{case_id}/{seq_id}/gene_coverage/list [post]
func ListGeneCoverageHandler(repo geneCoverageReader) gin.HandlerFunc {
	return func(c *gin.Context) {
		var body types.GeneCoverageListBody
		if err := c.ShouldBindJSON(&body); err != nil {
			HandleValidationError(c, err)
			return
		}
		sample, ok := geneCoverageSample(c, repo)
		if !ok {
			return
		}
		query, err := types.NewGeneCoverageListQuery(sample.Rule(), body)
		if err != nil {
			HandleValidationError(c, err)
			return
		}
		genes, count, err := repo.ListGeneCoverage(c.Request.Context(), *sample, query)
		if err != nil {
			HandleError(c, err)
			return
		}
		if genes == nil {
			genes = []types.GeneCoverage{}
		}
		c.JSON(http.StatusOK, types.GeneCoverageSearchResponse{List: genes, Count: count})
	}
}

// SummarizeGeneCoverageHandler
// @Summary Summarize the gene coverage of a sample
// @Id summarizeGeneCoverage
// @Description Returns the number of genes by status, the mean depth weighted by the gene sizes, and the rule behind
// @Description the statuses. It takes the criteria and the search criteria of the list, but ignores the status filter.
// @Tags gene_coverage
// @Security bearerauth
// @Param tenant path string true "Tenant code"
// @Param case_id path int true "Case ID"
// @Param seq_id path int true "Sequence ID"
// @Param message body types.GeneCoverageSummaryBody true "Summary body"
// @Accept json
// @Produce json
// @Success 200 {object} types.GeneCoverageSummary
// @Failure 400 {object} types.ApiError
// @Failure 401 {object} types.ApiError
// @Failure 403 {object} types.ApiError
// @Failure 404 {object} types.ApiError
// @Failure 500 {object} types.ApiError
// @Header 500 {string} X-Correlation-ID "Unique id correlating this error with the server-side log entry"
// @Router /{tenant}/cases/{case_id}/{seq_id}/gene_coverage/summary [post]
func SummarizeGeneCoverageHandler(repo geneCoverageReader) gin.HandlerFunc {
	return func(c *gin.Context) {
		var body types.GeneCoverageSummaryBody
		if err := c.ShouldBindJSON(&body); err != nil {
			HandleValidationError(c, err)
			return
		}
		sample, ok := geneCoverageSample(c, repo)
		if !ok {
			return
		}
		query, err := types.NewGeneCoverageSummaryQuery(sample.Rule(), body)
		if err != nil {
			HandleValidationError(c, err)
			return
		}
		summary, err := repo.SummarizeGeneCoverage(c.Request.Context(), *sample, query)
		if err != nil {
			HandleError(c, err)
			return
		}
		c.JSON(http.StatusOK, summary)
	}
}

// ListGeneCoveragePanelsHandler
// @Summary List the gene panels of the tenant with their genes in a sample
// @Id listGeneCoveragePanels
// @Description Returns every gene panel of the tenant, ordered by code, with its number of genes and how many of them
// @Description are in the coverage of the sample. The label is in the request language (`Accept-Language`).
// @Tags gene_coverage
// @Security bearerauth
// @Param tenant path string true "Tenant code"
// @Param case_id path int true "Case ID"
// @Param seq_id path int true "Sequence ID"
// @Produce json
// @Success 200 {array} types.GeneCoveragePanel
// @Failure 401 {object} types.ApiError
// @Failure 403 {object} types.ApiError
// @Failure 404 {object} types.ApiError
// @Failure 500 {object} types.ApiError
// @Header 500 {string} X-Correlation-ID "Unique id correlating this error with the server-side log entry"
// @Router /{tenant}/cases/{case_id}/{seq_id}/gene_coverage/panels [get]
func ListGeneCoveragePanelsHandler(repo geneCoverageReader) gin.HandlerFunc {
	return func(c *gin.Context) {
		sample, ok := geneCoverageSample(c, repo)
		if !ok {
			return
		}
		panels, err := repo.ListGeneCoveragePanels(c.Request.Context(), *sample)
		if err != nil {
			HandleError(c, err)
			return
		}
		if panels == nil {
			panels = []types.GeneCoveragePanel{}
		}
		c.JSON(http.StatusOK, panels)
	}
}

func geneCoverageSample(c *gin.Context, repo geneCoverageReader) (*types.GeneCoverageSample, bool) {
	caseID, err := strconv.Atoi(c.Param("case_id"))
	if err != nil {
		HandleNotFoundError(c, "case_id")
		return nil, false
	}
	seqID, err := strconv.Atoi(c.Param("seq_id"))
	if err != nil {
		HandleNotFoundError(c, "seq_id")
		return nil, false
	}
	sample, err := repo.GetGeneCoverageSample(c.Request.Context(), caseID, seqID)
	if err != nil {
		HandleError(c, err)
		return nil, false
	}
	if sample == nil {
		HandleNotFoundError(c, "sequencing")
		return nil, false
	}
	return sample, true
}
