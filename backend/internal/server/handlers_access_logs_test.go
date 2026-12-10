package server

import (
	"context"
	"encoding/json"
	"errors"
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
