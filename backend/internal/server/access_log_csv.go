package server

import (
	"cmp"
	"encoding/json"
	"slices"
	"strings"
	"time"

	"github.com/radiant-network/radiant-api/internal/types"
)

var accessLogCSVHeader = []string{"Date and time", "Actor name", "Actor email", "Actor kind", "Type of change",
	"Subject", "Field", "Old value", "New value", "Request id"}

var accessLogActorKinds = map[string]string{"user": "user", "cmd": "command", "db": "database", "migration": "migration"}

// accessLogLabels names a change by its kind (the type of a grant, else its table) and operation.
var accessLogLabels = map[string]map[string]string{
	string(types.AccessLogChangeMembers):    {"insert": "Member added", "delete": "Member removed"},
	string(types.AccessLogChangeRoleGrants): {"insert": "Role granted", "delete": "Role revoked"},
	"role":                                  {"insert": "Role created", "update": "Role updated", "delete": "Role deleted"},
	"role_action":                           {"insert": "Action added", "delete": "Action removed"},
	"organization":                          {"insert": "Organization created", "update": "Organization updated", "delete": "Organization deleted"},
}

// accessLogCSVRecords renders one change as CSV records: one per changed field of an update, one
// otherwise. Cells are escaped against spreadsheet formulas.
func accessLogCSVRecords(row types.AccessLogExportRow) [][]string {
	op, change := row.Operation, row.Change
	actorName, actorEmail := "", ""
	if person := op.Actor.Person; person != nil {
		actorName, actorEmail = personName(*person), person.Email
	}
	kind := cmp.Or(accessLogActorKinds[op.Actor.Kind], op.Actor.Kind)
	prefix := []string{op.ChangedAt.UTC().Format(time.RFC3339), actorName, actorEmail, kind, accessLogLabel(change),
		accessLogSubject(row)}

	var records [][]string
	if change.Operation == "update" {
		for _, field := range change.Fields {
			records = append(records, append(slices.Clone(prefix), field.Name, fieldValue(field.OldValue), fieldValue(field.NewValue), op.RequestID))
		}
	} else {
		item := accessLogItem(row)
		oldValue, newValue := "", item
		if change.Operation == "delete" {
			oldValue, newValue = item, ""
		}
		records = append(records, append(slices.Clone(prefix), "", oldValue, newValue, op.RequestID))
	}
	for _, record := range records {
		for i, cell := range record {
			record[i] = escapeFormula(cell)
		}
	}
	return records
}

// accessLogLabel names a change; a snapshot entry is a row present when the log started. A change
// with no label, such as a grant edited by hand in the database, reads as its table and operation.
func accessLogLabel(change types.AccessLogChange) string {
	if change.Operation == "snapshot" {
		return "Present at start"
	}
	kind := change.TableName
	if kind == "user_role" {
		kind = string(change.ChangeType)
	}
	if label := accessLogLabels[kind][change.Operation]; label != "" {
		return label
	}
	return change.TableName + " " + change.Operation
}

// accessLogSubject names what changed: the member of a grant (their name, else their email, else
// their id, so every row names it), else the role or the organization.
func accessLogSubject(row types.AccessLogExportRow) string {
	change := row.Change
	switch change.TableName {
	case "user_role":
		if member := change.Member; member != nil {
			return cmp.Or(personName(*member), member.Email, member.UserID)
		}
		return ""
	case "organization":
		return cmp.Or(row.OrgName, change.OrgCode)
	default:
		return cmp.Or(row.RoleName, change.RoleCode)
	}
}

// accessLogItem names the added or removed item: a grant's role and organization, an action, a role
// or an organization. A role or organization deleted since shows its code.
func accessLogItem(row types.AccessLogExportRow) string {
	change := row.Change
	role := cmp.Or(row.RoleName, change.RoleCode)
	switch change.TableName {
	case "user_role":
		switch change.OrgCode {
		case "":
			return role
		case "*":
			return role + " at all organizations"
		default:
			return role + " at " + cmp.Or(row.OrgName, change.OrgCode)
		}
	case "role_action":
		return change.ActionCode
	case "organization":
		return cmp.Or(row.OrgName, change.OrgCode)
	default:
		return role
	}
}

func personName(person types.AccessLogPerson) string {
	return strings.TrimSpace(person.FirstName + " " + person.LastName)
}

// fieldValue writes a JSON value as text: a string without its quotes, null as empty, anything else
// as its JSON form.
func fieldValue(value any) string {
	raw, ok := value.(json.RawMessage)
	if !ok || len(raw) == 0 || string(raw) == "null" {
		return ""
	}
	var s string
	if json.Unmarshal(raw, &s) == nil {
		return s
	}
	return string(raw)
}

// escapeFormula prefixes a cell a spreadsheet would run as a formula.
func escapeFormula(cell string) string {
	if cell != "" && strings.ContainsRune("=+-@\t\r", rune(cell[0])) {
		return "'" + cell
	}
	return cell
}
