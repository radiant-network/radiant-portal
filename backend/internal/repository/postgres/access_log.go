package postgres

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"slices"
	"strings"
	"time"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/internal/utils"
	"gorm.io/gorm"
)

type AccessLogRepository struct {
	db *gorm.DB
}

func NewAccessLogRepository(db database.PostgresDB) *AccessLogRepository {
	return &AccessLogRepository{db: db.DB}
}

// changeTypeSQL maps an entry of the alias l to its type of change.
const changeTypeSQL = `CASE l.table_name
	WHEN 'user_role' THEN CASE WHEN l.row_key ->> 'role_code' = '` + types.RoleMember + `' THEN 'members' ELSE 'role_grants' END
	WHEN 'organization' THEN 'organizations'
	ELSE 'role_definitions' END`

type accessLogRow struct {
	ID              int64
	TransactionID   int64
	ChangedAt       time.Time
	TableName       string
	Operation       string
	ChangeType      string
	RowKey          string
	Actor           string
	RequestID       string
	OldRow          *string
	NewRow          *string
	MemberEmail     string
	MemberFirstName string
	MemberLastName  string
	ActorEmail      string
	ActorFirstName  string
	ActorLastName   string
	RoleName        string
	OrgName         string
}

// An operation is one transaction, keyed by its id and its time: txid_current() restarts on a new
// database cluster (a dump restored elsewhere), while changed_at, now(), is the same for every entry
// of a transaction.
const operationKey = "l.transaction_id, l.changed_at"

// SearchAccessLogs returns one page of the tenant's access operations, most recent first, and the
// number of operations matching the query. An operation holds only the entries matching the query.
func (r *AccessLogRepository) SearchAccessLogs(ctx context.Context, tenantCode string, query types.AccessLogQuery) ([]types.AccessLogOperation, int64, error) {
	var count int64
	if err := r.matching(ctx, tenantCode, query).Select("count(DISTINCT (" + operationKey + "))").Scan(&count).Error; err != nil {
		return nil, 0, fmt.Errorf("error counting access operations of tenant %q: %w", tenantCode, err)
	}
	operations := []types.AccessLogOperation{}
	if count == 0 {
		return operations, 0, nil
	}

	// The page is picked on the keys alone, so only its entries' rows are read in full.
	page := r.matching(ctx, tenantCode, query).Select(operationKey).Group(operationKey).
		Order("l.changed_at DESC, l.transaction_id DESC")
	utils.AddPagination(page, query.Pagination)

	var rows []accessLogRow
	err := r.entries(ctx, tenantCode, query).
		Joins("JOIN (?) p ON p.transaction_id = l.transaction_id AND p.changed_at = l.changed_at", page).
		Scan(&rows).Error
	if err != nil {
		return nil, 0, fmt.Errorf("error listing access operations of tenant %q: %w", tenantCode, err)
	}

	for _, row := range rows {
		if last := len(operations) - 1; last < 0 || operations[last].TransactionID != row.TransactionID || !operations[last].ChangedAt.Equal(row.ChangedAt) {
			operations = append(operations, newAccessLogOperation(row))
		}
		change, err := newAccessLogChange(row)
		if err != nil {
			return nil, 0, err
		}
		last := &operations[len(operations)-1]
		last.Changes = append(last.Changes, change)
	}
	return operations, count, nil
}

// ExportAccessLogs hands every change matching the query to each, in the search's order, reading
// them from one query: the export is one consistent view of the log, and it holds exactly the
// changes the search returns over all its pages.
func (r *AccessLogRepository) ExportAccessLogs(ctx context.Context, tenantCode string, query types.AccessLogQuery, each func(types.AccessLogExportRow) error) error {
	rows, err := r.entries(ctx, tenantCode, query).Rows()
	if err != nil {
		return fmt.Errorf("error exporting access log of tenant %q: %w", tenantCode, err)
	}
	defer func() { _ = rows.Close() }()
	for rows.Next() {
		var row accessLogRow
		if err := r.db.ScanRows(rows, &row); err != nil {
			return fmt.Errorf("error reading access log of tenant %q: %w", tenantCode, err)
		}
		change, err := newAccessLogChange(row)
		if err != nil {
			return err
		}
		if err := each(types.AccessLogExportRow{Operation: newAccessLogOperation(row), Change: change, RoleName: row.RoleName, OrgName: row.OrgName}); err != nil {
			return err
		}
	}
	if err := rows.Err(); err != nil {
		return fmt.Errorf("error reading access log of tenant %q: %w", tenantCode, err)
	}
	return nil
}

// entries selects the matching entries with the people, role and organization they name (current
// names, the role's in the request's language), most recent first.
func (r *AccessLogRepository) entries(ctx context.Context, tenantCode string, query types.AccessLogQuery) *gorm.DB {
	return r.matching(ctx, tenantCode, query).
		Select(`l.id, l.transaction_id, l.changed_at, l.table_name, l.operation, ` + changeTypeSQL + ` AS change_type,
			l.row_key::text AS row_key, l.actor, COALESCE(l.request_id, '') AS request_id,
			l.old_row::text AS old_row, l.new_row::text AS new_row,
			COALESCE(mu.email, '') AS member_email, COALESCE(mu.first_name, '') AS member_first_name,
			COALESCE(mu.last_name, '') AS member_last_name,
			COALESCE(au.email, '') AS actor_email, COALESCE(au.first_name, '') AS actor_first_name,
			COALESCE(au.last_name, '') AS actor_last_name,
			COALESCE(` + types.LocalizedName(ctx, "ro") + `, '') AS role_name, COALESCE(og.name, '') AS org_name`).
		Joins("LEFT JOIN users mu ON l.table_name = 'user_role' AND mu.user_id = l.row_key ->> 'user_id'").
		Joins("LEFT JOIN users au ON l.actor LIKE 'user:%' AND au.user_id = substr(l.actor, 6)").
		Joins(`LEFT JOIN role ro ON ro.tenant_code = l.tenant_code
			AND ro.code = CASE l.table_name WHEN 'role' THEN l.row_key ->> 'code' ELSE l.row_key ->> 'role_code' END`).
		Joins(`LEFT JOIN organization og ON og.tenant_code = l.tenant_code
			AND og.code = CASE l.table_name WHEN 'organization' THEN l.row_key ->> 'code' ELSE l.row_key ->> 'org_code' END`).
		Order("l.changed_at DESC, l.transaction_id DESC, l.id")
}

// matching selects the tenant's entries that the query keeps. Entries on users and tenant are never
// returned: they belong to no tenant, or tell when the tenant was created.
func (r *AccessLogRepository) matching(ctx context.Context, tenantCode string, query types.AccessLogQuery) *gorm.DB {
	tx := r.db.WithContext(ctx).Table("auth_audit_log l").
		Where("l.tenant_code = ? AND l.table_name IN ('organization', 'role', 'role_action', 'user_role')", tenantCode)
	if query.UserID != "" {
		tx = tx.Where("l.table_name = 'user_role' AND l.row_key ->> 'user_id' = ?", query.UserID)
	}
	if query.Role != "" {
		tx = tx.Where("((l.table_name = 'role' AND l.row_key ->> 'code' = ?) OR (l.table_name IN ('role_action', 'user_role') AND l.row_key ->> 'role_code' = ?))", query.Role, query.Role)
	}
	if query.Actor != "" {
		tx = tx.Where("l.actor = ?", query.Actor)
	}
	if len(query.ChangeTypes) > 0 {
		tx = tx.Where(changeTypeSQL+" IN ?", query.ChangeTypes)
	}
	if query.From != nil {
		tx = tx.Where("l.changed_at >= ?", *query.From)
	}
	if query.To != nil {
		tx = tx.Where("l.changed_at < ?", *query.To)
	}
	return tx
}

func newAccessLogOperation(row accessLogRow) types.AccessLogOperation {
	kind, id, _ := strings.Cut(row.Actor, ":")
	actor := types.AccessLogActor{Value: row.Actor, Kind: kind}
	if kind == "user" {
		actor.Person = &types.AccessLogPerson{UserID: id, Email: row.ActorEmail, FirstName: row.ActorFirstName, LastName: row.ActorLastName}
	}
	return types.AccessLogOperation{
		TransactionID: row.TransactionID,
		ChangedAt:     row.ChangedAt,
		Actor:         actor,
		RequestID:     row.RequestID,
		Changes:       []types.AccessLogChange{},
	}
}

func newAccessLogChange(row accessLogRow) (types.AccessLogChange, error) {
	// A JSON null, such as the org_code of a tenant-wide grant, reads as an empty string.
	var key map[string]string
	if err := json.Unmarshal([]byte(row.RowKey), &key); err != nil {
		return types.AccessLogChange{}, fmt.Errorf("error reading the key of access log entry %d: %w", row.ID, err)
	}
	change := types.AccessLogChange{
		ChangeType: types.AccessLogChangeType(row.ChangeType),
		TableName:  row.TableName,
		Operation:  row.Operation,
	}
	switch row.TableName {
	case "organization":
		change.OrgCode = key["code"]
	case "role":
		change.RoleCode = key["code"]
	case "role_action":
		change.RoleCode, change.ActionCode = key["role_code"], key["action_code"]
	case "user_role":
		change.RoleCode, change.OrgCode = key["role_code"], key["org_code"]
		change.Member = &types.AccessLogPerson{UserID: key["user_id"], Email: row.MemberEmail, FirstName: row.MemberFirstName, LastName: row.MemberLastName}
	}

	oldRow, err := decodeRow(row.ID, row.OldRow)
	if err != nil {
		return types.AccessLogChange{}, err
	}
	newRow, err := decodeRow(row.ID, row.NewRow)
	if err != nil {
		return types.AccessLogChange{}, err
	}
	change.Fields = changedFields(oldRow, newRow)
	return change, nil
}

func decodeRow(id int64, row *string) (map[string]json.RawMessage, error) {
	fields := map[string]json.RawMessage{}
	if row == nil {
		return fields, nil
	}
	if err := json.Unmarshal([]byte(*row), &fields); err != nil {
		return nil, fmt.Errorf("error reading the row of access log entry %d: %w", id, err)
	}
	return fields, nil
}

// changedFields lists, by name, the fields whose value differs between the two rows: every field of
// an insert or a snapshot (no old row) and of a delete (no new row), only the changed ones of an
// update. jsonb stores its values in a canonical form, so equal values have equal bytes.
func changedFields(oldRow, newRow map[string]json.RawMessage) []types.AccessLogField {
	fields := []types.AccessLogField{}
	for name, oldValue := range oldRow {
		newValue, ok := newRow[name]
		if ok && bytes.Equal(oldValue, newValue) {
			continue
		}
		// A value is set only when present: a nil json.RawMessage inside an any is written as null.
		field := types.AccessLogField{Name: name, OldValue: oldValue}
		if ok {
			field.NewValue = newValue
		}
		fields = append(fields, field)
	}
	for name, newValue := range newRow {
		if _, ok := oldRow[name]; !ok {
			fields = append(fields, types.AccessLogField{Name: name, NewValue: newValue})
		}
	}
	slices.SortFunc(fields, func(a, b types.AccessLogField) int { return strings.Compare(a.Name, b.Name) })
	return fields
}
