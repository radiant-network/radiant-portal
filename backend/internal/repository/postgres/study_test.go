package postgres

import (
	"testing"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func Test_GetStudyByCode_OK(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewStudyRepository(database.PostgresDB{DB: env.Postgres})
		study, err := repo.GetStudyByCode(t.Context(), "N1", types.DefaultTenantCode)
		assert.NoError(t, err)
		assert.NotNil(t, study)
		assert.Equal(t, 1, study.ID)
		assert.Equal(t, "Phase one NeuroDev cases", study.Description)
	})
}

func Test_GetStudyByCode_NotFound(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewStudyRepository(database.PostgresDB{DB: env.Postgres})
		study, err := repo.GetStudyByCode(t.Context(), "notexists", types.DefaultTenantCode)
		assert.NoError(t, err)
		assert.Nil(t, study)
	})
}

func Test_GetStudyByCode_OtherTenantRow_NotReturned(t *testing.T) {
	// study.code is unique per (code, tenant_code), so two tenants can hold the same code.
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		db := env.Postgres
		repo := NewStudyRepository(database.PostgresDB{DB: db})
		require.NoError(t, db.Exec(`
			INSERT INTO study (id, code, name, description, tenant_code)
			VALUES (9010, 'STUDY-TENANT-ISO', 'Tenant Isolation Study', '', 'tenant_b')
		`).Error)
		defer db.Exec(`DELETE FROM study WHERE id = 9010`)

		study, err := repo.GetStudyByCode(t.Context(), "STUDY-TENANT-ISO", types.DefaultTenantCode)
		assert.NoError(t, err)
		assert.Nil(t, study, "a study that exists only in tenant_b must not resolve for radiant")

		study, err = repo.GetStudyByCode(t.Context(), "STUDY-TENANT-ISO", "tenant_b")
		assert.NoError(t, err)
		require.NotNil(t, study)
		assert.Equal(t, 9010, study.ID)
	})
}
