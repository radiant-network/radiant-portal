package types

import (
	"fmt"
	"time"
)

type AccessLogChangeType string

const (
	AccessLogChangeMembers         AccessLogChangeType = "members"
	AccessLogChangeRoleGrants      AccessLogChangeType = "role_grants"
	AccessLogChangeRoleDefinitions AccessLogChangeType = "role_definitions"
	AccessLogChangeOrganizations   AccessLogChangeType = "organizations"
)

func ParseAccessLogChangeType(value string) (AccessLogChangeType, error) {
	switch t := AccessLogChangeType(value); t {
	case AccessLogChangeMembers, AccessLogChangeRoleGrants, AccessLogChangeRoleDefinitions, AccessLogChangeOrganizations:
		return t, nil
	}
	return "", fmt.Errorf("unknown change type %q", value)
}

// ListAccessLogsParams is the query string of the tenant access log. ChangeTypes is comma-separated
// and keeps a change of any of them; the criteria combine with AND.
type ListAccessLogsParams struct {
	UserID      string `form:"user_id"`
	Role        string `form:"role"`
	Actor       string `form:"actor"`
	ChangeTypes string `form:"change_types"`
	From        string `form:"from"`
	To          string `form:"to"`
	Limit       int    `form:"limit"`
	Offset      int    `form:"offset"`
	PageIndex   int    `form:"page_index"`
}

// AccessLogQuery is the resolved access log request handed to the repository. From is included, To
// is excluded.
type AccessLogQuery struct {
	UserID      string
	Role        string
	Actor       string
	ChangeTypes []AccessLogChangeType
	From        *time.Time
	To          *time.Time
	Pagination  *Pagination
}

func (p ListAccessLogsParams) ToQuery() (AccessLogQuery, error) {
	// Postgres rejects a negative offset, which would surface as a 500 rather than a 400.
	if p.Limit < 0 || p.Offset < 0 || p.PageIndex < 0 {
		return AccessLogQuery{}, fmt.Errorf("limit, offset and page_index must not be negative")
	}
	query := AccessLogQuery{
		UserID:      p.UserID,
		Role:        p.Role,
		Actor:       p.Actor,
		ChangeTypes: []AccessLogChangeType{},
		Pagination:  ResolvePagination(p.Limit, p.Offset, p.PageIndex),
	}
	for _, code := range splitCodes(p.ChangeTypes) {
		changeType, err := ParseAccessLogChangeType(code)
		if err != nil {
			return AccessLogQuery{}, err
		}
		query.ChangeTypes = append(query.ChangeTypes, changeType)
	}
	var err error
	if query.From, err = parseOptionalTime("from", p.From); err != nil {
		return AccessLogQuery{}, err
	}
	if query.To, err = parseOptionalTime("to", p.To); err != nil {
		return AccessLogQuery{}, err
	}
	// An empty range would read as "no change" in an audit.
	if query.From != nil && query.To != nil && !query.From.Before(*query.To) {
		return AccessLogQuery{}, fmt.Errorf("from must be before to")
	}
	return query, nil
}

func parseOptionalTime(name, value string) (*time.Time, error) {
	if value == "" {
		return nil, nil
	}
	t, err := time.Parse(time.RFC3339, value)
	if err != nil {
		return nil, fmt.Errorf("%s must be an RFC 3339 time, such as 2026-12-01T00:00:00Z", name)
	}
	return &t, nil
}

// AccessLogPerson is a member or a person actor, with the name and email read from the users
// registry at read time; only the id remains when the registry no longer holds the person.
// @Description A person named in the access log.
type AccessLogPerson struct {
	UserID    string `json:"user_id" validate:"required"`
	Email     string `json:"email,omitempty"`
	FirstName string `json:"first_name,omitempty"`
	LastName  string `json:"last_name,omitempty"`
} // @Name AccessLogPerson

// AccessLogActor
// @Description Who made an operation. `value` is the raw actor, as the `actor` criterion takes it.
// @Description `kind` is `user` (an API caller, with `person`), `cmd` (a toolbox command), `db` (a
// @Description direct database change) or `migration`.
type AccessLogActor struct {
	Value  string           `json:"value" validate:"required"`
	Kind   string           `json:"kind" validate:"required"`
	Person *AccessLogPerson `json:"person,omitempty"`
} // @Name AccessLogActor

// AccessLogField
// @Description A field of a change: both values for an update, the new value for an insert or a
// @Description snapshot, the old value for a delete.
type AccessLogField struct {
	Name     string `json:"name" validate:"required"`
	OldValue any    `json:"old_value,omitempty"`
	NewValue any    `json:"new_value,omitempty"`
} // @Name AccessLogField

// AccessLogChange
// @Description One changed row of an operation. An update lists only the fields whose value
// @Description changed.
type AccessLogChange struct {
	ChangeType AccessLogChangeType `json:"change_type" validate:"required" enums:"members,role_grants,role_definitions,organizations"`
	TableName  string              `json:"table_name" validate:"required" enums:"organization,role,role_action,user_role"`
	Operation  string              `json:"operation" validate:"required" enums:"insert,update,delete,snapshot"`
	RoleCode   string              `json:"role_code,omitempty"`
	ActionCode string              `json:"action_code,omitempty"`
	OrgCode    string              `json:"org_code,omitempty"`
	Member     *AccessLogPerson    `json:"member,omitempty"`
	Fields     []AccessLogField    `json:"fields" validate:"required"`
} // @Name AccessLogChange

// AccessLogOperation
// @Description The changes written in one transaction, such as one API request or one command run.
// @Description With a criterion, it holds only the matching changes.
type AccessLogOperation struct {
	TransactionID int64             `json:"transaction_id" validate:"required"`
	ChangedAt     time.Time         `json:"changed_at" validate:"required"`
	Actor         AccessLogActor    `json:"actor" validate:"required"`
	RequestID     string            `json:"request_id,omitempty"`
	Changes       []AccessLogChange `json:"changes" validate:"required"`
} // @Name AccessLogOperation

type AccessLogSearchResponse = SearchResponse[AccessLogOperation]

// AccessLogExportRow is one change of the export, with its operation (whose Changes is empty) and
// the current names of the role and organization it names, empty when they no longer exist.
type AccessLogExportRow struct {
	Operation AccessLogOperation
	Change    AccessLogChange
	RoleName  string
	OrgName   string
}
