package server

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"net"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

type mockAccessLogReader struct {
	operations []types.AccessLogOperation
	count      int64
	err        error
	gotTenant  string
	gotQuery   types.AccessLogQuery
}

func (m *mockAccessLogReader) SearchAccessLogs(_ context.Context, tenantCode string, query types.AccessLogQuery) ([]types.AccessLogOperation, int64, error) {
	m.gotTenant, m.gotQuery = tenantCode, query
	return m.operations, m.count, m.err
}

func serveListAccessLogs(repo accessLogReader, queryString string) *httptest.ResponseRecorder {
	router := tenantRouter()
	router.GET("/:tenant/access_logs", ListAccessLogsHandler(repo))
	req, _ := http.NewRequest("GET", "/radiant/access_logs"+queryString, nil)
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	return w
}

func Test_ListAccessLogsHandler(t *testing.T) {
	repo := &mockAccessLogReader{count: 3, operations: []types.AccessLogOperation{{
		TransactionID: 77727783,
		ChangedAt:     time.Date(2026, 12, 10, 17, 31, 57, 0, time.UTC),
		Actor: types.AccessLogActor{Value: "user:admin-sub", Kind: "user",
			Person: &types.AccessLogPerson{UserID: "admin-sub", Email: "ada@lab.invalid", FirstName: "Ada", LastName: "Lovelace"}},
		RequestID: "req-1",
		Changes: []types.AccessLogChange{
			{ChangeType: types.AccessLogChangeRoleGrants, TableName: "user_role", Operation: "insert", RoleCode: "geneticist", OrgCode: "*",
				Member: &types.AccessLogPerson{UserID: "member-sub"},
				Fields: []types.AccessLogField{{Name: "role_code", NewValue: json.RawMessage(`"geneticist"`)}}},
			{ChangeType: types.AccessLogChangeRoleDefinitions, TableName: "role", Operation: "update", RoleCode: "geneticist",
				Fields: []types.AccessLogField{{Name: "name_en", OldValue: json.RawMessage(`"Geneticist"`), NewValue: json.RawMessage(`"Geneticists"`)}}},
		},
	}}}
	w := serveListAccessLogs(repo, "")

	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, `{
		"list": [{
			"transaction_id": 77727783,
			"changed_at": "2026-12-10T17:31:57Z",
			"actor": {"value": "user:admin-sub", "kind": "user",
				"person": {"user_id": "admin-sub", "email": "ada@lab.invalid", "first_name": "Ada", "last_name": "Lovelace"}},
			"request_id": "req-1",
			"changes": [
				{"change_type": "role_grants", "table_name": "user_role", "operation": "insert", "role_code": "geneticist", "org_code": "*",
					"member": {"user_id": "member-sub"},
					"fields": [{"name": "role_code", "new_value": "geneticist"}]},
				{"change_type": "role_definitions", "table_name": "role", "operation": "update", "role_code": "geneticist",
					"fields": [{"name": "name_en", "old_value": "Geneticist", "new_value": "Geneticists"}]}
			]
		}],
		"count": 3
	}`, w.Body.String())
}

func Test_ListAccessLogsHandler_PassesTenantAndResolvedQueryToRepo(t *testing.T) {
	repo := &mockAccessLogReader{operations: []types.AccessLogOperation{}}
	w := serveListAccessLogs(repo, "?role=geneticist")

	require.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, `{"list":[],"count":0}`, w.Body.String())
	assert.Equal(t, "radiant", repo.gotTenant)
	assert.Equal(t, "geneticist", repo.gotQuery.Role)
}

func Test_ListAccessLogsHandler_InvalidCriterion(t *testing.T) {
	w := serveListAccessLogs(&mockAccessLogReader{}, "?change_types=users")

	assert.Equal(t, http.StatusBadRequest, w.Code)
	assert.JSONEq(t, `{"status":400,"message":"unknown change type \"users\""}`, w.Body.String())
}

func Test_ListAccessLogsHandler_RepoError(t *testing.T) {
	w := serveListAccessLogs(&mockAccessLogReader{err: errors.New("boom")}, "")

	assert.Equal(t, http.StatusInternalServerError, w.Code)
	assert.JSONEq(t, `{"status":500,"message":"Internal Server Error"}`, w.Body.String())
}

type mockAccessLogExporter struct {
	rows      []types.AccessLogExportRow
	err       error
	gotTenant string
	gotQuery  types.AccessLogQuery
}

func (m *mockAccessLogExporter) ExportAccessLogs(_ context.Context, tenantCode string, query types.AccessLogQuery, each func(types.AccessLogExportRow) error) error {
	m.gotTenant, m.gotQuery = tenantCode, query
	for _, row := range m.rows {
		if err := each(row); err != nil {
			return err
		}
	}
	return m.err
}

// hijackableRecorder records whether the handler closed the connection under the response.
type hijackableRecorder struct {
	*httptest.ResponseRecorder
	closed bool
}

type closeSpy struct {
	net.Conn
	recorder *hijackableRecorder
}

func (c closeSpy) Close() error {
	c.recorder.closed = true
	return c.Conn.Close()
}

func (h *hijackableRecorder) Hijack() (net.Conn, *bufio.ReadWriter, error) {
	server, client := net.Pipe()
	_ = client.Close()
	return closeSpy{Conn: server, recorder: h}, nil, nil
}

func serveExportAccessLogs(ctx context.Context, repo accessLogExporter, queryString string) *hijackableRecorder {
	router := tenantRouter()
	router.GET("/:tenant/access_logs/export", ExportAccessLogsHandler(repo))
	req, _ := http.NewRequestWithContext(ctx, "GET", "/radiant/access_logs/export"+queryString, nil)
	w := &hijackableRecorder{ResponseRecorder: httptest.NewRecorder()}
	router.ServeHTTP(w, req)
	return w
}

func Test_ExportAccessLogsHandler(t *testing.T) {
	row := exportRow(samRoy, types.AccessLogChange{ChangeType: types.AccessLogChangeRoleGrants, TableName: "user_role", Operation: "insert",
		RoleCode: "counselor", OrgCode: "SJ", Member: &types.AccessLogPerson{UserID: "kim-sub", FirstName: `Kim "K"`, LastName: "Nguyễn"}})
	row.RoleName, row.OrgName = "Counselor, senior", "CHU\nSJ"
	repo := &mockAccessLogExporter{rows: []types.AccessLogExportRow{row}}

	w := serveExportAccessLogs(t.Context(), repo, "?role=counselor")

	assert.Equal(t, http.StatusOK, w.Code)
	assert.Equal(t, "text/csv; charset=utf-8", w.Header().Get("Content-Type"))
	assert.Equal(t, `attachment; filename="access-log-radiant-`+time.Now().UTC().Format(time.DateOnly)+`.csv"`, w.Header().Get("Content-Disposition"))
	assert.Equal(t, "\ufeff"+
		"Date and time,Actor name,Actor email,Actor kind,Type of change,Subject,Field,Old value,New value,Request id\r\n"+
		`2026-11-18T14:02:11Z,Sam Roy,sam.roy@example.org,user,Role granted,"Kim ""K"" Nguyễn",,,"Counselor, senior at CHU`+"\r\n"+`SJ",req-1`+"\r\n",
		w.Body.String(), "a byte order mark, then RFC 4180 quoting with CRLF line endings")
	assert.Equal(t, "radiant", repo.gotTenant)
	assert.Equal(t, "counselor", repo.gotQuery.Role)
}

func Test_ExportAccessLogsHandler_InvalidCriterion(t *testing.T) {
	w := serveExportAccessLogs(t.Context(), &mockAccessLogExporter{}, "?change_types=users")

	assert.Equal(t, http.StatusBadRequest, w.Code)
	assert.JSONEq(t, `{"status":400,"message":"unknown change type \"users\""}`, w.Body.String())
}

func Test_ExportAccessLogsHandler_ErrorBeforeTheFileStartsIsA500(t *testing.T) {
	w := serveExportAccessLogs(t.Context(), &mockAccessLogExporter{err: errors.New("boom")}, "")

	assert.Equal(t, http.StatusInternalServerError, w.Code)
	assert.JSONEq(t, `{"status":500,"message":"Internal Server Error"}`, w.Body.String())
	assert.Equal(t, "application/json; charset=utf-8", w.Header().Get("Content-Type"))
	assert.Empty(t, w.Header().Get("Content-Disposition"))
	assert.False(t, w.closed)
}

func Test_ExportAccessLogsHandler_ClientThatLeftIsNotAnError(t *testing.T) {
	row := exportRow(samRoy, types.AccessLogChange{ChangeType: types.AccessLogChangeRoleDefinitions, TableName: "role", Operation: "insert", RoleCode: "lab"})
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	for _, rowCount := range []int{0, 200} { // the client leaves before the file started, then after
		rows := make([]types.AccessLogExportRow, rowCount)
		for i := range rows {
			rows[i] = row
		}
		w := serveExportAccessLogs(ctx, &mockAccessLogExporter{rows: rows, err: context.Canceled}, "")

		assert.False(t, w.closed, "nothing to abort: the client is gone (%d rows)", rowCount)
		assert.NotContains(t, w.Body.String(), "Internal Server Error", "no 500 for a client that left (%d rows)", rowCount)
	}
}

func Test_ExportAccessLogsHandler_ErrorAfterTheFileStartedClosesTheConnection(t *testing.T) {
	row := exportRow(samRoy, types.AccessLogChange{ChangeType: types.AccessLogChangeRoleDefinitions, TableName: "role", Operation: "insert", RoleCode: "lab"})
	rows := make([]types.AccessLogExportRow, 200) // more than the 4 KB buffer, so the file has started
	for i := range rows {
		rows[i] = row
	}
	w := serveExportAccessLogs(t.Context(), &mockAccessLogExporter{rows: rows, err: errors.New("boom")}, "")

	assert.True(t, w.closed, "the client must see a failed download, not a file that ends early")
}
