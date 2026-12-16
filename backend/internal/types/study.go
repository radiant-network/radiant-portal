package types

type Study struct {
	ID          int
	Code        string
	Name        string
	Description string
}

var StudyTable = Table{
	Name:           "study",
	FederationName: "radiant_jdbc.public.study",
	Alias:          "study",
}

func (Study) TableName() string {
	return StudyTable.Name
}

var StudyCodeField = Field{
	Name:            "code",
	Alias:           "study_code",
	CanBeSelected:   true,
	CanBeFiltered:   true,
	CanBeSorted:     true,
	CanBeAggregated: true,
	Table:           StudyTable,
}

var StudyNameField = Field{
	Name:            "name",
	Alias:           "study_name",
	CanBeSelected:   true,
	CanBeFiltered:   true,
	CanBeSorted:     true,
	CanBeAggregated: true,
	Table:           StudyTable,
}
