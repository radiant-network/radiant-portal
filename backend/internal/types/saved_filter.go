package types

import (
	"encoding/json"
	"time"
)

type SavedFilter struct {
	ID        string          `json:"id" validate:"required" gorm:"primary_key; unique; type:uuid; column:id; default:gen_random_uuid()"`
	UserID    string          `json:"user_id" validate:"required"`
	Name      string          `json:"name" validate:"required"`
	Type      SavedFilterType `json:"type" validate:"required" enums:"germline_snv_occurrence,germline_cnv_occurrence,somatic_snv_occurrence,somatic_cnv_occurrence,germline_snv_variant,germline_cnv_variant,somatic_snv_variant,somatic_cnv_variant"`
	Favorite  *bool           `json:"favorite" validate:"required" gorm:"default:false"`
	Queries   JsonArray[Sqon] `gorm:"type:json" json:"queries" validate:"required"`
	CreatedOn time.Time       `json:"created_on" validate:"required"`
	UpdatedOn time.Time       `json:"updated_on" validate:"required"`
}

type SavedFilterCreationInput struct {
	Name    string          `json:"name" binding:"required"`
	Type    SavedFilterType `json:"type" binding:"required,oneof=germline_snv_occurrence germline_cnv_occurrence somatic_snv_occurrence somatic_cnv_occurrence germline_snv_variant germline_cnv_variant somatic_snv_variant somatic_cnv_variant"`
	Queries JsonArray[Sqon] `gorm:"type:json" json:"queries" binding:"required"`
}

type SavedFilterUpdateInput struct {
	Name     string          `json:"name" binding:"required"`
	Queries  JsonArray[Sqon] `gorm:"type:json" json:"queries" binding:"required"`
	Favorite *bool           `json:"favorite" binding:"required"`
}

var SavedFilterTable = Table{
	Name:  "saved_filter",
	Alias: "sf",
}

func (SavedFilter) TableName() string {
	return SavedFilterTable.Name
}

type SavedFilterType = string

const (
	GERMLINE_SNV_OCCURRENCE SavedFilterType = "germline_snv_occurrence"
	GERMLINE_CNV_OCCURRENCE SavedFilterType = "germline_cnv_occurrence"
	SOMATIC_SNV_OCCURRENCE  SavedFilterType = "somatic_snv_occurrence"
	SOMATIC_CNV_OCCURRENCE  SavedFilterType = "somatic_cnv_occurrence"
	GERMLINE_SNV_VARIANT    SavedFilterType = "germline_snv_variant"
	GERMLINE_CNV_VARIANT    SavedFilterType = "germline_cnv_variant"
	SOMATIC_SNV_VARIANT     SavedFilterType = "somatic_snv_variant"
	SOMATIC_CNV_VARIANT     SavedFilterType = "somatic_cnv_variant"
)

// SavedFilterQueries is a saved filter's raw queries, kept as stored so a rewrite loses no key. On an update,
// Previous holds the queries as read: a filter changed since is left as is.
type SavedFilterQueries struct {
	ID       string
	UserID   string
	Queries  json.RawMessage
	Previous json.RawMessage
}
