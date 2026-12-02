package types

import (
	"context"
	"testing"

	"github.com/magiconair/properties/assert"
)

func Test_FieldGetAlias_Return_Alias_If_Not_Empty(t *testing.T) {
	t.Parallel()
	f := Field{
		Name:  "name",
		Alias: "alias",
	}
	assert.Equal(t, f.GetAlias(), "alias")
}

func Test_FieldGetAlias_Return_Name_If_Empty(t *testing.T) {
	t.Parallel()
	f := Field{
		Name: "name",
	}
	assert.Equal(t, f.GetAlias(), "name")
}

func Test_Table_In_QualifiesNameWithSchema(t *testing.T) {
	t.Parallel()
	tbl := Table{Name: "cases", FederationName: "radiant_jdbc.public.cases"}
	assert.Equal(t, tbl.In("radiant_jdbc.public"), "radiant_jdbc.public.cases")
	assert.Equal(t, tbl.In("demo_tenant"), "demo_tenant.cases")
}

func Test_Table_TenantQualifiedName_Federated(t *testing.T) {
	t.Parallel()
	tbl := Table{Name: "cases", FederationName: "radiant_jdbc.public.cases"}
	assert.Equal(t, tbl.TenantQualifiedName(context.Background()), "radiant_jdbc.public.cases")
	assert.Equal(t, tbl.TenantQualifiedName(ContextWithTenant(context.Background(), "tenant1")), "tenant1_tenant.cases")
}

func Test_Table_TenantQualifiedName_PerTenant(t *testing.T) {
	t.Parallel()
	tbl := Table{Name: "germline__snv__occurrence", PerTenant: true}
	assert.Equal(t, tbl.TenantQualifiedName(context.Background()), "germline__snv__occurrence")
	assert.Equal(t, tbl.TenantQualifiedName(ContextWithTenant(context.Background(), "tenant1")), "tenant1_tenant.germline__snv__occurrence")
}

func Test_Table_TenantQualifiedName_Shared(t *testing.T) {
	t.Parallel()
	tbl := Table{Name: "snv__consequence"}
	assert.Equal(t, tbl.TenantQualifiedName(context.Background()), "snv__consequence")
	assert.Equal(t, tbl.TenantQualifiedName(ContextWithTenant(context.Background(), "tenant1")), "radiant.snv__consequence")
}

func Test_Table_In_FederationSchemaMatchesFederationName(t *testing.T) {
	t.Parallel()
	// In(FederationSchema) must reproduce the static FederationName so the legacy read path
	// is byte-identical until a tenant is bound to the context.
	assert.Equal(t, CaseTable.In(FederationSchema), CaseTable.FederationName)
	assert.Equal(t, PatientTable.In(FederationSchema), PatientTable.FederationName)
}

func Test_FindSortedFields_Return_Only_Valid_Field_And_Field_That_Can_Be_Sorted(t *testing.T) {
	t.Parallel()
	fields := []Field{
		{Name: "field1", CanBeSorted: true},
		{Name: "field2", CanBeSorted: false},
		{Name: "field3", CanBeSorted: true},
		GermlineSNVLocusIdField,
	}
	sorted := []SortBody{
		{Field: "field1", Order: "asc"},
		{Field: "field2", Order: "desc"},
		{Field: "field3", Order: "asc"},
		{Field: "field4", Order: "asc"},
	}
	expected := []SortField{
		{Field: fields[0], Order: "asc"},
		{Field: fields[2], Order: "asc"},
		{Field: fields[3], Order: "asc"},
	}
	defaultSorted := []SortField{
		{Field: fields[0], Order: "asc"},
	}
	result := findSortedFields(fields, sorted, defaultSorted, GermlineSNVLocusIdField)
	assert.Equal(t, result, expected)
}

func Test_FindSortedFields_Filter_out_Field_With_Bad_Order(t *testing.T) {
	t.Parallel()
	fields := []Field{
		{Name: "field1", CanBeSorted: true},
		{Name: "field2", CanBeSorted: false},
		{Name: "field3", CanBeSorted: true},
		GermlineSNVLocusIdField,
	}
	sorted := []SortBody{
		{Field: "field1", Order: "bad"},
		{Field: "field2", Order: "desc"},
		{Field: "field3", Order: "asc"},
		{Field: "field4", Order: "asc"},
	}
	expected := []SortField{
		{Field: fields[2], Order: "asc"},
		{Field: fields[3], Order: "asc"},
	}
	defaultSorted := []SortField{
		{Field: fields[0], Order: "asc"},
	}
	result := findSortedFields(fields, sorted, defaultSorted, GermlineSNVLocusIdField)
	assert.Equal(t, result, expected)
}

func Test_FieldSelectSQL_Selects_The_Column_As_The_Alias(t *testing.T) {
	t.Parallel()
	f := Field{Name: "code", Alias: "panel_code", Table: PanelTable}
	assert.Equal(t, f.SelectSQL(ContextWithLocale(context.Background(), LocaleFr)), "panel.code as panel_code")
}

func Test_FieldSelectSQL_Localized_Selects_The_Name_In_The_Request_Language(t *testing.T) {
	t.Parallel()
	f := Field{Name: "name_en", Alias: "panel_name", Table: PanelTable, Localized: true}
	assert.Equal(t, f.SelectSQL(ContextWithLocale(context.Background(), LocaleFr)), "COALESCE(NULLIF(panel.name_fr, ''), panel.name_en) as panel_name")
}
