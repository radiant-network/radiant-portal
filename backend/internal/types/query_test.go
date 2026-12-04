package types

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

func Test_NewAggregationQueryFromSqon_Return_Error_When_Aggregate_Field_Is_Unknown(t *testing.T) {
	t.Parallel()

	sqon := Sqon{
		Op: "and",
		Content: SqonArray{
			{Op: "in", Content: LeafContent{Field: "age", Value: []interface{}{30, 40}}},
			{Op: ">", Content: LeafContent{Field: "salary", Value: []interface{}{50000}}},
		},
	}

	aggregate := "unknown_field"

	_, err := NewAggregationQueryFromSqon(aggregate, &sqon, allEmpoyeeFields)

	assert.ErrorContains(t, err, "error during build aggregation")
	assert.ErrorContains(t, err, "unknown_field can not be aggregated")
}

// Dropping only the age child would count the rows with salary > 50000 alone, while the list
// also shows those that match on age.
func Test_NewAggregationQueryFromSqon_Or_On_Aggregate_Field_Drops_The_Whole_Or(t *testing.T) {
	t.Parallel()

	sqon := Sqon{
		Op: "or",
		Content: SqonArray{
			{Op: "in", Content: LeafContent{Field: "age", Value: []interface{}{30, 40}}},
			{Op: ">", Content: LeafContent{Field: "salary", Value: []interface{}{50000}}},
		},
	}

	query, err := NewAggregationQueryFromSqon("age", &sqon, allEmpoyeeFields)

	if assert.NoError(t, err) {
		assert.Empty(t, query.Filters(), "filters should be empty")
	}
}

func Test_NewAggregationQueryFromSqon_Or_With_A_Group_On_Aggregate_Field_Drops_The_Whole_Or(t *testing.T) {
	t.Parallel()

	sqon := Sqon{
		Op: "or",
		Content: SqonArray{
			{Op: "not", Content: SqonArray{
				{Op: "in", Content: LeafContent{Field: "age", Value: []interface{}{30}}},
			}},
			{Op: ">", Content: LeafContent{Field: "salary", Value: []interface{}{50000}}},
		},
	}

	query, err := NewAggregationQueryFromSqon("age", &sqon, allEmpoyeeFields)

	if assert.NoError(t, err) {
		assert.Empty(t, query.Filters(), "filters should be empty")
	}
}

func Test_NewAggregationQueryFromSqon_Or_With_An_Empty_Group_Is_Kept(t *testing.T) {
	t.Parallel()

	sqon := Sqon{
		Op: "or",
		Content: SqonArray{
			{Op: "and", Content: SqonArray{}},
			{Op: ">", Content: LeafContent{Field: "salary", Value: []interface{}{50000}}},
		},
	}

	query, err := NewAggregationQueryFromSqon("age", &sqon, allEmpoyeeFields)

	if assert.NoError(t, err) {
		orNode, ok := query.Filters().(*OrNode)
		if assert.True(t, ok) && assert.Len(t, orNode.Children, 1) {
			assert.Equal(t, &ComparisonNode{Operator: ">", Value: 50000, Field: salaryField}, orNode.Children[0])
		}
	}
}

func Test_NewAggregationQueryFromSqon_And_Keeps_Its_Other_Children_When_A_Nested_Or_Is_Dropped(t *testing.T) {
	t.Parallel()

	sqon := Sqon{
		Op: "and",
		Content: SqonArray{
			{Op: "in", Content: LeafContent{Field: "city", Value: []interface{}{"Montreal"}}},
			{Op: "or", Content: SqonArray{
				{Op: "in", Content: LeafContent{Field: "age", Value: []interface{}{30, 40}}},
				{Op: ">", Content: LeafContent{Field: "salary", Value: []interface{}{50000}}},
			}},
		},
	}

	query, err := NewAggregationQueryFromSqon("age", &sqon, allEmpoyeeFields)

	if assert.NoError(t, err) {
		andNode, ok := query.Filters().(*AndNode)
		if assert.True(t, ok) && assert.Len(t, andNode.Children, 1) {
			assert.Equal(t, &ComparisonNode{Operator: "in", Value: []interface{}{"Montreal"}, Field: cityField}, andNode.Children[0])
		}
	}
}

func Test_NewAggregationQueryFromSqon_Or_Without_Aggregate_Field_Is_Kept(t *testing.T) {
	t.Parallel()

	sqon := Sqon{
		Op: "and",
		Content: SqonArray{
			{Op: "in", Content: LeafContent{Field: "age", Value: []interface{}{30, 40}}},
			{Op: "or", Content: SqonArray{
				{Op: "in", Content: LeafContent{Field: "city", Value: []interface{}{"Montreal"}}},
				{Op: ">", Content: LeafContent{Field: "salary", Value: []interface{}{50000}}},
			}},
		},
	}

	query, err := NewAggregationQueryFromSqon("age", &sqon, allEmpoyeeFields)

	if assert.NoError(t, err) {
		andNode, ok := query.Filters().(*AndNode)
		if assert.True(t, ok) && assert.Len(t, andNode.Children, 1) {
			orNode, ok := andNode.Children[0].(*OrNode)
			if assert.True(t, ok) {
				assert.Len(t, orNode.Children, 2)
			}
		}
	}
}

// Under a not, the or acts as an and: dropping it whole would also drop the salary filter.
func Test_NewAggregationQueryFromSqon_Negated_Or_On_Aggregate_Field_Keeps_Its_Other_Children(t *testing.T) {
	t.Parallel()

	sqon := Sqon{
		Op: "not",
		Content: SqonArray{
			{Op: "or", Content: SqonArray{
				{Op: "in", Content: LeafContent{Field: "age", Value: []interface{}{30}}},
				{Op: ">", Content: LeafContent{Field: "salary", Value: []interface{}{50000}}},
			}},
		},
	}

	query, err := NewAggregationQueryFromSqon("age", &sqon, allEmpoyeeFields)

	if assert.NoError(t, err) {
		assert.Equal(t, &NotNode{Child: &OrNode{Children: []FilterNode{
			&ComparisonNode{Operator: ">", Value: 50000, Field: salaryField},
		}}}, query.Filters())
	}
}

// Under a not, the and acts as an or: keeping not(salary) would count too low.
func Test_NewAggregationQueryFromSqon_Negated_And_On_Aggregate_Field_Drops_The_Whole_And(t *testing.T) {
	t.Parallel()

	sqon := Sqon{
		Op: "not",
		Content: SqonArray{
			{Op: "and", Content: SqonArray{
				{Op: "in", Content: LeafContent{Field: "age", Value: []interface{}{30}}},
				{Op: ">", Content: LeafContent{Field: "salary", Value: []interface{}{50000}}},
			}},
		},
	}

	query, err := NewAggregationQueryFromSqon("age", &sqon, allEmpoyeeFields)

	if assert.NoError(t, err) {
		assert.Empty(t, query.Filters(), "filters should be empty")
	}
}

func Test_NewAggregationQueryFromSqon_Remove_Aggregate_Field_From_Filters_Not(t *testing.T) {
	t.Parallel()

	sqon := Sqon{
		Op: "not",
		Content: SqonArray{
			{Op: "in", Content: LeafContent{Field: "age", Value: []interface{}{30, 40}}},
		},
	}
	aggregate := "age"

	query, err := NewAggregationQueryFromSqon(aggregate, &sqon, allEmpoyeeFields)

	if assert.NoError(t, err) {
		assert.Empty(t, query.Filters(), "filters should be empty")
	}

}

func Test_NewAggregationQueryFromSqon_Return_Empty_Filter_If_Empty_Or(t *testing.T) {
	t.Parallel()

	sqon := Sqon{
		Op: "or",
		Content: SqonArray{
			{Op: "in", Content: LeafContent{Field: "age", Value: []interface{}{30, 40}}},
		},
	}

	aggregate := "age"

	query, err := NewAggregationQueryFromSqon(aggregate, &sqon, allEmpoyeeFields)

	if assert.NoError(t, err) {
		assert.Empty(t, query.Filters(), "filters should be empty")
	}
}

func Test_NewOccurrenceListQueryFromSqon_HasFieldFromTables_Return_True_If_Contains_Field_In_SelectedList(t *testing.T) {
	t.Parallel()
	fields := []string{"age", "salary", "department_name"}
	query, err := NewOccurrenceListQueryFromSqon(queryConfig, fields, nil, nil, nil)
	if assert.NoError(t, err) {
		assert.True(t, query.HasFieldFromTables(DepartmentTable))
	}
}

func Test_NewOccurrenceListQueryFromSqon_HasFieldFromTables_Return_False_If_Not_Contains_Field_In_SelectedList(t *testing.T) {
	t.Parallel()
	fields := []string{"age", "salary"}
	query, err := NewOccurrenceListQueryFromSqon(queryConfig, fields, nil, nil, nil)
	if assert.NoError(t, err) {
		assert.False(t, query.HasFieldFromTables(DepartmentTable))
	}
}

func Test_NewOccurrenceListQueryFromSqon_HasFieldFromTables_Return_True_If_Contains_Field_In_FilerFields(t *testing.T) {
	t.Parallel()
	fields := []string{"department_name"}
	sqon := Sqon{
		Op: "not",
		Content: SqonArray{
			{Op: "in", Content: LeafContent{Field: "age", Value: []interface{}{30, 40}}},
		},
	}
	query, err := NewOccurrenceListQueryFromSqon(queryConfig, fields, &sqon, nil, nil)
	if assert.NoError(t, err) {
		assert.True(t, query.HasFieldFromTables(EmployeeTable, DepartmentTable))
	}
}

func Test_NewOccurrenceListQueryFromSqon_HasFieldFromTables_Return_True_If_Not_Contains_Field_In_FilerFields_Or_Selected_Fields(t *testing.T) {
	t.Parallel()
	fields := []string{"salary"}
	sqon := Sqon{
		Op: "not",
		Content: SqonArray{
			{Op: "in", Content: LeafContent{Field: "age", Value: []interface{}{30, 40}}},
		},
	}
	query, err := NewOccurrenceListQueryFromSqon(queryConfig, fields, &sqon, nil, nil)
	if assert.NoError(t, err) {
		assert.False(t, query.HasFieldFromTables(DepartmentTable))
	}
}

func Test_NewAggregationQueryFromSqon_HasFieldFromTables_Return_True_If_Contains_Field_Aggregated(t *testing.T) {
	t.Parallel()
	query, err := NewAggregationQueryFromSqon("department_name", nil, allFields)
	if assert.NoError(t, err) {
		assert.True(t, query.HasFieldFromTables(DepartmentTable))
	}
}

func Test_NewAggregationQueryFromSqon_HasFieldFromTables_Agg_Return_False_If_Not_Contains_Field_Aggregated(t *testing.T) {
	t.Parallel()
	query, err := NewAggregationQueryFromSqon("salary", nil, allFields)
	if assert.NoError(t, err) {
		assert.False(t, query.HasFieldFromTables(DepartmentTable))
	}
}

func Test_NewAggregationQueryFromSqon_HasFieldFromTables_Return_True_If_Contains_Field_In_FilerFields(t *testing.T) {
	t.Parallel()

	sqon := Sqon{
		Op: "not",
		Content: SqonArray{
			{Op: "in", Content: LeafContent{Field: "age", Value: []interface{}{30, 40}}},
		},
	}
	query, err := NewAggregationQueryFromSqon("salary", &sqon, allFields)
	if assert.NoError(t, err) {
		assert.True(t, query.HasFieldFromTables(EmployeeTable, DepartmentTable))
	}
}

func Test_NewAggregationQueryFromSqon_HasFieldFromTables_Return_True_If_Not_Contains_Field_In_FilerFields_Or_Aggregated(t *testing.T) {
	t.Parallel()
	sqon := Sqon{
		Op: "not",
		Content: SqonArray{
			{Op: "in", Content: LeafContent{Field: "age", Value: []interface{}{30, 40}}},
		},
	}
	query, err := NewAggregationQueryFromSqon("salary", &sqon, allFields)
	if assert.NoError(t, err) {
		assert.False(t, query.HasFieldFromTables(DepartmentTable))
	}
}

func Test_NewOccurrenceCountQueryFromSqon_HasFieldFromTables_Return_True_If_Contains_Field_In_FilerFields(t *testing.T) {
	t.Parallel()
	sqon := Sqon{
		Op: "not",
		Content: SqonArray{
			{Op: "in", Content: LeafContent{Field: "age", Value: []interface{}{30, 40}}},
		},
	}
	query, err := NewOccurrenceCountQueryFromSqon(&sqon, allFields)
	if assert.NoError(t, err) {
		assert.True(t, query.HasFieldFromTables(EmployeeTable, DepartmentTable))
	}
}

func Test_NewOccurrenceCountQueryFromSqon_HasFieldFromTables_Return_True_If_Not_Contains_Field_In_FilerFields(t *testing.T) {
	t.Parallel()
	sqon := Sqon{
		Op: "not",
		Content: SqonArray{
			{Op: "in", Content: LeafContent{Field: "age", Value: []interface{}{30, 40}}},
		},
	}
	query, err := NewOccurrenceCountQueryFromSqon(&sqon, allFields)
	if assert.NoError(t, err) {
		assert.False(t, query.HasFieldFromTables(DepartmentTable))
	}
}

func Test_NewListQueryFromCriteria_Empty_Criteria(t *testing.T) {
	t.Parallel()
	fields := []string{"salary"}
	searchCriteria := make([]SearchCriterion, 0)
	query, err := NewListQueryFromCriteria(queryConfig, fields, searchCriteria, nil, nil)
	if assert.NoError(t, err) {
		assert.Nil(t, query.Filters())
	}
}

func Test_NewListQueryFromCriteria_Unknown_Field(t *testing.T) {
	t.Parallel()
	fields := []string{"salary"}
	searchCriteria := []SearchCriterion{{FieldName: "unknown", Value: []interface{}{"a", "b", "c"}}}
	_, err := NewListQueryFromCriteria(queryConfig, fields, searchCriteria, nil, nil)
	assert.ErrorContains(t, err, "error during build list query from search criteria")
	assert.ErrorContains(t, err, "unknown can not be filtered")
}

func Test_NewListQueryFromCriteria_Valid_Criteria(t *testing.T) {
	t.Parallel()
	fields := []string{"salary", "age"}
	searchCriteria := []SearchCriterion{{FieldName: "department_name", Value: []interface{}{"a", "b", "c"}}}
	query, err := NewListQueryFromCriteria(queryConfig, fields, searchCriteria, nil, nil)
	if assert.NoError(t, err) {
		assert.NotNil(t, query.Filters())
		assert.True(t, query.HasFieldFromTables(DepartmentTable, EmployeeTable))
	}
}

func Test_NewCountQueryFromCriteria_Empty_Criteria(t *testing.T) {
	t.Parallel()
	searchCriteria := make([]SearchCriterion, 0)
	query, err := NewCountQueryFromCriteria(searchCriteria, queryConfig.AllFields)
	if assert.NoError(t, err) {
		assert.Nil(t, query.Filters())
	}
}

func Test_NewCountQueryFromCriteria_Unknown_Field(t *testing.T) {
	t.Parallel()
	searchCriteria := []SearchCriterion{{FieldName: "unknown", Value: []interface{}{"a", "b", "c"}}}
	_, err := NewCountQueryFromCriteria(searchCriteria, queryConfig.AllFields)
	assert.ErrorContains(t, err, "error during build count query from search criteria")
	assert.ErrorContains(t, err, "unknown can not be filtered")
}

func Test_NewCountQueryFromCriteria_Valid_Criteria(t *testing.T) {
	t.Parallel()
	searchCriteria := []SearchCriterion{{FieldName: "department_name", Value: []interface{}{"a", "b", "c"}}}
	query, err := NewCountQueryFromCriteria(searchCriteria, queryConfig.AllFields)
	if assert.NoError(t, err) {
		assert.NotNil(t, query.Filters())
		assert.True(t, query.HasFieldFromTables(DepartmentTable, EmployeeTable))
	}
}

func Test_NewAggregationQueryFromCriteria_Unknown_Field(t *testing.T) {
	t.Parallel()
	searchCriteria := []SearchCriterion{{FieldName: "unknown", Value: []interface{}{"a", "b", "c"}}}
	_, err := NewAggregationQueryFromCriteria(searchCriteria, queryConfig.AllFields)
	assert.ErrorContains(t, err, "error during build agg query from search criteria")
	assert.ErrorContains(t, err, "unknown can not be filtered")
}
func Test_NewAggregationQueryFromCriteria_Valid_Criteria(t *testing.T) {
	t.Parallel()
	searchCriteria := []SearchCriterion{{FieldName: "department_name", Value: []interface{}{"a", "b", "c"}}}
	query, err := NewAggregationQueryFromCriteria(searchCriteria, queryConfig.AllFields)
	if assert.NoError(t, err) {
		assert.NotNil(t, query.Filters())
		assert.True(t, query.HasFieldFromTables(DepartmentTable, EmployeeTable))
	}
}

func Test_NewOccurrenceListQueryFromSqon_HasFieldFromTables_Return_True_If_Contains_Field_In_SortedFields_Only(t *testing.T) {
	t.Parallel()
	sort := []SortBody{{Field: "germline_pf_wgs", Order: "desc"}}
	query, err := NewOccurrenceListQueryFromSqon(GermlineCNVOccurrencesQueryConfig, nil, nil, nil, sort)
	if assert.NoError(t, err) {
		assert.True(t, query.HasFieldFromTables(GermlineCNVVariantFrequencyTable))
	}
}

func Test_NewOccurrenceListQueryFromSqon_GetFieldsFromTables_Return_Sorted_Field_Once_When_Also_Selected(t *testing.T) {
	t.Parallel()
	sort := []SortBody{{Field: "germline_pf_wgs", Order: "desc"}}
	query, err := NewOccurrenceListQueryFromSqon(GermlineCNVOccurrencesQueryConfig, []string{"germline_pf_wgs"}, nil, nil, sort)
	if assert.NoError(t, err) {
		assert.Equal(t, []Field{GermlineCNVPfWgsField}, query.GetFieldsFromTables(GermlineCNVVariantFrequencyTable))
	}
}

func Test_NewListQueryFromCriteria_HasFieldFromTables_Return_True_If_Contains_Field_In_SortedFields_Only(t *testing.T) {
	t.Parallel()
	sort := []SortBody{{Field: "germline_pf_wgs", Order: "asc"}}
	query, err := NewListQueryFromCriteria(GermlineCNVOccurrencesQueryConfig, nil, nil, nil, sort)
	if assert.NoError(t, err) {
		assert.True(t, query.HasFieldFromTables(GermlineCNVVariantFrequencyTable))
	}
}
