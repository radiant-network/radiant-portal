package types

import "encoding/json"

// UserPreferenceContent is a preference's raw content, kept as stored so a rewrite loses no key. On an update,
// Previous holds the content as read: a preference changed since is left as is.
type UserPreferenceContent struct {
	UserID   string
	Key      string
	Content  json.RawMessage
	Previous json.RawMessage
}

var UserPreferenceTable = Table{
	Name:  "user_preference",
	Alias: "pref",
}

func (UserPreference) TableName() string {
	return UserPreferenceTable.Name
}

type UserPreference struct {
	UserID  string                       `json:"-" validate:"required" gorm:"type:uuid; primary_key;"`
	Key     string                       `json:"key" validate:"required" gorm:"primary_key;"`
	Content JsonMap[string, interface{}] `gorm:"type:json" json:"content" validate:"required"`
}
