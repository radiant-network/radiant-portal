package postgres

import (
	"testing"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func Test_ValidateTenantCode_AcceptsLowerSnakeCase(t *testing.T) {
	for _, code := range []string{"radiant", "demo", "tenant_a", "cbtn2", "a1"} {
		if err := types.ValidateTenantCode(code); err != nil {
			t.Errorf("ValidateTenantCode(%q) = %v; want nil", code, err)
		}
	}
}

func Test_ValidateTenantCode_RejectsUnsafeInput(t *testing.T) {
	for _, code := range []string{"", "1abc", "Radiant", "te-nant", "te nant", "tenant_", "a.b", "x'; DROP DATABASE y; --"} {
		if err := types.ValidateTenantCode(code); err == nil {
			t.Errorf("ValidateTenantCode(%q) = nil; want error", code)
		}
	}
}

func Test_TenantRepository_EnsureTenant_InsertsIdempotentlyWithoutOverwriting(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewTenantRepository(database.PostgresDB{DB: env.Postgres})
		const code = "zz_ensure_tenant"
		defer env.Postgres.Exec("DELETE FROM tenant WHERE code = ?", code)

		require.NoError(t, repo.EnsureTenant(t.Context(), code, "First Name"))
		require.NoError(t, repo.EnsureTenant(t.Context(), code, "Second Name")) // ON CONFLICT DO NOTHING

		var name string
		require.NoError(t, env.Postgres.Raw("SELECT name FROM tenant WHERE code = ?", code).Scan(&name).Error)
		assert.Equal(t, "First Name", name, "re-running must not overwrite the existing tenant")
	})
}

func Test_TenantRepository_SeedDefaultRoles_SeedsCatalogIdempotently(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewTenantRepository(database.PostgresDB{DB: env.Postgres})
		const code = "zz_seed_roles"
		defer func() {
			env.Postgres.Exec("DELETE FROM role WHERE tenant_code = ?", code) // cascades role_action
			env.Postgres.Exec("DELETE FROM tenant WHERE code = ?", code)
		}()
		require.NoError(t, repo.EnsureTenant(t.Context(), code, "Seed Roles"))

		require.NoError(t, repo.SeedDefaultRoles(t.Context(), code))
		start := lastAuditID(t, env.Postgres)
		require.NoError(t, repo.SeedDefaultRoles(t.Context(), code)) // idempotent — no duplicate rows
		assert.Empty(t, auditEntries(t, env.Postgres, start, "tenant_code = ?", code), "a re-run with nothing to add writes no audit entry")

		var wantActions int64
		for _, r := range DefaultRoles {
			wantActions += int64(len(r.Actions))
		}
		var roleCount, actionCount int64
		require.NoError(t, env.Postgres.Raw("SELECT count(*) FROM role WHERE tenant_code = ?", code).Scan(&roleCount).Error)
		require.NoError(t, env.Postgres.Raw("SELECT count(*) FROM role_action WHERE tenant_code = ?", code).Scan(&actionCount).Error)
		assert.EqualValues(t, len(DefaultRoles), roleCount)
		assert.Equal(t, wantActions, actionCount)

		// A new tenant's seeded roles are locked, exactly like radiant's.
		var defaultCount int64
		require.NoError(t, env.Postgres.Raw("SELECT count(*) FROM role WHERE tenant_code = ? AND is_default", code).Scan(&defaultCount).Error)
		assert.EqualValues(t, len(DefaultRoles), defaultCount)
	})
}

// The create-tenant template must stay in step with what migration 000032 granted radiant's
// geneticist, otherwise a new tenant's geneticists cannot edit a case status.
func Test_TenantRepository_SeedDefaultRoles_GeneticistHoldsEditCase(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewTenantRepository(database.PostgresDB{DB: env.Postgres})
		const code = "zz_seed_edit_case"
		defer func() {
			env.Postgres.Exec("DELETE FROM role WHERE tenant_code = ?", code) // cascades role_action
			env.Postgres.Exec("DELETE FROM tenant WHERE code = ?", code)
		}()
		require.NoError(t, repo.EnsureTenant(t.Context(), code, "Seed Edit Status"))
		require.NoError(t, repo.SeedDefaultRoles(t.Context(), code))

		var actions []string
		require.NoError(t, env.Postgres.Raw(
			"SELECT action_code FROM role_action WHERE tenant_code = ? AND role_code = 'geneticist'", code).
			Scan(&actions).Error)
		assert.Contains(t, actions, types.ActionEditCase)
	})
}

func Test_TenantRepository_SeedDefaultRoles_TenantAdminHoldsSeeAuthAuditLog(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		const code = "zz_seed_audit_log"
		scratchTenant(t, env.Postgres, code)
		require.NoError(t, NewTenantRepository(database.PostgresDB{DB: env.Postgres}).SeedDefaultRoles(t.Context(), code))

		var actions []string
		require.NoError(t, env.Postgres.Raw(
			"SELECT action_code FROM role_action WHERE tenant_code = ? AND role_code = 'tenant_admin'", code).
			Scan(&actions).Error)
		assert.Contains(t, actions, types.ActionSeeAuthAuditLog)
	})
}

func Test_TenantRepository_SeedDefaultRoles_AddsMissingActionToExistingDefaultRole(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		const code = "zz_reseed_missing"
		scratchTenant(t, env.Postgres, code)
		repo := NewTenantRepository(database.PostgresDB{DB: env.Postgres})
		require.NoError(t, repo.SeedDefaultRoles(t.Context(), code))
		require.NoError(t, env.Postgres.Exec(
			"DELETE FROM role_action WHERE tenant_code = ? AND role_code = 'data_manager' AND action_code = ?",
			code, types.ActionManageAnalysisCatalog).Error)

		require.NoError(t, repo.SeedDefaultRoles(t.Context(), code))

		var actions []string
		require.NoError(t, env.Postgres.Raw(
			"SELECT action_code FROM role_action WHERE tenant_code = ? AND role_code = 'data_manager'", code).
			Scan(&actions).Error)
		assert.Contains(t, actions, types.ActionManageAnalysisCatalog)
	})
}

func Test_TenantRepository_SeedDefaultRoles_LeavesCustomRoleWithDefaultCodeUnchanged(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		withScratchTenant(t, env, "zz_reseed_custom", func(roles *RolesRepository, tenant string) {
			seedCustomRole(t, roles, tenant, types.CreateRoleRequest{
				Code: "data_manager", NameEn: "Custom Data Manager", Actions: []string{types.ActionViewKb},
			})

			require.NoError(t, NewTenantRepository(database.PostgresDB{DB: env.Postgres}).SeedDefaultRoles(t.Context(), tenant))

			var actions []string
			require.NoError(t, env.Postgres.Raw(
				"SELECT action_code FROM role_action WHERE tenant_code = ? AND role_code = 'data_manager'", tenant).
				Scan(&actions).Error)
			assert.Equal(t, []string{types.ActionViewKb}, actions)
		})
	})
}

func Test_TenantRepository_ListTenants_IncludesSeededDefault(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		codes, err := NewTenantRepository(database.PostgresDB{DB: env.Postgres}).ListTenants(t.Context())
		require.NoError(t, err)
		assert.Contains(t, codes, types.DefaultTenantCode) // "radiant", seeded by migration 000009
	})
}

func Test_TenantRepository_FederatableColumns_ExcludesJsonbAndUuid(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		cols, err := NewTenantRepository(database.PostgresDB{DB: env.Postgres}).FederatableColumns(t.Context(), []string{"interpretation_germline"})
		require.NoError(t, err)

		got := cols["interpretation_germline"]
		require.NotEmpty(t, got)
		assert.NotContains(t, got, "id", "uuid column must be excluded")
		assert.NotContains(t, got, "metadata", "jsonb column must be excluded")
		assert.Contains(t, got, "case_id", "a federatable column should be present")
	})
}
