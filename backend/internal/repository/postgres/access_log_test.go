package postgres

import (
	"context"
	"encoding/json"
	"slices"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
)

// accessLogHistory is the history seedAccessLog writes, one transaction per step, oldest first.
type accessLogHistory struct {
	tenant, other           string
	admin, member, previous string
	updatedAt, deletedAt    time.Time
}

// seedAccessLog writes, in a scratch tenant:
//
//	snapshot  migration          previous already held member when the log started
//	create    cmd:create-tenant  tenant, organization LAB, roles member and geneticist, geneticist's action
//	grant     user:admin req-1   member and geneticist@* to member
//	rename    user:admin req-1   geneticist renamed (same request id as grant)
//	delete    user:admin         geneticist deleted, cascading its action and grant
//
// and, in a second tenant, the same roles granted by the same admin to the same member: a decoy for
// every criterion.
func seedAccessLog(t *testing.T, db *gorm.DB, suffix string) accessLogHistory {
	t.Helper()
	// The log outlives the scratch tenant, so a rerun on a reused container needs new codes.
	suffix += strconv.FormatInt(time.Now().UnixNano(), 36)
	h := accessLogHistory{tenant: "zz_log_" + suffix, other: "zz_log_" + suffix + "_b",
		admin: "a0d17000-0406-4000-8000-" + suffix + "admin", member: "a0d17000-0406-4000-8000-" + suffix + "membr",
		previous: "a0d17000-0406-4000-8000-" + suffix + "prevs"}
	for _, tenant := range []string{h.tenant, h.other} {
		dropScratchTenant(t, db, tenant, h.member)
	}
	t.Cleanup(func() {
		db.Exec("DELETE FROM users WHERE user_id IN ?", []string{h.admin, h.previous})
	})
	require.NoError(t, db.Exec(`INSERT INTO users (user_id, email, first_name, last_name) VALUES
		(?, 'ada@lab.invalid', 'Ada', 'Lovelace'), (?, 'grace@lab.invalid', 'Grace', 'Hopper')`, h.admin, h.member).Error)

	step := func(actor, requestID string, statements ...string) {
		require.NoError(t, db.Transaction(func(tx *gorm.DB) error {
			if err := tx.Exec(`SELECT set_config('app.actor', ?, true), set_config('app.request_id', ?, true)`, actor, requestID).Error; err != nil {
				return err
			}
			for _, statement := range statements {
				if err := tx.Exec(statement, map[string]any{"tenant": h.tenant, "other": h.other, "member": h.member, "previous": h.previous}).Error; err != nil {
					return err
				}
			}
			return nil
		}))
	}
	step("migration", "", `SELECT auth_audit_write('user_role', 'snapshot', NULL,
		jsonb_build_object('user_id', CAST(@previous AS text), 'tenant_code', CAST(@tenant AS text), 'org_code', NULL::text, 'role_code', 'member'))`)
	step("cmd:create-tenant", "",
		`INSERT INTO tenant (code, name) VALUES (@tenant, 'Log tenant')`,
		`INSERT INTO organization (code, name, category_code, tenant_code) VALUES ('LAB', 'Lab', 'healthcare_provider', @tenant)`,
		`INSERT INTO role (tenant_code, code, name_en, name_fr) VALUES (@tenant, 'member', 'Member', 'Membre'), (@tenant, 'geneticist', 'Geneticist', NULL)`,
		`INSERT INTO role_action (tenant_code, role_code, action_code) VALUES (@tenant, 'geneticist', '`+types.ActionViewKb+`')`)
	step("user:"+h.admin, "req-1",
		`INSERT INTO user_role (user_id, tenant_code, org_code, role_code) VALUES (@member, @tenant, NULL, 'member'), (@member, @tenant, '*', 'geneticist')`)
	step("user:"+h.admin, "req-1", `UPDATE role SET name_en = 'Geneticists' WHERE tenant_code = @tenant AND code = 'geneticist'`)
	step("user:"+h.admin, "", `DELETE FROM role WHERE tenant_code = @tenant AND code = 'geneticist'`)
	step("user:"+h.admin, "",
		`INSERT INTO tenant (code, name) VALUES (@other, 'Other tenant')`,
		`INSERT INTO role (tenant_code, code, name_en) VALUES (@other, 'member', 'Member'), (@other, 'geneticist', 'Geneticist')`,
		`INSERT INTO user_role (user_id, tenant_code, org_code, role_code) VALUES (@member, @other, NULL, 'member'), (@member, @other, '*', 'geneticist')`)

	require.NoError(t, db.Raw(`SELECT max(changed_at) FROM auth_audit_log WHERE tenant_code = ? AND table_name = 'role' AND operation = 'update'`, h.tenant).Scan(&h.updatedAt).Error)
	require.NoError(t, db.Raw(`SELECT max(changed_at) FROM auth_audit_log WHERE tenant_code = ? AND table_name = 'role' AND operation = 'delete'`, h.tenant).Scan(&h.deletedAt).Error)
	return h
}

func searchAccessLogs(t *testing.T, db *gorm.DB, tenant string, query types.AccessLogQuery) ([]types.AccessLogOperation, int64) {
	t.Helper()
	if query.Pagination == nil {
		query.Pagination = types.ResolvePagination(0, 0, 0)
	}
	operations, count, err := NewAccessLogRepository(database.PostgresDB{DB: db}).SearchAccessLogs(t.Context(), tenant, query)
	require.NoError(t, err)
	return operations, count
}

// summary reads an operation as "actor: table operation subject ..." for compact assertions. Its
// changes are sorted: the order of a cascade's entries is Postgres's.
func summary(operations []types.AccessLogOperation) []string {
	var lines []string
	for _, op := range operations {
		var changes []string
		for _, c := range op.Changes {
			subject := c.RoleCode + c.ActionCode
			if c.TableName == "organization" {
				subject = c.OrgCode
			}
			if c.Member != nil {
				subject += "@" + c.Member.Email
			}
			changes = append(changes, c.TableName+" "+c.Operation+" "+subject)
		}
		slices.Sort(changes)
		lines = append(lines, op.Actor.Kind+": "+strings.Join(changes, " "))
	}
	return lines
}

func Test_SearchAccessLogs_ReturnsTheTenantOperationsMostRecentFirst(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		h := seedAccessLog(t, env.Postgres, "all")

		operations, count := searchAccessLogs(t, env.Postgres, h.tenant, types.AccessLogQuery{})

		assert.EqualValues(t, 5, count)
		assert.Equal(t, []string{
			"user: role delete geneticist role_action delete geneticist" + types.ActionViewKb + " user_role delete geneticist@grace@lab.invalid",
			"user: role update geneticist",
			"user: user_role insert geneticist@grace@lab.invalid user_role insert member@grace@lab.invalid",
			"cmd: organization insert LAB role insert geneticist role insert member role_action insert geneticist" + types.ActionViewKb,
			"migration: user_role snapshot member@",
		}, summary(operations), "no tenant or users entry, nothing from the other tenant, the cascade in one operation")
		assert.Equal(t, "req-1", operations[1].RequestID)
		assert.Equal(t, "req-1", operations[2].RequestID, "one request id over two transactions stays two operations")

		rename := operations[1]
		assert.Equal(t, types.AccessLogActor{Value: "user:" + h.admin, Kind: "user",
			Person: &types.AccessLogPerson{UserID: h.admin, Email: "ada@lab.invalid", FirstName: "Ada", LastName: "Lovelace"}}, rename.Actor)
		require.Len(t, rename.Changes, 1)
		assert.Equal(t, []types.AccessLogField{{Name: "name_en", OldValue: json.RawMessage(`"Geneticist"`), NewValue: json.RawMessage(`"Geneticists"`)}},
			rename.Changes[0].Fields, "an update lists only the changed field")

		grant := operations[2].Changes[0]
		assert.Equal(t, &types.AccessLogPerson{UserID: h.member, Email: "grace@lab.invalid", FirstName: "Grace", LastName: "Hopper"}, grant.Member)
		assert.Equal(t, types.AccessLogChangeMembers, grant.ChangeType)

		create := operations[3]
		assert.Equal(t, types.AccessLogActor{Value: "cmd:create-tenant", Kind: "cmd"}, create.Actor)

		snapshot := operations[4].Changes[0]
		assert.Equal(t, &types.AccessLogPerson{UserID: h.previous}, snapshot.Member, "a person missing from users keeps the id only")
	})
}

func Test_SearchAccessLogs_MemberCriterionKeepsOnlyTheMemberGrants(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		h := seedAccessLog(t, env.Postgres, "mbr")

		operations, count := searchAccessLogs(t, env.Postgres, h.tenant, types.AccessLogQuery{UserID: h.member})
		previous, _ := searchAccessLogs(t, env.Postgres, h.tenant, types.AccessLogQuery{UserID: h.previous})

		assert.EqualValues(t, 2, count)
		assert.Equal(t, []string{
			"user: user_role delete geneticist@grace@lab.invalid",
			"user: user_role insert geneticist@grace@lab.invalid user_role insert member@grace@lab.invalid",
		}, summary(operations), "the role delete returns only the member's grant")
		assert.Equal(t, []string{"migration: user_role snapshot member@"}, summary(previous), "a member granted before the log starts at the snapshot")
	})
}

func Test_SearchAccessLogs_RoleCriterionKeepsTheRoleItsActionsAndItsGrants(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		h := seedAccessLog(t, env.Postgres, "rol")

		operations, count := searchAccessLogs(t, env.Postgres, h.tenant, types.AccessLogQuery{Role: "geneticist"})

		assert.EqualValues(t, 4, count)
		assert.Equal(t, []string{
			"user: role delete geneticist role_action delete geneticist" + types.ActionViewKb + " user_role delete geneticist@grace@lab.invalid",
			"user: role update geneticist",
			"user: user_role insert geneticist@grace@lab.invalid",
			"cmd: role insert geneticist role_action insert geneticist" + types.ActionViewKb,
		}, summary(operations))
	})
}

func Test_SearchAccessLogs_ActorAndChangeTypeCriteriaCombine(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		h := seedAccessLog(t, env.Postgres, "act")

		operations, count := searchAccessLogs(t, env.Postgres, h.tenant, types.AccessLogQuery{Actor: "user:" + h.admin,
			ChangeTypes: []types.AccessLogChangeType{types.AccessLogChangeRoleGrants, types.AccessLogChangeOrganizations}})

		assert.EqualValues(t, 2, count)
		assert.Equal(t, []string{
			"user: user_role delete geneticist@grace@lab.invalid",
			"user: user_role insert geneticist@grace@lab.invalid",
		}, summary(operations), "role grants exclude the member role")

		organizations, _ := searchAccessLogs(t, env.Postgres, h.tenant, types.AccessLogQuery{
			ChangeTypes: []types.AccessLogChangeType{types.AccessLogChangeOrganizations}})
		assert.Equal(t, []string{"cmd: organization insert LAB"}, summary(organizations))
		assert.Equal(t, types.AccessLogChangeOrganizations, organizations[0].Changes[0].ChangeType)
	})
}

// exportKeys reads each exported change as "transaction table operation subject", in file order.
func exportKeys(t *testing.T, ctx context.Context, db *gorm.DB, tenant string, query types.AccessLogQuery) ([]string, []types.AccessLogExportRow) {
	t.Helper()
	var keys []string
	var rows []types.AccessLogExportRow
	require.NoError(t, NewAccessLogRepository(database.PostgresDB{DB: db}).ExportAccessLogs(ctx, tenant, query, func(row types.AccessLogExportRow) error {
		keys = append(keys, changeKey(row.Operation, row.Change))
		rows = append(rows, row)
		return nil
	}))
	return keys, rows
}

func changeKey(op types.AccessLogOperation, c types.AccessLogChange) string {
	return strconv.FormatInt(op.TransactionID, 10) + " " + c.TableName + " " + c.Operation + " " + c.RoleCode + c.ActionCode + c.OrgCode
}

func Test_ExportAccessLogs_HoldsWhatTheSearchReturnsOverAllPages(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		h := seedAccessLog(t, env.Postgres, "exp")

		for _, query := range []types.AccessLogQuery{{}, {Role: "geneticist"}, {UserID: h.member}} {
			var searched []string
			for page := 0; ; page++ {
				operations, _ := searchAccessLogs(t, env.Postgres, h.tenant, types.AccessLogQuery{Role: query.Role, UserID: query.UserID,
					Pagination: &types.Pagination{Limit: 2, PageIndex: page}})
				if len(operations) == 0 {
					break
				}
				for _, op := range operations {
					for _, c := range op.Changes {
						searched = append(searched, changeKey(op, c))
					}
				}
			}
			exported, _ := exportKeys(t, t.Context(), env.Postgres, h.tenant, query)
			assert.Equal(t, searched, exported, "same changes, same order, nothing from the other tenant (query %+v)", query)
		}

		names := func(ctx context.Context) map[string]string {
			_, rows := exportKeys(t, ctx, env.Postgres, h.tenant, types.AccessLogQuery{})
			byChange := map[string]string{}
			for _, row := range rows {
				byChange[row.Change.TableName+" "+row.Change.Operation+" "+row.Change.RoleCode+row.Change.OrgCode] = row.RoleName + "|" + row.OrgName
			}
			return byChange
		}
		english, french := names(t.Context()), names(types.ContextWithLocale(t.Context(), types.LocaleFr))
		assert.Equal(t, "|Lab", english["organization insert LAB"])
		assert.Equal(t, "Member|", english["user_role insert member"])
		assert.Equal(t, "|", english["user_role insert geneticist*"], "a role deleted since has no name: the file shows its code")
		assert.Equal(t, "Membre|", french["user_role insert member"], "the role name in the request's language")
	})
}

func Test_SearchAccessLogs_DateRangeIncludesFromAndExcludesTo(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		h := seedAccessLog(t, env.Postgres, "dat")

		operations, count := searchAccessLogs(t, env.Postgres, h.tenant, types.AccessLogQuery{From: &h.updatedAt, To: &h.deletedAt})

		assert.EqualValues(t, 1, count)
		assert.Equal(t, []string{"user: role update geneticist"}, summary(operations))
	})
}

func Test_SearchAccessLogs_PagesOperationsAndCountsThemAll(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		h := seedAccessLog(t, env.Postgres, "pag")

		operations, count := searchAccessLogs(t, env.Postgres, h.tenant, types.AccessLogQuery{Pagination: &types.Pagination{Limit: 2, PageIndex: 1}})
		beyond, beyondCount := searchAccessLogs(t, env.Postgres, h.tenant, types.AccessLogQuery{Pagination: &types.Pagination{Limit: 2, PageIndex: 3}})

		assert.EqualValues(t, 5, count)
		assert.Equal(t, []string{
			"user: user_role insert geneticist@grace@lab.invalid user_role insert member@grace@lab.invalid",
			"cmd: organization insert LAB role insert geneticist role insert member role_action insert geneticist" + types.ActionViewKb,
		}, summary(operations), "an operation is never split across pages")
		assert.Empty(t, beyond)
		assert.EqualValues(t, 5, beyondCount)
	})
}
