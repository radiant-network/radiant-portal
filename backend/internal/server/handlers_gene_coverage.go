package server

import (
	"context"
	"encoding/csv"
	"errors"
	"math"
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
	ExportGeneCoverage(ctx context.Context, sample types.GeneCoverageSample, query types.GeneCoverageQuery, each func(types.GeneCoverage) error) error
	FindGeneCoverageGenes(ctx context.Context, sample types.GeneCoverageSample, names []string) ([]types.GeneCoverage, error)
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

// ExportGeneCoverageHandler
// @Summary Export the gene coverage of a sample as CSV
// @Id exportGeneCoverage
// @Description Returns a CSV of the selected genes, or of every filtered gene when `genes` is empty, in the sort of
// @Description the request, with no page limit. It takes the criteria, the search criteria and the sort of the list,
// @Description and its values: % rounded to one decimal, statuses at the applied depth and completeness. The mean
// @Description coverage is rounded to one decimal too, as the table shows it. A selection
// @Description is narrowed by the search criteria: a selected gene that the filters hide is not exported. Entries are
// @Description trimmed and kept once, case ignored.
// @Description
// @Description Columns: `gene`, `ensembl_gene_id`, `chromosome`, `status`, `size_bp`, `mean_coverage`, `pct_5x` to
// @Description `pct_1000x`, then the applied `depth` and `completeness`.
// @Tags gene_coverage
// @Security bearerauth
// @Param tenant path string true "Tenant code"
// @Param case_id path int true "Case ID"
// @Param seq_id path int true "Sequence ID"
// @Param message body types.GeneCoverageExportBody true "Export body"
// @Accept json
// @Produce text/csv
// @Success 200 {string} binary "CSV file"
// @Failure 400 {object} types.ApiError
// @Failure 401 {object} types.ApiError
// @Failure 403 {object} types.ApiError
// @Failure 404 {object} types.ApiError
// @Failure 500 {object} types.ApiError
// @Header 500 {string} X-Correlation-ID "Unique id correlating this error with the server-side log entry"
// @Router /{tenant}/cases/{case_id}/{seq_id}/gene_coverage/export [post]
func ExportGeneCoverageHandler(repo geneCoverageReader) gin.HandlerFunc {
	return func(c *gin.Context) {
		var body types.GeneCoverageExportBody
		if err := c.ShouldBindJSON(&body); err != nil {
			HandleValidationError(c, err)
			return
		}
		sample, ok := geneCoverageSample(c, repo)
		if !ok {
			return
		}
		query, err := types.NewGeneCoverageExportQuery(sample.Rule(), body)
		if err != nil {
			HandleValidationError(c, err)
			return
		}
		streamCSV(c, "gene coverage", "", geneCoverageCSVHeader(query), func(file *csv.Writer) error {
			return repo.ExportGeneCoverage(c.Request.Context(), *sample, query, func(gene types.GeneCoverage) error {
				return file.Write(geneCoverageCSVRecord(query, gene))
			})
		})
	}
}

// MatchGeneCoverageHandler
// @Summary Match a gene list against the genes of a sample
// @Id matchGeneCoverage
// @Description Splits the entries into the genes of the sample, matched by symbol or Ensembl ID with case ignored, and
// @Description the others: typos and genes the sample does not cover alike. Entries are trimmed and counted once.
// @Description Aliases are not matched.
// @Tags gene_coverage
// @Security bearerauth
// @Param tenant path string true "Tenant code"
// @Param case_id path int true "Case ID"
// @Param seq_id path int true "Sequence ID"
// @Param message body types.GeneCoverageMatchBody true "Match body"
// @Accept json
// @Produce json
// @Success 200 {object} types.GeneCoverageMatch
// @Failure 400 {object} types.ApiError
// @Failure 401 {object} types.ApiError
// @Failure 403 {object} types.ApiError
// @Failure 404 {object} types.ApiError
// @Failure 500 {object} types.ApiError
// @Header 500 {string} X-Correlation-ID "Unique id correlating this error with the server-side log entry"
// @Router /{tenant}/cases/{case_id}/{seq_id}/gene_coverage/match [post]
func MatchGeneCoverageHandler(repo geneCoverageReader) gin.HandlerFunc {
	return func(c *gin.Context) {
		var body types.GeneCoverageMatchBody
		if err := c.ShouldBindJSON(&body); err != nil {
			HandleValidationError(c, err)
			return
		}
		sample, ok := geneCoverageSample(c, repo)
		if !ok {
			return
		}
		entries := types.UniqueGeneEntries(body.Genes)
		if len(entries) == 0 {
			HandleValidationError(c, errors.New("genes has no entry"))
			return
		}
		genes, err := repo.FindGeneCoverageGenes(c.Request.Context(), *sample, entries)
		if err != nil {
			HandleError(c, err)
			return
		}
		c.JSON(http.StatusOK, types.MatchGenes(entries, genes))
	}
}

func geneCoverageCSVHeader(query types.GeneCoverageQuery) []string {
	header := []string{"gene", "ensembl_gene_id", "chromosome", "status", "size_bp", "mean_coverage"}
	for _, depth := range query.Rule.Depths {
		header = append(header, "pct_"+strconv.Itoa(depth)+"x")
	}
	return append(header, "depth", "completeness")
}

func geneCoverageCSVRecord(query types.GeneCoverageQuery, gene types.GeneCoverage) []string {
	record := []string{gene.Symbol, gene.EnsemblGeneID, gene.Chromosome, string(gene.Status), strconv.Itoa(gene.Size), formatCSVFloat(math.Round(gene.AverageCoverage*10) / 10)}
	for _, depth := range query.Rule.Depths {
		record = append(record, formatCSVFloat(gene.Coverage[strconv.Itoa(depth)]))
	}
	return append(record, strconv.Itoa(query.Criteria.Depth), strconv.Itoa(query.Criteria.Completeness))
}

func formatCSVFloat(value float64) string {
	return strconv.FormatFloat(value, 'f', -1, 64)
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
