package types

type Panel struct {
	ID       int
	Code     string
	NameEn   string
	NameFr   string
	TypeCode string
	Type     PanelType `gorm:"foreignKey:Code;references:TypeCode"`
}

var PanelTable = Table{
	Name:           "panel",
	FederationName: "radiant_jdbc.public.panel",
	Alias:          "panel",
}

func (Panel) TableName() string {
	return PanelTable.Name
}

var PanelCodeField = Field{
	Name:          "code",
	Alias:         "panel_code",
	CanBeSelected: true,
	CanBeFiltered: true,
	CanBeSorted:   true,
	Table:         PanelTable,
}

var PanelNameField = Field{
	Name:          "name_en",
	Localized:     true,
	Alias:         "panel_name",
	CanBeSelected: true,
	CanBeSorted:   true,
	Table:         PanelTable,
}

// UserPanel is a panel of a tenant the user holds a role in. Name is the legacy name, which saved filters hold.
type UserPanel struct {
	UserID string
	Code   string
	Name   *string
	NameEn string
	NameFr *string
}
