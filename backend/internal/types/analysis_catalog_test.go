package types

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func validCreateAnalysisCatalogRequest() CreateAnalysisCatalogRequest {
	return CreateAnalysisCatalogRequest{
		Code: "WGA-2",
		UpdateAnalysisCatalogRequest: UpdateAnalysisCatalogRequest{
			NameEn:            "Whole Genome Analysis",
			NameFr:            "Analyse du génome entier",
			CaseTypeCode:      "germline",
			DiagnosisLabCodes: []string{"LDM-CHUSJ"},
			PhenotypeIDs:      []string{"HP:0000001", "HP:0000002"},
		},
	}
}

func Test_CreateAnalysisCatalogRequest_Validate_AcceptsAValidRequest(t *testing.T) {
	assert.NoError(t, validCreateAnalysisCatalogRequest().Validate())
}

func Test_CreateAnalysisCatalogRequest_Validate_RejectsInvalidCode(t *testing.T) {
	req := validCreateAnalysisCatalogRequest()
	req.Code = "9 WGA"
	assert.ErrorContains(t, req.Validate(), `code "9 WGA" is invalid`)
}

func Test_UpdateAnalysisCatalogRequest_Validate_RejectsUnknownPriority(t *testing.T) {
	req := validCreateAnalysisCatalogRequest().UpdateAnalysisCatalogRequest
	req.PriorityCode = "whenever"
	assert.ErrorContains(t, req.Validate(), `unknown priority_code "whenever"`)
}

func Test_UpdateAnalysisCatalogRequest_Validate_RejectsNoLab(t *testing.T) {
	req := validCreateAnalysisCatalogRequest().UpdateAnalysisCatalogRequest
	req.DiagnosisLabCodes = []string{}
	assert.EqualError(t, req.Validate(), "diagnosis_lab_codes must list at least one laboratory")
}

func Test_UpdateAnalysisCatalogRequest_Validate_RejectsBlankLab(t *testing.T) {
	req := validCreateAnalysisCatalogRequest().UpdateAnalysisCatalogRequest
	req.DiagnosisLabCodes = []string{"LDM-CHUSJ", " "}
	assert.EqualError(t, req.Validate(), "diagnosis_lab_codes must not hold a blank value")
}

func Test_UpdateAnalysisCatalogRequest_Validate_RejectsDuplicateLab(t *testing.T) {
	req := validCreateAnalysisCatalogRequest().UpdateAnalysisCatalogRequest
	req.DiagnosisLabCodes = []string{"LDM-CHUSJ", "LDM-CHUSJ"}
	assert.EqualError(t, req.Validate(), `diagnosis_lab_codes lists "LDM-CHUSJ" more than once`)
}

func Test_UpdateAnalysisCatalogRequest_Validate_RejectsDuplicatePhenotype(t *testing.T) {
	req := validCreateAnalysisCatalogRequest().UpdateAnalysisCatalogRequest
	req.PhenotypeIDs = []string{"HP:0000001", "HP:0000001"}
	assert.EqualError(t, req.Validate(), `phenotype_ids lists "HP:0000001" more than once`)
}

func Test_UpdateAnalysisCatalogRequest_Priority_DefaultsToRoutine(t *testing.T) {
	req := validCreateAnalysisCatalogRequest().UpdateAnalysisCatalogRequest
	require.Equal(t, CasePriorityRoutine, req.Priority())

	req.PriorityCode = CasePriorityStat
	assert.Equal(t, CasePriorityStat, req.Priority())
}
