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
