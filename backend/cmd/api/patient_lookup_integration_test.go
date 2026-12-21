package main

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/repository/postgres"
	"github.com/radiant-network/radiant-api/internal/repository/starrocks"
	"github.com/radiant-network/radiant-api/internal/server"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
)

// The fixture patients are all at CHUSJ: wendy holds can_read_pii at every organization, alice at CHOP only.
func lookupPatientAs(t *testing.T, userID, query string) *httptest.ResponseRecorder {
	t.Helper()
	var w *httptest.ResponseRecorder
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		authRepo := postgres.NewAuthRepository(database.PostgresDB{DB: env.Postgres})
		auth := &testutils.MockAuth{Id: userID}

		router := gin.New()
		tenantRoutes := router.Group("/:tenant")
		tenantRoutes.Use(server.RequireTenantAccess(auth, authRepo), unbindTenant)
		tenantRoutes.GET("/patients/lookup",
			server.RequirePatientLookupParams,
			server.RequireActionAt(auth, authRepo, types.ActionReadPII, server.OrgFromPatientLookupQuery),
			server.LookupPatientHandler(starrocks.NewPatientsRepository(database.StarrocksDB{DB: env.Starrocks})))

		w = httptest.NewRecorder()
		router.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/radiant/patients/lookup?"+query, nil))
	})
	return w
}

func Test_LookupPatient_PhiGranteeAtTheOrganization_ReturnsThePatient(t *testing.T) {
	w := lookupPatientAs(t, wendyID, "organization_code=CHUSJ&submitter_patient_id=MRN-283773")
	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, `{"id":1,"organization_code":"CHUSJ","submitter_patient_id":"MRN-283773","first_name":"Juliette","last_name":"Gagnon",
		"sex_code":"female","date_of_birth":"2012-02-03","jhn":"GAG1202030277","life_status_code":"alive"}`, w.Body.String())
}

func Test_LookupPatient_PhiGranteeAtTheOrganization_UnknownIdentifier_Null(t *testing.T) {
	w := lookupPatientAs(t, aliceID, "organization_code=CHOP&submitter_patient_id=UNKNOWN")
	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, `null`, w.Body.String())
}

func Test_LookupPatient_PhiGranteeAtTheOrganization_IdentifierOfAnotherOrganization_Null(t *testing.T) {
	w := lookupPatientAs(t, aliceID, "organization_code=CHOP&submitter_patient_id=MRN-283773")
	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, `null`, w.Body.String())
}

func Test_LookupPatient_PhiGranteeAtAnotherOrganization_ExistingPatient_Forbidden(t *testing.T) {
	w := lookupPatientAs(t, aliceID, "organization_code=CHUSJ&submitter_patient_id=MRN-283773")
	assert.Equal(t, http.StatusForbidden, w.Code)
}

func Test_LookupPatient_PhiGranteeAtAnotherOrganization_UnknownIdentifier_Forbidden(t *testing.T) {
	w := lookupPatientAs(t, aliceID, "organization_code=CHUSJ&submitter_patient_id=UNKNOWN")
	assert.Equal(t, http.StatusForbidden, w.Code)
}

func Test_LookupPatient_MissingOrganization_BadRequestBeforeTheGate(t *testing.T) {
	w := lookupPatientAs(t, mikeID, "submitter_patient_id=MRN-283773")
	assert.Equal(t, http.StatusBadRequest, w.Code)
}
