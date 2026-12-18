package types

import (
	"errors"
	"fmt"
	"strings"
)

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

var AnalysisCatalogDiagnosisLabTable = Table{
	FederationName: "radiant_jdbc.public.analysis_catalog_diagnosis_lab",
	Name:           "analysis_catalog_diagnosis_lab",
	Alias:          "ca_lab",
}

var AnalysisCatalogPhenotypeTable = Table{
	FederationName: "radiant_jdbc.public.analysis_catalog_phenotype",
	Name:           "analysis_catalog_phenotype",
	Alias:          "ca_pheno",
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

var (
	ErrAnalysisCatalogNotFound   = errors.New("analysis not found")
	ErrAnalysisCatalogCodeExists = errors.New("an analysis with the same code already exists in this tenant")
	ErrAnalysisCatalogInUse      = errors.New("the analysis is used by at least one case, so it cannot be deleted")
)

// Fields an analysis catalog error is reported on, named after the request's own JSON fields.
const (
	AnalysisCatalogFieldDiagnosisLabs = "diagnosis_lab_codes"
	AnalysisCatalogFieldPhenotypes    = "phenotype_ids"
)

// AnalysisCatalogReferenceError names the ids of a request field that match nothing it may reference.
type AnalysisCatalogReferenceError struct {
	Field string
	IDs   []string
}

func (e *AnalysisCatalogReferenceError) Error() string {
	return fmt.Sprintf("%s: unknown %s", e.Field, strings.Join(e.IDs, ", "))
}

// UpdateAnalysisCatalogRequest is a full replacement: an omitted optional field is cleared. The panel
// and the description are not part of it and stay as they are.
// @Description Payload to edit an analysis of the tenant's catalog
// @Name UpdateAnalysisCatalogRequest
type UpdateAnalysisCatalogRequest struct {
	NameEn            TrimmedString  `json:"name_en" binding:"required"`
	NameFr            TrimmedString  `json:"name_fr" binding:"required"`
	CaseTypeCode      string         `json:"case_type_code" binding:"required,oneof=germline somatic" enums:"germline,somatic"`
	PriorityCode      string         `json:"priority_code,omitempty" enums:"routine,urgent,asap,stat"`
	DiagnosisLabCodes TrimmedStrings `json:"diagnosis_lab_codes" binding:"required"`
	PrimaryCondition  TrimmedString  `json:"primary_condition,omitempty"`
	PhenotypeIDs      TrimmedStrings `json:"phenotype_ids,omitempty"`
}

// Priority is the priority to store: routine when the request sets none.
func (r UpdateAnalysisCatalogRequest) Priority() string {
	if r.PriorityCode == "" {
		return CasePriorityRoutine
	}
	return r.PriorityCode
}

func (r UpdateAnalysisCatalogRequest) Validate() error {
	if r.PriorityCode != "" {
		if err := ValidateCasePriority(r.PriorityCode); err != nil {
			return err
		}
	}
	if len(r.DiagnosisLabCodes) == 0 {
		return fmt.Errorf("%s must list at least one laboratory", AnalysisCatalogFieldDiagnosisLabs)
	}
	if err := validateDistinctIDs(AnalysisCatalogFieldDiagnosisLabs, r.DiagnosisLabCodes); err != nil {
		return err
	}
	return validateDistinctIDs(AnalysisCatalogFieldPhenotypes, r.PhenotypeIDs)
}

func validateDistinctIDs(field string, ids []string) error {
	seen := map[string]bool{}
	for _, id := range ids {
		if strings.TrimSpace(id) == "" {
			return fmt.Errorf("%s must not hold a blank value", field)
		}
		if seen[id] {
			return fmt.Errorf("%s lists %q more than once", field, id)
		}
		seen[id] = true
	}
	return nil
}

// @Description Payload to create an analysis in the tenant's catalog
// @Name CreateAnalysisCatalogRequest
type CreateAnalysisCatalogRequest struct {
	Code TrimmedString `json:"code" binding:"required"`
	UpdateAnalysisCatalogRequest
}

func (r CreateAnalysisCatalogRequest) Validate() error {
	if !organizationCodePattern.MatchString(r.Code.String()) {
		return fmt.Errorf("code %q is invalid: must start with a letter and contain only letters, digits, underscores, or dashes (max 50)", r.Code)
	}
	return r.UpdateAnalysisCatalogRequest.Validate()
}

// @Description Analysis of the tenant's catalog, with the values a case of it gets by default
// @Name AnalysisCatalogResult
type AnalysisCatalogResult struct {
	Code             string         `json:"code" validate:"required"`
	NameEn           string         `json:"name_en" validate:"required"`
	NameFr           string         `json:"name_fr"`
	CaseTypeCode     string         `json:"case_type_code,omitempty" enums:"germline,somatic"`
	PriorityCode     string         `json:"priority_code" validate:"required" enums:"routine,urgent,asap,stat"`
	PrimaryCondition *Term          `json:"primary_condition"`
	DiagnosisLabs    []ValueSetItem `json:"diagnosis_labs" validate:"required"`
	Phenotypes       []Term         `json:"phenotypes" validate:"required"`
	Panel            *ValueSetItem  `json:"panel"`
	Description      string         `json:"description,omitempty"`
}
