package server

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/stretchr/testify/assert"
)

type mockPatientLookupReader struct {
	patient                                    *types.PatientLookup
	err                                        error
	called                                     bool
	gotOrganizationCode, gotSubmitterPatientId string
}

func (m *mockPatientLookupReader) LookupPatient(_ context.Context, organizationCode, submitterPatientId string) (*types.PatientLookup, error) {
	m.called = true
	m.gotOrganizationCode, m.gotSubmitterPatientId = organizationCode, submitterPatientId
	return m.patient, m.err
}

func serveLookupPatient(repo patientLookupReader, query string) *httptest.ResponseRecorder {
	router := gin.Default()
	router.GET("/:tenant/patients/lookup", RequirePatientLookupParams, LookupPatientHandler(repo))
	w := httptest.NewRecorder()
	router.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/radiant/patients/lookup?"+query, nil))
	return w
}

func Test_LookupPatientHandler_Found_ParamsTrimmed(t *testing.T) {
	dateOfBirth := types.DateISO8601(time.Date(2012, 2, 3, 0, 0, 0, 0, time.UTC))
	repo := &mockPatientLookupReader{patient: &types.PatientLookup{
		ID: 1, OrganizationCode: "CHUSJ", SubmitterPatientId: "MRN-283773", FirstName: "Juliette", LastName: "Gagnon",
		SexCode: "female", DateOfBirth: &dateOfBirth, Jhn: "GAG1202030277", LifeStatusCode: "alive",
	}}
	w := serveLookupPatient(repo, "organization_code=%20CHUSJ%20&submitter_patient_id=%20MRN-283773%20")
	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, `{"id":1,"organization_code":"CHUSJ","submitter_patient_id":"MRN-283773","first_name":"Juliette","last_name":"Gagnon",
		"sex_code":"female","date_of_birth":"2012-02-03","jhn":"GAG1202030277","life_status_code":"alive"}`, w.Body.String())
	assert.Equal(t, "CHUSJ", repo.gotOrganizationCode)
	assert.Equal(t, "MRN-283773", repo.gotSubmitterPatientId)
}

func Test_LookupPatientHandler_NotFound_Null(t *testing.T) {
	w := serveLookupPatient(&mockPatientLookupReader{}, "organization_code=CHUSJ&submitter_patient_id=UNKNOWN")
	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, `null`, w.Body.String())
}

func Test_LookupPatientHandler_RepoError_500(t *testing.T) {
	w := serveLookupPatient(&mockPatientLookupReader{err: errors.New("boom")}, "organization_code=CHUSJ&submitter_patient_id=MRN-283773")
	assert.Equal(t, http.StatusInternalServerError, w.Code)
	assert.JSONEq(t, `{"status":500,"message":"Internal Server Error"}`, w.Body.String())
}

func Test_RequirePatientLookupParams_MissingOrganization_400(t *testing.T) {
	repo := &mockPatientLookupReader{}
	w := serveLookupPatient(repo, "submitter_patient_id=MRN-283773")
	assert.Equal(t, http.StatusBadRequest, w.Code)
	assert.False(t, repo.called)
}

func Test_RequirePatientLookupParams_BlankIdentifier_400(t *testing.T) {
	repo := &mockPatientLookupReader{}
	w := serveLookupPatient(repo, "organization_code=CHUSJ&submitter_patient_id=%20%20")
	assert.Equal(t, http.StatusBadRequest, w.Code)
	assert.False(t, repo.called)
}
