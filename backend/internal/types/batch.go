package types

import (
	"database/sql/driver"
	"encoding/json"
	"errors"
	"fmt"
	"time"
)

// ErrRecordExists is a batch record whose key another batch inserted after this one checked it.
var ErrRecordExists = errors.New("a record with the same key already exists")

type BatchSummary struct {
	Created int `json:"created"`
	Updated int `json:"updated"`
	Skipped int `json:"skipped"`
	Errors  int `json:"errors"`
}

func (s BatchSummary) Value() (driver.Value, error) {
	return json.Marshal(s)
}

func (s *BatchSummary) Scan(value interface{}) error {
	if value == nil {
		return nil
	}
	bytes, ok := value.([]byte)
	if !ok {
		return fmt.Errorf("failed to scan BatchSummary: %v", value)
	}
	return json.Unmarshal(bytes, s)
}

type BatchMessage struct {
	Code    string `json:"code"`
	Message string `json:"message"`
	Path    string `json:"path"`
}

type BatchReport struct {
	Infos    []BatchMessage `json:"info,omitempty"`
	Warnings []BatchMessage `json:"warn,omitempty"`
	Errors   []BatchMessage `json:"error,omitempty"`
}

func (e BatchReport) Value() (driver.Value, error) {
	return json.Marshal(e)
}

func (e *BatchReport) Scan(value interface{}) error {
	if value == nil {
		return nil
	}
	bytes, ok := value.([]byte)
	if !ok {
		return fmt.Errorf("failed to scan BatchReport: %v", value)
	}
	return json.Unmarshal(bytes, e)
}

type BatchStatus string

const (
	BatchStatusPending BatchStatus = "PENDING"
	BatchStatusRunning BatchStatus = "RUNNING"
	BatchStatusSuccess BatchStatus = "SUCCESS"
	BatchStatusError   BatchStatus = "ERROR"
)

type Batch struct {
	ID         string       `json:"id" validate:"required" gorm:"primary_key; unique; type:uuid; column:id; default:gen_random_uuid()"`
	DryRun     bool         `json:"dry_run"`
	BatchType  string       `json:"batch_type"`
	Status     BatchStatus  `json:"status"`
	CreatedOn  time.Time    `gorm:"autoCreateTime"`
	StartedOn  *time.Time   `json:"started_on,omitempty"`
	FinishedOn *time.Time   `json:"finished_on,omitempty"`
	Username   string       `json:"username"`
	Payload    string       `json:"payload"`
	Summary    BatchSummary `gorm:"column:summary;type:jsonb"`
	Report     BatchReport  `gorm:"column:report;type:jsonb"`
	TenantCode string       `gorm:"column:tenant_code" json:"-"`
}

var BatchTable = Table{
	Name:  "batch",
	Alias: "b",
}

func (Batch) TableName() string {
	return BatchTable.Name
}

// CreateBatchQueryParam represents the query parameters for creating a batch
// @Description CreateBatchQueryParam represents the query parameters for creating a batch
type CreateBatchQueryParam struct {
	DryRun bool `form:"dry_run"`
} //@Name CreateBatchQueryParam

// CreateBatchResponse represents the response returned when creating a new batch
// @Description CreateBatchResponse represents the response returned when creating a new batch
type CreateBatchResponse struct {
	ID        string      `json:"id"`
	DryRun    bool        `json:"dry_run"`
	BatchType string      `json:"batch_type"`
	Status    BatchStatus `json:"status"`
	CreatedOn time.Time   `json:"created_on"`
	Username  string      `json:"username"`
} //@Name CreateBatchResponse

// GetBatchResponse represents the response returned when retrieving a batch
// @Description GetBatchResponse represents the response returned when retrieving a batch
type GetBatchResponse struct {
	ID         string       `json:"id"`
	DryRun     bool         `json:"dry_run"`
	BatchType  string       `json:"batch_type"`
	Status     BatchStatus  `json:"status"`
	CreatedOn  time.Time    `json:"created_on"`
	StartedOn  *time.Time   `json:"started_on,omitempty"`
	FinishedOn *time.Time   `json:"finished_on,omitempty"`
	Username   string       `json:"username"`
	Summary    BatchSummary `json:"summary"`
	Report     BatchReport  `json:"report,omitempty"`
} //@Name GetBatchResponse
