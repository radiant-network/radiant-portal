package starrocks

import (
	"testing"
	"time"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/repository/postgres"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// Fixture patient 1 is Juliette Gagnon, MRN-283773 at CHUSJ. The query runs on the tenant view, as in production.
func Test_LookupPatient_SameOrganizationAndIdentifierInAnotherTenant_NotReturned(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		db := env.Postgres
		require.NoError(t, db.Exec(`INSERT INTO organization (code, name, category_code, tenant_code) VALUES ('CHUSJ', 'CHUSJ', 'healthcare_provider', 'tenant_b')`).Error)
		require.NoError(t, db.Exec(`
			WITH person AS (INSERT INTO person (id, tenant_code, sex_code) VALUES (1060, 'tenant_b', 'male'))
			INSERT INTO patient (id, organization_code, tenant_code, life_status_code, submitter_patient_id, submitter_patient_id_type, person_id)
			VALUES (1060, 'CHUSJ', 'tenant_b', 'alive', 'MRN-283773', 'mrn', 1060)
		`).Error)
		defer func() {
			db.Exec(`DELETE FROM patient WHERE id = 1060`)
			db.Exec(`DELETE FROM person WHERE id = 1060`)
			db.Exec(`DELETE FROM organization WHERE code = 'CHUSJ' AND tenant_code = 'tenant_b'`)
		}()

		columns, err := postgres.NewTenantRepository(database.PostgresDB{DB: db}).FederatableColumns(t.Context(), []string{"patient"})
		require.NoError(t, err)
		tenantRepo := NewStarrocksTenantRepository(database.StarrocksDB{DB: env.Starrocks})
		require.NoError(t, tenantRepo.EnsureAuthDatabase(t.Context()))
		require.NoError(t, tenantRepo.EnsureClinicalViews(t.Context(), types.DefaultTenantCode, columns))

		repo := NewPatientsRepository(database.StarrocksDB{DB: env.Starrocks})
		patient, err := repo.LookupPatient(types.ContextWithTenant(t.Context(), types.DefaultTenantCode), "CHUSJ", "MRN-283773")
		require.NoError(t, err)
		dateOfBirth := types.DateISO8601(time.Date(2012, 2, 3, 0, 0, 0, 0, time.UTC))
		assert.Equal(t, &types.PatientLookup{
			ID:                 1,
			OrganizationCode:   "CHUSJ",
			SubmitterPatientId: "MRN-283773",
			FirstName:          "Juliette",
			LastName:           "Gagnon",
			SexCode:            "female",
			DateOfBirth:        &dateOfBirth,
			Jhn:                "GAG1202030277",
			LifeStatusCode:     "alive",
		}, patient)
	})
}
