package server

import (
	"encoding/json"
	"testing"
	"time"

	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/stretchr/testify/assert"
)

var exportedAt = time.Date(2026, 11, 18, 14, 2, 11, 123456000, time.UTC)

func exportRow(actor types.AccessLogActor, change types.AccessLogChange) types.AccessLogExportRow {
	return types.AccessLogExportRow{
		Operation: types.AccessLogOperation{ChangedAt: exportedAt, Actor: actor, RequestID: "req-1"},
		Change:    change,
	}
}

var samRoy = types.AccessLogActor{Value: "user:sam-sub", Kind: "user",
	Person: &types.AccessLogPerson{UserID: "sam-sub", Email: "sam.roy@example.org", FirstName: "Sam", LastName: "Roy"}}

func Test_AccessLogCSVRecords_GrantNamesTheMemberAndTheRoleAtItsOrganization(t *testing.T) {
	row := exportRow(samRoy, types.AccessLogChange{ChangeType: types.AccessLogChangeRoleGrants, TableName: "user_role", Operation: "insert",
		RoleCode: "genetic_counselor", OrgCode: "CHUSJ", Member: &types.AccessLogPerson{UserID: "kim-sub", FirstName: "Kim", LastName: "Nguyen"}})
	row.RoleName, row.OrgName = "Genetic counselor", "CHU Sainte-Justine"

	assert.Equal(t, [][]string{{"2026-11-18T14:02:11Z", "Sam Roy", "sam.roy@example.org", "user", "Role granted", "Kim Nguyen",
		"", "", "Genetic counselor at CHU Sainte-Justine", "req-1"}}, accessLogCSVRecords(row))
}

func Test_AccessLogCSVRecords_UpdateWritesOneRowPerChangedField(t *testing.T) {
	row := exportRow(types.AccessLogActor{Value: "cmd:create-tenant", Kind: "cmd"}, types.AccessLogChange{
		ChangeType: types.AccessLogChangeRoleDefinitions, TableName: "role", Operation: "update", RoleCode: "lab_manager",
		Fields: []types.AccessLogField{
			{Name: "description_en", OldValue: json.RawMessage(`null`), NewValue: json.RawMessage(`"Runs the lab"`)},
			{Name: "name_en", OldValue: json.RawMessage(`"Lab manager"`), NewValue: json.RawMessage(`"Lab managers"`)},
		}})
	row.RoleName = "Lab managers"

	assert.Equal(t, [][]string{
		{"2026-11-18T14:02:11Z", "", "", "command", "Role updated", "Lab managers", "description_en", "", "Runs the lab", "req-1"},
		{"2026-11-18T14:02:11Z", "", "", "command", "Role updated", "Lab managers", "name_en", "Lab manager", "Lab managers", "req-1"},
	}, accessLogCSVRecords(row))
}

func Test_AccessLogCSVRecords_RemovalPutsTheItemInOldValue(t *testing.T) {
	row := exportRow(types.AccessLogActor{Value: "db:postgres", Kind: "db"}, types.AccessLogChange{
		ChangeType: types.AccessLogChangeRoleDefinitions, TableName: "role_action", Operation: "delete", RoleCode: "deleted_role", ActionCode: "can_view_kb"})

	assert.Equal(t, [][]string{{"2026-11-18T14:02:11Z", "", "", "database", "Action removed", "deleted_role", "", "can_view_kb", "", "req-1"}},
		accessLogCSVRecords(row), "a role deleted since shows its code")
}

func Test_AccessLogCSVRecords_SnapshotOfATenantWideMemberGrant(t *testing.T) {
	row := exportRow(types.AccessLogActor{Value: "migration", Kind: "migration"}, types.AccessLogChange{
		ChangeType: types.AccessLogChangeMembers, TableName: "user_role", Operation: "snapshot", RoleCode: "member",
		Member: &types.AccessLogPerson{UserID: "kim-sub", Email: "kim@example.org"}})
	row.RoleName = "Member"

	assert.Equal(t, [][]string{{"2026-11-18T14:02:11Z", "", "", "migration", "Present at start", "kim@example.org", "", "", "Member", "req-1"}},
		accessLogCSVRecords(row), "a member with no name is named by their email")
}

func Test_AccessLogCSVRecords_WildcardGrantOfAMemberKnownOnlyByID(t *testing.T) {
	row := exportRow(types.AccessLogActor{Value: "user:svc", Kind: "user", Person: &types.AccessLogPerson{UserID: "svc"}}, types.AccessLogChange{
		ChangeType: types.AccessLogChangeRoleGrants, TableName: "user_role", Operation: "delete", RoleCode: "geneticist", OrgCode: "*",
		Member: &types.AccessLogPerson{UserID: "kim-sub"}})

	assert.Equal(t, [][]string{{"2026-11-18T14:02:11Z", "", "", "user", "Role revoked", "kim-sub", "", "geneticist at all organizations", "", "req-1"}},
		accessLogCSVRecords(row), "a person with no name leaves the actor empty")
}

func Test_AccessLogCSVRecords_UnknownActorKindIsWrittenAsIs(t *testing.T) {
	row := exportRow(types.AccessLogActor{Value: "fixture", Kind: "fixture"}, types.AccessLogChange{
		ChangeType: types.AccessLogChangeRoleDefinitions, TableName: "role", Operation: "insert", RoleCode: "lab"})

	assert.Equal(t, "fixture", accessLogCSVRecords(row)[0][3])
}

func Test_AccessLogLabel_GrantEditedByHandReadsAsTableAndOperation(t *testing.T) {
	change := types.AccessLogChange{ChangeType: types.AccessLogChangeMembers, TableName: "user_role", Operation: "update"}

	assert.Equal(t, "user_role update", accessLogLabel(change))
}

func Test_AccessLogCSVRecords_EscapesFormulas(t *testing.T) {
	row := exportRow(types.AccessLogActor{Value: "migration", Kind: "migration"}, types.AccessLogChange{
		ChangeType: types.AccessLogChangeOrganizations, TableName: "organization", Operation: "update", OrgCode: "LAB",
		Fields: []types.AccessLogField{
			{Name: "a", NewValue: json.RawMessage(`"=1+1"`)}, {Name: "b", NewValue: json.RawMessage(`"+33"`)},
			{Name: "c", NewValue: json.RawMessage(`"-2"`)}, {Name: "d", NewValue: json.RawMessage(`"@SUM(A1)"`)},
			{Name: "e", NewValue: json.RawMessage(`"\tx"`)}, {Name: "f", NewValue: json.RawMessage(`"\rx"`)},
			{Name: "g", NewValue: json.RawMessage(`"a=b"`)}, {Name: "h", NewValue: json.RawMessage(`42`)},
		}})

	var values []string
	for _, record := range accessLogCSVRecords(row) {
		values = append(values, record[8])
	}
	assert.Equal(t, []string{"'=1+1", "'+33", "'-2", "'@SUM(A1)", "'\tx", "'\rx", "a=b", "42"}, values)
}
