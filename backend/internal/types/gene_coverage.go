package types

import (
	"errors"
	"fmt"
	"slices"
	"strconv"
	"strings"
)

var GeneCoverageTable = Table{
	Name:      "gene_coverage",
	Alias:     "gc",
	PerTenant: true,
}

type CoverageStatus string

const (
	CoverageStatusFail       CoverageStatus = "fail"
	CoverageStatusWarning    CoverageStatus = "warning"
	CoverageStatusUnmappable CoverageStatus = "unmappable"
	CoverageStatusPass       CoverageStatus = "pass"
)

// GeneCoverageRule gives a gene its status. Percentages go from 0 to 100.
type GeneCoverageRule struct {
	Depths              []int
	Completenesses      []int
	Default             GeneCoverageAppliedCriteria
	WarningFloor        int
	UnmappableMeanBelow int
	UnmappablePctBelow  int // at the lowest depth
	StatusOrder         []CoverageStatus
}

var GermlineGeneCoverageRule = GeneCoverageRule{
	Depths:              []int{5, 15, 30, 50, 100, 200, 300, 400, 500, 1000},
	Completenesses:      []int{100, 98, 95, 90},
	Default:             GeneCoverageAppliedCriteria{Depth: 30, Completeness: 98},
	WarningFloor:        95,
	UnmappableMeanBelow: 5,
	UnmappablePctBelow:  10,
	StatusOrder:         []CoverageStatus{CoverageStatusFail, CoverageStatusWarning, CoverageStatusUnmappable, CoverageStatusPass},
}

// TODO: the somatic values are not known yet, they are the germline ones.
var SomaticGeneCoverageRule = GeneCoverageRule{
	Depths:              []int{5, 15, 30, 50, 100, 200, 300, 400, 500, 1000},
	Completenesses:      []int{100, 98, 95, 90},
	Default:             GeneCoverageAppliedCriteria{Depth: 30, Completeness: 98},
	WarningFloor:        95,
	UnmappableMeanBelow: 5,
	UnmappablePctBelow:  10,
	StatusOrder:         []CoverageStatus{CoverageStatusFail, CoverageStatusWarning, CoverageStatusUnmappable, CoverageStatusPass},
}

// GeneCoverageSample is what the coverage of a sequencing of a case depends on. The histology picks
// both the alignment and the rule: the normal of a tumor-normal case is aligned and judged as germline.
type GeneCoverageSample struct {
	SeqID         int
	HistologyCode string
}

func (s GeneCoverageSample) tumoral() bool {
	return s.HistologyCode == "tumoral"
}

func (s GeneCoverageSample) Rule() GeneCoverageRule {
	if s.tumoral() {
		return SomaticGeneCoverageRule
	}
	return GermlineGeneCoverageRule
}

func (s GeneCoverageSample) AlignmentTaskTypeCode() string {
	if s.tumoral() {
		return AlignmentSomaticVariantCallingTaskTypeCode
	}
	return AlignmentGermlineVariantCallingTaskTypeCode
}

// GeneCoverageCriteria - Depth and completeness a gene is judged on
// @Description Depth and completeness a gene is judged on; a missing value takes the default of the sample (somatic for a tumoral sample, germline otherwise)
type GeneCoverageCriteria struct {
	Depth        *int `json:"depth,omitempty" enums:"5,15,30,50,100,200,300,400,500,1000"`
	Completeness *int `json:"completeness,omitempty" enums:"100,98,95,90"` // % of bases
} // @Name GeneCoverageCriteria

// GeneCoverageSummaryBody - Body of a gene coverage summary request
// @Description Body of a gene coverage summary request
type GeneCoverageSummaryBody struct {
	Criteria       GeneCoverageCriteria `json:"criteria"`
	SearchCriteria []SearchCriterion    `json:"search_criteria"`
} // @Name GeneCoverageSummaryBody

// GeneCoverageListBody - Body of a gene coverage list request
// @Description Body of a gene coverage list request
type GeneCoverageListBody struct {
	Criteria       GeneCoverageCriteria `json:"criteria"`
	SearchCriteria []SearchCriterion    `json:"search_criteria"`
	Limit          int                  `json:"limit"`
	Offset         int                  `json:"offset"`
	PageIndex      int                  `json:"page_index"`
	Sort           []SortBody           `json:"sort"`
} // @Name GeneCoverageListBody

// GeneCoverageExportBody - Body of a gene coverage export request
// @Description Body of a gene coverage export request
type GeneCoverageExportBody struct {
	Criteria       GeneCoverageCriteria `json:"criteria"`
	SearchCriteria []SearchCriterion    `json:"search_criteria"`
	Sort           []SortBody           `json:"sort"`
	Genes          []string             `json:"genes" binding:"max=20000"` // Selected genes, symbols or Ensembl IDs, kept only if the search criteria keep them; none exports every filtered gene
} // @Name GeneCoverageExportBody

// GeneCoverageMatchBody - Body of a gene coverage match request
// @Description Body of a gene coverage match request
type GeneCoverageMatchBody struct {
	Genes []string `json:"genes" binding:"required,min=1,max=20000"` // Symbols or Ensembl IDs
} // @Name GeneCoverageMatchBody

// GeneCoverageMatchedGene - Entry that is a gene of the sample
// @Description Entry that is a gene of the sample
type GeneCoverageMatchedGene struct {
	Entry  string `json:"entry" validate:"required"`
	Symbol string `json:"symbol" validate:"required"` // As the list returns it
} // @Name GeneCoverageMatchedGene

// GeneCoverageMatch - Entries split into the genes of the sample and the others
// @Description Entries split into the genes of the sample and the others, each entry once, in the order given
type GeneCoverageMatch struct {
	Matched   []GeneCoverageMatchedGene `json:"matched" validate:"required"`
	Unmatched []string                  `json:"unmatched" validate:"required"`
} // @Name GeneCoverageMatch

// GeneCoverage - Coverage of a gene in a sample
// @Description Coverage of a gene in a sample. The keys of coverage and status_by_depth are depths.
type GeneCoverage struct {
	Symbol          string                    `json:"symbol" validate:"required"` // Ensembl ID of a gene without a symbol
	EnsemblGeneID   string                    `json:"ensembl_gene_id,omitempty"`
	Chromosome      string                    `json:"chromosome,omitempty"`
	Start           *int64                    `json:"start,omitempty"` // Start of the whole gene on its chromosome in Ensembl, not only of the coding bases measured; left out when Ensembl does not know the gene
	End             *int64                    `json:"end,omitempty"`   // End of the whole gene on its chromosome in Ensembl, not only of the coding bases measured; left out when Ensembl does not know the gene
	Size            int                       `json:"size" validate:"required"`
	AverageCoverage float64                   `json:"average_coverage" validate:"required"`
	Coverage        map[string]float64        `json:"coverage" validate:"required"` // % of bases at each depth or above
	Status          CoverageStatus            `json:"status" validate:"required" enums:"fail,warning,unmappable,pass"`
	StatusByDepth   map[string]CoverageStatus `json:"status_by_depth" validate:"required"` // Up to the applied depth, empty for an unmappable gene
} // @Name GeneCoverage

type GeneCoverageSearchResponse = SearchResponse[GeneCoverage]

// GeneCoverageSummary - Summary of the gene coverage of a sample
// @Description Summary of the gene coverage of a sample
type GeneCoverageSummary struct {
	Total                   int64                    `json:"total" validate:"required"`
	CountByStatus           map[CoverageStatus]int64 `json:"count_by_status" validate:"required"`
	WeightedAverageCoverage *float64                 `json:"weighted_average_coverage,omitempty"` // Mean depth weighted by the gene sizes, left out when there is no gene
	Rule                    GeneCoverageAppliedRule  `json:"rule" validate:"required"`
} // @Name GeneCoverageSummary

// GeneCoverageAppliedCriteria - Depth and completeness applied to the genes
// @Description Depth and completeness applied to the genes
type GeneCoverageAppliedCriteria struct {
	Depth        int `json:"depth" validate:"required"`
	Completeness int `json:"completeness" validate:"required"`
} // @Name GeneCoverageAppliedCriteria

// GeneCoverageUnmappableLimits - Limits under which a gene is unmappable
// @Description A gene under one of these limits is unmappable
type GeneCoverageUnmappableLimits struct {
	AverageCoverageBelow int `json:"average_coverage_below" validate:"required"`
	Coverage5xBelow      int `json:"coverage_5x_below" validate:"required"`
} // @Name GeneCoverageUnmappableLimits

// GeneCoverageAppliedRule - Rule behind the statuses
// @Description Rule behind the statuses: the offered values, the defaults, the limits and the statuses from worst to best
type GeneCoverageAppliedRule struct {
	Depths              []int                        `json:"depths" validate:"required"`
	CompletenessOptions []int                        `json:"completeness_options" validate:"required"`
	Default             GeneCoverageAppliedCriteria  `json:"default" validate:"required"`
	Applied             GeneCoverageAppliedCriteria  `json:"applied" validate:"required"`
	WarningFloor        int                          `json:"warning_floor" validate:"required"`
	Unmappable          GeneCoverageUnmappableLimits `json:"unmappable" validate:"required"`
	StatusOrder         []CoverageStatus             `json:"status_order" validate:"required" enums:"fail,warning,unmappable,pass"`
} // @Name GeneCoverageAppliedRule

// GeneCoveragePanel - Gene panel of the tenant, with its genes in a sample
// @Description Gene panel of the tenant, with its genes in a sample
type GeneCoveragePanel struct {
	Code          string `json:"code" validate:"required"`
	Label         string `json:"label,omitempty"`
	GenesInSample int64  `json:"genes_in_sample" validate:"required"`
	GenesTotal    int64  `json:"genes_total" validate:"required"`
} // @Name GeneCoveragePanel

const (
	geneCoverageGeneField   = "gene"
	geneCoveragePanelField  = "tenant_gene_panel"
	geneCoverageStatusField = "status"
)

// GeneCoverageQuery is a validated request. Each entry of Panels, Genes and GenePrefixes is one
// criterion: a gene must match all of them, through any of the values of each.
type GeneCoverageQuery struct {
	Rule         GeneCoverageRule
	Criteria     GeneCoverageAppliedCriteria
	GenePrefixes [][]string
	Genes        [][]string
	Panels       [][]string
	Statuses     [][]string
	Sort         []SortBody
	Pagination   *Pagination
}

func NewGeneCoverageListQuery(rule GeneCoverageRule, body GeneCoverageListBody) (GeneCoverageQuery, error) {
	query, err := newGeneCoverageQuery(rule, body.Criteria, body.SearchCriteria)
	if err != nil {
		return GeneCoverageQuery{}, err
	}
	if body.Limit < 0 || body.Offset < 0 || body.PageIndex < 0 {
		return GeneCoverageQuery{}, errors.New("limit, offset and page_index must not be negative")
	}
	if err := rule.validateSort(body.Sort); err != nil {
		return GeneCoverageQuery{}, err
	}
	query.Sort = body.Sort
	query.Pagination = ResolvePagination(body.Limit, body.Offset, body.PageIndex)
	return query, nil
}

// NewGeneCoverageExportQuery has no pagination. The selected genes are one more gene criterion, so a
// selected gene that the filters hide is not exported.
func NewGeneCoverageExportQuery(rule GeneCoverageRule, body GeneCoverageExportBody) (GeneCoverageQuery, error) {
	query, err := newGeneCoverageQuery(rule, body.Criteria, body.SearchCriteria)
	if err != nil {
		return GeneCoverageQuery{}, err
	}
	if err := rule.validateSort(body.Sort); err != nil {
		return GeneCoverageQuery{}, err
	}
	query.Sort = body.Sort
	if selection := UniqueGeneEntries(body.Genes); len(selection) > 0 {
		query.Genes = append(query.Genes, selection)
	}
	return query, nil
}

// NewGeneCoverageSummaryQuery leaves the status filter out: the summary counts every status.
func NewGeneCoverageSummaryQuery(rule GeneCoverageRule, body GeneCoverageSummaryBody) (GeneCoverageQuery, error) {
	query, err := newGeneCoverageQuery(rule, body.Criteria, body.SearchCriteria)
	if err != nil {
		return GeneCoverageQuery{}, err
	}
	query.Statuses = nil
	return query, nil
}

func newGeneCoverageQuery(rule GeneCoverageRule, criteria GeneCoverageCriteria, search []SearchCriterion) (GeneCoverageQuery, error) {
	query := GeneCoverageQuery{Rule: rule, Criteria: rule.Default}
	if criteria.Depth != nil {
		query.Criteria.Depth = *criteria.Depth
	}
	if criteria.Completeness != nil {
		query.Criteria.Completeness = *criteria.Completeness
	}
	if !slices.Contains(rule.Depths, query.Criteria.Depth) {
		return GeneCoverageQuery{}, fmt.Errorf("depth %d is not one of %v", query.Criteria.Depth, rule.Depths)
	}
	if !slices.Contains(rule.Completenesses, query.Criteria.Completeness) {
		return GeneCoverageQuery{}, fmt.Errorf("completeness %d is not one of %v", query.Criteria.Completeness, rule.Completenesses)
	}

	for _, criterion := range search {
		values, err := stringValues(criterion)
		if err != nil {
			return GeneCoverageQuery{}, err
		}
		switch {
		case criterion.FieldName == geneCoverageGeneField && criterion.Operator == "starts_with":
			query.GenePrefixes = append(query.GenePrefixes, values)
		case criterion.FieldName == geneCoverageGeneField && criterion.Operator == "in":
			query.Genes = append(query.Genes, values)
		case criterion.FieldName == geneCoveragePanelField && criterion.Operator == "in":
			query.Panels = append(query.Panels, values)
		case criterion.FieldName == geneCoverageStatusField && criterion.Operator == "in":
			for _, value := range values {
				if !slices.Contains(rule.StatusOrder, CoverageStatus(value)) {
					return GeneCoverageQuery{}, fmt.Errorf("status %q is not one of %v", value, rule.StatusOrder)
				}
			}
			query.Statuses = append(query.Statuses, values)
		default:
			return GeneCoverageQuery{}, fmt.Errorf("search criterion %q with operator %q is not supported", criterion.FieldName, criterion.Operator)
		}
	}
	return query, nil
}

func stringValues(criterion SearchCriterion) ([]string, error) {
	if len(criterion.Value) == 0 {
		return nil, fmt.Errorf("search criterion %q has no value", criterion.FieldName)
	}
	values := make([]string, len(criterion.Value))
	for i, value := range criterion.Value {
		text, ok := value.(string)
		if !ok {
			return nil, fmt.Errorf("search criterion %q has a value that is not a string", criterion.FieldName)
		}
		values[i] = text
	}
	return values, nil
}

func GeneCoverageDepthColumn(depth int) string {
	return fmt.Sprintf("coverage_%dx", depth)
}

func (r GeneCoverageRule) validateSort(sorts []SortBody) error {
	for _, sort := range sorts {
		if !slices.Contains(r.sortFields(), sort.Field) {
			return fmt.Errorf("sort field %q is not one of %s", sort.Field, strings.Join(r.sortFields(), ", "))
		}
		if sort.Order != "asc" && sort.Order != "desc" {
			return fmt.Errorf("sort order %q is not one of asc, desc", sort.Order)
		}
	}
	return nil
}

func (r GeneCoverageRule) sortFields() []string {
	fields := []string{geneCoverageGeneField, "chromosome", "size", "average_coverage", geneCoverageStatusField}
	for _, depth := range r.Depths {
		fields = append(fields, GeneCoverageDepthColumn(depth))
	}
	return fields
}

func (q GeneCoverageQuery) AppliedRule() GeneCoverageAppliedRule {
	return GeneCoverageAppliedRule{
		Depths:              q.Rule.Depths,
		CompletenessOptions: q.Rule.Completenesses,
		Default:             q.Rule.Default,
		Applied:             q.Criteria,
		WarningFloor:        q.Rule.WarningFloor,
		Unmappable: GeneCoverageUnmappableLimits{
			AverageCoverageBelow: q.Rule.UnmappableMeanBelow,
			Coverage5xBelow:      q.Rule.UnmappablePctBelow,
		},
		StatusOrder: q.Rule.StatusOrder,
	}
}

// StatusSQL expects the depth columns as percentages already rounded: a FLOAT reads back just under
// a limit it holds (0.95 gives 94.9999988).
func (q GeneCoverageQuery) StatusSQL(depth int) string {
	column := GeneCoverageDepthColumn(depth)
	return fmt.Sprintf("CASE WHEN average_coverage < %d OR %s < %d THEN '%s' WHEN %s >= %d THEN '%s' WHEN %s >= %d THEN '%s' ELSE '%s' END",
		q.Rule.UnmappableMeanBelow, GeneCoverageDepthColumn(q.Rule.Depths[0]), q.Rule.UnmappablePctBelow, CoverageStatusUnmappable,
		column, q.Criteria.Completeness, CoverageStatusPass,
		column, q.Rule.WarningFloor, CoverageStatusWarning,
		CoverageStatusFail)
}

// OrderSQL sorts the status by severity, so desc gives the worst first.
func (q GeneCoverageQuery) OrderSQL() []string {
	atDepth := GeneCoverageDepthColumn(q.Criteria.Depth) + " asc"
	sorts := q.Sort
	if len(sorts) == 0 {
		sorts = []SortBody{{Field: geneCoverageStatusField, Order: "desc"}}
	}
	var order []string
	for _, sort := range sorts {
		if sort.Field != geneCoverageStatusField {
			order = append(order, sort.Field+" "+sort.Order)
			continue
		}
		rankOrder := "asc"
		if sort.Order == "asc" {
			rankOrder = "desc"
		}
		order = append(order, q.Rule.statusRankSQL()+" "+rankOrder)
	}
	if sorts[len(sorts)-1].Field == geneCoverageStatusField {
		order = append(order, atDepth)
	}
	return append(order, geneCoverageGeneField+" asc")
}

func (r GeneCoverageRule) statusRankSQL() string {
	var b strings.Builder
	b.WriteString("CASE status")
	for rank, status := range r.StatusOrder {
		fmt.Fprintf(&b, " WHEN '%s' THEN %d", status, rank)
	}
	b.WriteString(" END")
	return b.String()
}

// DepthsUpToApplied are the depths that get a status.
func (q GeneCoverageQuery) DepthsUpToApplied() []int {
	return q.Rule.Depths[:slices.Index(q.Rule.Depths, q.Criteria.Depth)+1]
}

// ByDepth keys the values, given in the order of the depths of the rule, by depth.
func ByDepth[T any](depths []int, values []T) map[string]T {
	byDepth := make(map[string]T, len(values))
	for i, value := range values {
		byDepth[strconv.Itoa(depths[i])] = value
	}
	return byDepth
}

// UniqueGeneEntries trims the entries and keeps each one once, whatever its case, in the order given.
func UniqueGeneEntries(entries []string) []string {
	var unique []string
	seen := make(map[string]bool, len(entries))
	for _, entry := range entries {
		entry = strings.TrimSpace(entry)
		key := strings.ToUpper(entry)
		if entry != "" && !seen[key] {
			seen[key] = true
			unique = append(unique, entry)
		}
	}
	return unique
}

// MatchGenes splits the entries into those that name one of the genes, by symbol or Ensembl ID with
// case ignored, and the others.
func MatchGenes(entries []string, genes []GeneCoverage) GeneCoverageMatch {
	byName := make(map[string]string, 2*len(genes))
	for _, gene := range genes {
		byName[strings.ToUpper(gene.Symbol)] = gene.Symbol
		if gene.EnsemblGeneID != "" {
			byName[strings.ToUpper(gene.EnsemblGeneID)] = gene.Symbol
		}
	}
	match := GeneCoverageMatch{Matched: []GeneCoverageMatchedGene{}, Unmatched: []string{}}
	for _, entry := range entries {
		if symbol, ok := byName[strings.ToUpper(entry)]; ok {
			match.Matched = append(match.Matched, GeneCoverageMatchedGene{Entry: entry, Symbol: symbol})
		} else {
			match.Unmatched = append(match.Unmatched, entry)
		}
	}
	return match
}
