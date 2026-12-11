package postgres

import (
	"errors"
	"fmt"
	"testing"
	"time"

	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
)

var errRollback = errors.New("rollback")

// scratchUser creates a user and deletes it after the test, so that a grant made by the test does not
// show in the memberships of a shared fixture user that a parallel test reads.
func scratchUser(t *testing.T, db *gorm.DB, userID string) {
	t.Helper()
	require.NoError(t, db.Exec("INSERT INTO users (user_id) VALUES (?)", userID).Error)
	t.Cleanup(func() {
		db.Exec("DELETE FROM user_role WHERE user_id = ?", userID)
		db.Exec("DELETE FROM users WHERE user_id = ?", userID)
	})
}

type auditEntry struct {
	TableName  string
	Operation  string
	TenantCode *string
	Actor      string
	RequestID  *string
	OldRow     *string
	NewRow     *string
}

// lastAuditID marks where a test starts: the log cannot be emptied, and a reused test container
// keeps the entries of earlier runs.
func lastAuditID(t *testing.T, db *gorm.DB) int64 {
	t.Helper()
	var id int64
	require.NoError(t, db.Raw("SELECT coalesce(max(id), 0) FROM auth_audit_log").Scan(&id).Error)
	return id
}

func auditEntries(t *testing.T, db *gorm.DB, after int64, where string, args ...any) []auditEntry {
	t.Helper()
	var entries []auditEntry
	require.NoError(t, db.Raw(`
		SELECT table_name, operation, tenant_code, actor, request_id, old_row::text AS old_row, new_row::text AS new_row
		FROM auth_audit_log WHERE id > ? AND (`+where+`) ORDER BY id`, append([]any{after}, args...)...).Scan(&entries).Error)
	return entries
}

func tableOperations(entries []auditEntry) []string {
	var ops []string
	for _, e := range entries {
		ops = append(ops, e.TableName+" "+e.Operation)
	}
	return ops
}

func Test_AuthAuditLog_RecordsEachChangeWithItsTenantAndDefaultActor(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		const tenant = "zz_audit_capture"
		const userID = "a0d17000-0000-4000-8000-000000000002"
		db := env.Postgres
		start := lastAuditID(t, db)
		scratchUser(t, db, userID)
		scratchTenant(t, db, tenant)
		t.Cleanup(func() { db.Exec("DELETE FROM organization WHERE tenant_code = ?", tenant) })

		require.NoError(t, db.Exec("INSERT INTO organization (code, name, category_code, tenant_code, notification_emails) VALUES ('LAB', 'Lab', 'healthcare_provider', ?, 'lab@example.invalid')", tenant).Error)
		require.NoError(t, db.Exec("UPDATE organization SET notification_emails = 'other@example.invalid' WHERE tenant_code = ?", tenant).Error)
		require.NoError(t, db.Exec("INSERT INTO role (tenant_code, code, name_en) VALUES (?, 'auditor', 'Auditor')", tenant).Error)
		require.NoError(t, db.Exec("INSERT INTO role_action (tenant_code, role_code, action_code) VALUES (?, 'auditor', ?)", tenant, types.ActionSeeAuthAuditLog).Error)
		require.NoError(t, db.Exec("UPDATE role SET name_en = 'Auditors' WHERE tenant_code = ? AND code = 'auditor'", tenant).Error)
		require.NoError(t, db.Exec("INSERT INTO user_role (user_id, tenant_code, org_code, role_code) VALUES (?, ?, NULL, 'auditor')", userID, tenant).Error)
		require.NoError(t, db.Exec("DELETE FROM user_role WHERE tenant_code = ?", tenant).Error)

		entries := auditEntries(t, db, start, "tenant_code = ?", tenant)
		assert.Equal(t, []string{
			"tenant insert", "organization insert", "role insert", "role_action insert", "role update", "user_role insert", "user_role delete",
		}, tableOperations(entries))
		for _, e := range entries {
			assert.Equal(t, "db:radiant", e.Actor)
		}
		require.NotNil(t, entries[1].NewRow)
		assert.NotContains(t, *entries[1].NewRow, "notification_emails")
		update := entries[4]
		require.NotNil(t, update.OldRow)
		require.NotNil(t, update.NewRow)
		assert.Contains(t, *update.OldRow, `"name_en": "Auditor"`)
		assert.Contains(t, *update.NewRow, `"name_en": "Auditors"`)
		assert.Nil(t, entries[6].NewRow)
		assert.Contains(t, *entries[6].OldRow, userID)
	})
}

func Test_AuthAuditLog_RecordsActorAndRequestIDOfTheTransaction(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		const tenant = "zz_audit_actor"
		start := lastAuditID(t, env.Postgres)
		scratchTenant(t, env.Postgres, tenant)

		require.NoError(t, env.Postgres.Transaction(func(tx *gorm.DB) error {
			if err := tx.Exec("SELECT set_config('app.actor', 'user:abc', true), set_config('app.request_id', 'req-1', true)").Error; err != nil {
				return err
			}
			return tx.Exec("INSERT INTO role (tenant_code, code, name_en) VALUES (?, 'auditor', 'Auditor')", tenant).Error
		}))

		entries := auditEntries(t, env.Postgres, start, "tenant_code = ? AND table_name = 'role'", tenant)
		require.Len(t, entries, 1)
		assert.Equal(t, "user:abc", entries[0].Actor)
		require.NotNil(t, entries[0].RequestID)
		assert.Equal(t, "req-1", *entries[0].RequestID)
	})
}

func Test_AuthAuditLog_RoleDeleteRecordsCascadedActionsAndGrants(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		const tenant = "zz_audit_cascade"
		const userID = "a0d17000-0000-4000-8000-000000000003"
		db := env.Postgres
		start := lastAuditID(t, db)
		scratchUser(t, db, userID)
		scratchTenant(t, db, tenant)
		require.NoError(t, db.Exec("INSERT INTO role (tenant_code, code, name_en) VALUES (?, 'auditor', 'Auditor')", tenant).Error)
		require.NoError(t, db.Exec("INSERT INTO role_action (tenant_code, role_code, action_code) VALUES (?, 'auditor', ?)", tenant, types.ActionSeeAuthAuditLog).Error)
		require.NoError(t, db.Exec("INSERT INTO user_role (user_id, tenant_code, org_code, role_code) VALUES (?, ?, NULL, 'auditor')", userID, tenant).Error)

		require.NoError(t, db.Exec("DELETE FROM role WHERE tenant_code = ? AND code = 'auditor'", tenant).Error)

		deletes := auditEntries(t, db, start, "tenant_code = ? AND operation = 'delete'", tenant)
		assert.ElementsMatch(t, []string{"role delete", "role_action delete", "user_role delete"}, tableOperations(deletes))
	})
}

func Test_AuthAuditLog_UsersEntryHoldsOnlyUserIDAndNoTenant(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		const userID = "a0d17000-0000-4000-8000-000000000001"
		db := env.Postgres
		start := lastAuditID(t, db)
		t.Cleanup(func() { db.Exec("DELETE FROM users WHERE user_id = ?", userID) })

		require.NoError(t, db.Exec("INSERT INTO users (user_id, email, first_name, last_name) VALUES (?, 'audit@test.authz', 'Ada', 'Audit')", userID).Error)
		require.NoError(t, db.Exec("UPDATE users SET email = 'other@test.authz', first_name = 'Bea', last_name = 'Other' WHERE user_id = ?", userID).Error)
		require.NoError(t, db.Exec("UPDATE users SET email = email WHERE user_id = ?", userID).Error)
		require.NoError(t, db.Exec("DELETE FROM users WHERE user_id = ?", userID).Error)

		entries := auditEntries(t, db, start, "table_name = 'users' AND row_key ->> 'user_id' = ?", userID)
		assert.Equal(t, []string{"users insert", "users delete"}, tableOperations(entries))
		for _, e := range entries {
			assert.Nil(t, e.TenantCode)
		}
		require.NotNil(t, entries[0].NewRow)
		assert.JSONEq(t, `{"user_id": "`+userID+`"}`, *entries[0].NewRow)
		require.NotNil(t, entries[1].OldRow)
		assert.JSONEq(t, `{"user_id": "`+userID+`"}`, *entries[1].OldRow)
	})
}

func Test_AuthAuditLog_TruncateRecordsEachRemovedRow(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		err := env.Postgres.Transaction(func(tx *gorm.DB) error {
			want := map[string]int64{}
			for _, table := range []string{"role", "role_action", "user_role"} {
				var n int64
				require.NoError(t, tx.Raw("SELECT count(*) FROM "+table).Scan(&n).Error)
				want[table] = n
			}

			require.NoError(t, tx.Exec("TRUNCATE role CASCADE").Error)

			for table, n := range want {
				var got int64
				require.NoError(t, tx.Raw(
					"SELECT count(*) FROM auth_audit_log WHERE transaction_id = txid_current() AND table_name = ? AND operation = 'delete'",
					table).Scan(&got).Error)
				assert.Equal(t, n, got, "delete entries of %s", table)
			}
			return errRollback
		})
		require.ErrorIs(t, err, errRollback)
	})
}

func Test_AuthAuditLog_RolledBackChangeLeavesNoEntry(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		const tenant = "zz_audit_rollback"
		start := lastAuditID(t, env.Postgres)
		scratchTenant(t, env.Postgres, tenant)

		err := env.Postgres.Transaction(func(tx *gorm.DB) error {
			require.NoError(t, tx.Exec("INSERT INTO role (tenant_code, code, name_en) VALUES (?, 'auditor', 'Auditor')", tenant).Error)
			return errRollback
		})
		require.ErrorIs(t, err, errRollback)

		assert.Empty(t, auditEntries(t, env.Postgres, start, "tenant_code = ? AND table_name = 'role'", tenant))
	})
}

func Test_AuthAuditLog_RefusesUpdateDeleteAndTruncate(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		for _, stmt := range []string{
			"UPDATE auth_audit_log SET actor = 'x'",
			"DELETE FROM auth_audit_log WHERE false",
			"TRUNCATE auth_audit_log",
		} {
			assert.ErrorContains(t, env.Postgres.Exec(stmt).Error, "append only", stmt)
		}
	})
}

func Test_AuthAuditLog_MigrationsSnapshotEveryRowAndSetTheirActor(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		// The shared database holds test data and other tests' entries: migrate an empty one.
		db := testutils.MigratedEmptyPostgres(t, fmt.Sprintf("auth_audit_migrations_%d", time.Now().UnixNano()))

		for _, table := range []string{"users", "tenant", "organization", "role", "role_action", "user_role"} {
			var rows, snapshots int64
			require.NoError(t, db.Raw("SELECT count(*) FROM "+table).Scan(&rows).Error)
			require.NoError(t, db.Raw("SELECT count(*) FROM auth_audit_log WHERE table_name = ? AND operation = 'snapshot' AND actor = 'migration'", table).Scan(&snapshots).Error)
			assert.Equal(t, rows, snapshots, "snapshot entries of %s", table)
		}

		var dbActors []string
		require.NoError(t, db.Raw("SELECT DISTINCT actor FROM auth_audit_log WHERE actor LIKE 'db:%'").Scan(&dbActors).Error)
		assert.Empty(t, dbActors, "a migration writes an access table without setting app.actor")

		var admins []string
		require.NoError(t, db.Raw(`
			SELECT r.tenant_code FROM role r
			LEFT JOIN role_action ra ON ra.tenant_code = r.tenant_code AND ra.role_code = r.code AND ra.action_code = ?
			WHERE r.code = 'tenant_admin' AND r.is_default AND ra.action_code IS NULL`,
			types.ActionSeeAuthAuditLog).Scan(&admins).Error)
		assert.Empty(t, admins, "tenant_admin roles without the action")
	})
}
