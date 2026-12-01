package types

type AnalysisCatalog struct {
	ID      int
	Code    string
	NameEn  string
	NameFr  string
	PanelID int
	Panel   Panel `gorm:"foreignKey:ID;references:PanelID"`

	Description string
}

var AnalysisCatalogTable = Table{
	FederationName: "radiant_jdbc.public.analysis_catalog",
	Name:           "analysis_catalog",
	Alias:          "ca",
}

func (AnalysisCatalog) TableName() string {
	return AnalysisCatalogTable.Name
}

var AnalysisCatalogCodeField = Field{
	Name:            "code",
	Alias:           "analysis_catalog_code",
	CanBeSelected:   true,
	CanBeFiltered:   true,
	CanBeSorted:     true,
	CanBeAggregated: true,
	Table:           AnalysisCatalogTable,
}

var AnalysisCatalogNameField = Field{
	Name:          "name_en",
	Localized:     true,
	Alias:         "analysis_catalog_name",
	CanBeSelected: true,
	Table:         AnalysisCatalogTable,
}
