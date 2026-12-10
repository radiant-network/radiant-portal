package postgres

import (
	"context"
	"testing"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/observability"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
)

func auditCtx(ctx context.Context) context.Context {
	return observability.ContextWithRequestID(types.ContextWithActor(ctx, "user:tester"), "req-405")
}

func dropScratchTenant(t *testing.T, db *gorm.DB, tenant, userID string) {
	t.Cleanup(func() {
		db.Exec("DELETE FROM user_role WHERE user_id = ?", userID)
		db.Exec("DELETE FROM users WHERE user_id = ?", userID)
		db.Exec("DELETE FROM organization WHERE tenant_code = ?", tenant)
		db.Exec("DELETE FROM role WHERE tenant_code = ?", tenant) // cascades role_action and user_role
		db.Exec("DELETE FROM tenant WHERE code = ?", tenant)
	})
}

func Test_AuditedWrites_EveryAccessWriteRecordsTheActorAndRequestID(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		const tenant, userID = "zz_audit_writes", "a0d17000-0000-4000-8000-000000000405"
		db := database.PostgresDB{DB: env.Postgres}
		start := lastAuditID(t, env.Postgres)
		dropScratchTenant(t, env.Postgres, tenant, userID)
		ctx := auditCtx(t.Context())
		tenants, orgs, roles := NewTenantRepository(db), NewOrganizationRepository(db), NewRolesRepository(db)
		auth, users := NewAuthRepository(db), NewUsersRepository(db)

		require.NoError(t, tenants.EnsureTenant(ctx, tenant, tenant))
		require.NoError(t, tenants.SeedDefaultRoles(ctx, tenant))
		require.NoError(t, orgs.CreateOrganization(ctx, types.Organization{Code: "LAB", TenantCode: tenant, Name: "Lab", CategoryCode: "healthcare_provider"}))
		require.NoError(t, orgs.UpdateOrganization(ctx, tenant, "LAB", types.UpdateOrganizationRequest{Name: "Lab 2"}))
		require.NoError(t, roles.CreateRole(ctx, tenant, types.CreateRoleRequest{Code: "auditor", NameEn: "Auditor", Actions: []string{types.ActionViewKb}}))
		require.NoError(t, roles.UpdateRole(ctx, tenant, "auditor", types.UpdateRoleRequest{NameEn: "Auditors", Actions: []string{types.ActionViewKb}}))
		require.NoError(t, auth.UpsertUserWithGrants(ctx, userID, "", "", "", []types.Grant{{TenantCode: tenant, RoleCode: "auditor"}}, "tester"))
		require.NoError(t, users.UpdateTenantUserRoles(ctx, tenant, userID, "tester", []types.Grant{{TenantCode: tenant, RoleCode: types.RoleMember}}, nil))
		require.NoError(t, users.RemoveTenantUser(ctx, tenant, userID))
		require.NoError(t, roles.DeleteRole(ctx, tenant, "auditor"))

		entries := auditEntries(t, env.Postgres, start, "tenant_code = ? OR row_key ->> 'user_id' = ?", tenant, userID)
		tables := map[string]bool{}
		for _, e := range entries {
			tables[e.TableName] = true
			assert.Equal(t, "user:tester", e.Actor, "%s %s", e.TableName, e.Operation)
			require.NotNil(t, e.RequestID, "%s %s", e.TableName, e.Operation)
			assert.Equal(t, "req-405", *e.RequestID, "%s %s", e.TableName, e.Operation)
		}
		for _, table := range []string{"users", "tenant", "organization", "role", "role_action", "user_role"} {
			assert.True(t, tables[table], "no entry for %s", table)
		}

		var removalTransactions int64
		require.NoError(t, env.Postgres.Raw(`
			SELECT count(DISTINCT transaction_id) FROM auth_audit_log
			WHERE id > ? AND table_name = 'user_role' AND operation = 'delete' AND tenant_code = ? AND row_key ->> 'user_id' = ?`,
			start, tenant, userID).Scan(&removalTransactions).Error)
		assert.EqualValues(t, 1, removalTransactions, "a member removal deletes its grants in one transaction")
	})
}

func Test_AuditedWrites_RoleEditWritesOnlyTheActionsItChanges(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		const tenant = "zz_audit_role_edit"
		scratchTenant(t, env.Postgres, tenant)
		roles := NewRolesRepository(database.PostgresDB{DB: env.Postgres})
		require.NoError(t, roles.CreateRole(t.Context(), tenant, types.CreateRoleRequest{
			Code: "auditor", NameEn: "Auditor", Actions: []string{types.ActionViewKb, types.ActionSearchCase},
		}))
		start := lastAuditID(t, env.Postgres)

		require.NoError(t, roles.UpdateRole(t.Context(), tenant, "auditor", types.UpdateRoleRequest{
			NameEn: "Auditor", Actions: []string{types.ActionViewKb, types.ActionSeeAuthAuditLog},
		}))

		entries := auditEntries(t, env.Postgres, start, "tenant_code = ? AND table_name = 'role_action'", tenant)
		assert.ElementsMatch(t, []string{"role_action delete", "role_action insert"}, tableOperations(entries))
		var actions []string
		require.NoError(t, env.Postgres.Raw("SELECT action_code FROM role_action WHERE tenant_code = ? AND role_code = 'auditor'", tenant).Scan(&actions).Error)
		assert.ElementsMatch(t, []string{types.ActionViewKb, types.ActionSeeAuthAuditLog}, actions)
	})
}

func Test_AuditedWrites_FailedGrantLeavesNoUserNoGrantNoEntry(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		const tenant, userID = "zz_audit_provision", "a0d17000-0000-4000-8000-000000000406"
		scratchTenant(t, env.Postgres, tenant)
		seedRole(t, env.Postgres, tenant, "auditor")
		t.Cleanup(func() { purge(env.Postgres, userID) })
		start := lastAuditID(t, env.Postgres)

		err := NewAuthRepository(database.PostgresDB{DB: env.Postgres}).UpsertUserWithGrants(t.Context(), userID, "", "", "",
			[]types.Grant{{TenantCode: tenant, RoleCode: "auditor"}, {TenantCode: tenant, RoleCode: "no_such_role"}}, "tester")
		require.Error(t, err)

		var users, grants int64
		require.NoError(t, env.Postgres.Raw("SELECT count(*) FROM users WHERE user_id = ?", userID).Scan(&users).Error)
		require.NoError(t, env.Postgres.Raw("SELECT count(*) FROM user_role WHERE user_id = ?", userID).Scan(&grants).Error)
		assert.Zero(t, users)
		assert.Zero(t, grants)
		assert.Empty(t, auditEntries(t, env.Postgres, start, "row_key ->> 'user_id' = ?", userID))
	})
}
