package types

import (
	"context"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func geneCoverageCriterion(field string, operator string, values ...any) []SearchCriterion {
	return []SearchCriterion{{FieldName: field, Operator: operator, Value: values}}
}

func Test_GeneCoverageTable_IsPerTenant(t *testing.T) {
	assert.Equal(t, "cbtn_tenant.gene_coverage", GeneCoverageTable.TenantQualifiedName(ContextWithTenant(context.Background(), "cbtn")))
}

func Test_GeneCoverageSample_HistologyPicksTheRuleAndTheAlignment(t *testing.T) {
	somatic := SomaticGeneCoverageRule
	t.Cleanup(func() { SomaticGeneCoverageRule = somatic })
	SomaticGeneCoverageRule.WarningFloor = 80

	tumor := GeneCoverageSample{HistologyCode: "tumoral"}
	normal := GeneCoverageSample{HistologyCode: "normal"}

	assert.Equal(t, 80, tumor.Rule().WarningFloor)
	assert.Equal(t, AlignmentSomaticVariantCallingTaskTypeCode, tumor.AlignmentTaskTypeCode())
	assert.Equal(t, 95, normal.Rule().WarningFloor)
	assert.Equal(t, AlignmentGermlineVariantCallingTaskTypeCode, normal.AlignmentTaskTypeCode())
}

func Test_NewGeneCoverageListQuery_NoCriteria_TakesDefaults(t *testing.T) {
	query, err := NewGeneCoverageListQuery(GermlineGeneCoverageRule, GeneCoverageListBody{})

	require.NoError(t, err)
	assert.Equal(t, GeneCoverageAppliedCriteria{Depth: 30, Completeness: 98}, query.Criteria)
}

func Test_NewGeneCoverageListQuery_AcceptsEveryOfferedValue(t *testing.T) {
	for _, depth := range GermlineGeneCoverageRule.Depths {
		for _, completeness := range GermlineGeneCoverageRule.Completenesses {
			query, err := NewGeneCoverageListQuery(GermlineGeneCoverageRule, GeneCoverageListBody{Criteria: GeneCoverageCriteria{Depth: &depth, Completeness: &completeness}})
			require.NoError(t, err)
			assert.Equal(t, GeneCoverageAppliedCriteria{Depth: depth, Completeness: completeness}, query.Criteria)
		}
	}
}

func Test_NewGeneCoverageListQuery_RejectsInvalidBodies(t *testing.T) {
	zero, other := 0, 97
	for name, body := range map[string]GeneCoverageListBody{
		"depth zero":           {Criteria: GeneCoverageCriteria{Depth: &zero}},
		"completeness":         {Criteria: GeneCoverageCriteria{Completeness: &other}},
		"unknown field":        {SearchCriteria: geneCoverageCriterion("size", "in", "1")},
		"unsupported operator": {SearchCriteria: geneCoverageCriterion("status", "not-in", "fail")},
		"no value":             {SearchCriteria: geneCoverageCriterion("gene", "in")},
		"value not a string":   {SearchCriteria: geneCoverageCriterion("gene", "in", 1)},
		"unknown status":       {SearchCriteria: geneCoverageCriterion("status", "in", "bad")},
		"unknown sort field":   {Sort: []SortBody{{Field: "part", Order: "asc"}}},
		"unknown sort order":   {Sort: []SortBody{{Field: "gene", Order: "asc; DROP TABLE x"}}},
		"negative page index":  {PageIndex: -1},
	} {
		t.Run(name, func(t *testing.T) {
			_, err := NewGeneCoverageListQuery(GermlineGeneCoverageRule, body)
			assert.Error(t, err)
		})
	}
}

func Test_NewGeneCoverageExportQuery_SelectionIsOneMoreGeneCriterion(t *testing.T) {
	query, err := NewGeneCoverageExportQuery(GermlineGeneCoverageRule, GeneCoverageExportBody{
		SearchCriteria: geneCoverageCriterion("gene", "in", "BRCA1", "SCN1A"),
		Genes:          []string{" brca1 ", "BRCA1", "SMN1"},
	})

	require.NoError(t, err)
	assert.Equal(t, [][]string{{"BRCA1", "SCN1A"}, {"brca1", "SMN1"}}, query.Genes)
	assert.Nil(t, query.Pagination)
}

func Test_NewGeneCoverageExportQuery_BlankSelection_EveryFilteredGene(t *testing.T) {
	query, err := NewGeneCoverageExportQuery(GermlineGeneCoverageRule, GeneCoverageExportBody{
		SearchCriteria: geneCoverageCriterion("gene", "in", "SCN1A"),
		Genes:          []string{" ", ""},
	})

	require.NoError(t, err)
	assert.Equal(t, [][]string{{"SCN1A"}}, query.Genes)
}

func Test_NewGeneCoverageExportQuery_UnknownSortField_Error(t *testing.T) {
	_, err := NewGeneCoverageExportQuery(GermlineGeneCoverageRule, GeneCoverageExportBody{Sort: []SortBody{{Field: "part", Order: "asc"}}})

	assert.Error(t, err)
}

func Test_UniqueGeneEntries_TrimmedEachOnceWhateverTheCase(t *testing.T) {
	assert.Equal(t, []string{"brca1", "BRCAX"}, UniqueGeneEntries([]string{" brca1 ", "BRCA1", "", "BRCAX", "brcax"}))
}

func Test_MatchGenes_BySymbolOrEnsemblIDIgnoringCase(t *testing.T) {
	genes := []GeneCoverage{{Symbol: "BRCA1", EnsemblGeneID: "ENSG00000012048"}, {Symbol: "ENSG00000999999", EnsemblGeneID: "ENSG00000999999"}, {Symbol: "TWOLOCI"}}

	match := MatchGenes([]string{"brca1", "ensg00000012048", "BRCAX", "ENSG00000999999", "twoloci"}, genes)

	assert.Equal(t, GeneCoverageMatch{
		Matched: []GeneCoverageMatchedGene{
			{Entry: "brca1", Symbol: "BRCA1"},
			{Entry: "ensg00000012048", Symbol: "BRCA1"},
			{Entry: "ENSG00000999999", Symbol: "ENSG00000999999"},
			{Entry: "twoloci", Symbol: "TWOLOCI"},
		},
		Unmatched: []string{"BRCAX"},
	}, match)
}
