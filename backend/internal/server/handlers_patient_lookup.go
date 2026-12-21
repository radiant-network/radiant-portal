package server

import (
	"context"
	"errors"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/radiant-network/radiant-api/internal/types"
)

type patientLookupReader interface {
	LookupPatient(ctx context.Context, organizationCode, submitterPatientId string) (*types.PatientLookup, error)
}

func patientLookupParams(c *gin.Context) (organizationCode, submitterPatientId string) {
	return strings.TrimSpace(c.Query("organization_code")), strings.TrimSpace(c.Query("submitter_patient_id"))
}

// RequirePatientLookupParams runs before the can_read_pii gate, which would answer 403 to a lookup naming no organization.
func RequirePatientLookupParams(c *gin.Context) {
	organizationCode, submitterPatientId := patientLookupParams(c)
	if organizationCode == "" || submitterPatientId == "" {
		HandleValidationError(c, errors.New("organization_code and submitter_patient_id are required"))
		c.Abort()
	}
}

// LookupPatientHandler handles the lookup of a patient by organization and identifier
// @Summary Look up a patient by organization and identifier
// @Id lookupPatient
// @Description Returns the patient of the organization with this identifier, or null when there is none. Requires can_read_pii at the organization. Leading and trailing spaces are trimmed.
// @Tags patients
// @Security bearerauth
// @Param tenant path string true "Tenant code"
// @Param organization_code query string true "Organization code"
// @Param submitter_patient_id query string true "Patient identifier at the organization"
// @Produce json
// @Success 200 {object} types.PatientLookup
// @Failure 400 {object} types.ApiError
// @Failure 401 {object} types.ApiError
// @Failure 403 {object} types.ApiError
// @Failure 500 {object} types.ApiError
// @Header 500 {string} X-Correlation-ID "Unique id correlating this error with the server-side log entry"
// @Router /{tenant}/patients/lookup [get]
func LookupPatientHandler(repo patientLookupReader) gin.HandlerFunc {
	return func(c *gin.Context) {
		organizationCode, submitterPatientId := patientLookupParams(c)
		patient, err := repo.LookupPatient(c.Request.Context(), organizationCode, submitterPatientId)
		if err != nil {
			HandleError(c, err)
			return
		}
		c.JSON(http.StatusOK, patient)
	}
}
