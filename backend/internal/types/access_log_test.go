package types

import (
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func Test_ListAccessLogsParams_ToQuery_ParsesEveryCriterion(t *testing.T) {
	params := ListAccessLogsParams{UserID: "sub-1", Role: "geneticist", Actor: "cmd:create-user",
		ChangeTypes: "members, role_grants", From: "2026-12-01T00:00:00Z", To: "2026-12-02T00:00:00-05:00", Limit: 10, PageIndex: 2}

	query, err := params.ToQuery()

	require.NoError(t, err)
	assert.Equal(t, "sub-1", query.UserID)
	assert.Equal(t, "geneticist", query.Role)
	assert.Equal(t, "cmd:create-user", query.Actor)
	assert.Equal(t, []AccessLogChangeType{AccessLogChangeMembers, AccessLogChangeRoleGrants}, query.ChangeTypes)
	assert.True(t, query.From.Equal(time.Date(2026, 12, 1, 0, 0, 0, 0, time.UTC)))
	assert.True(t, query.To.Equal(time.Date(2026, 12, 2, 5, 0, 0, 0, time.UTC)))
	assert.Equal(t, &Pagination{Limit: 10, PageIndex: 2}, query.Pagination)
}

func Test_ListAccessLogsParams_ToQuery_OmittedCriteriaAreNoFilter(t *testing.T) {
	query, err := ListAccessLogsParams{ChangeTypes: ","}.ToQuery()

	require.NoError(t, err)
	assert.Empty(t, query.ChangeTypes)
	assert.Nil(t, query.From)
	assert.Nil(t, query.To)
	assert.Equal(t, &Pagination{Limit: 25}, query.Pagination)
}

func Test_ListAccessLogsParams_ToQuery_RejectsUnknownChangeType(t *testing.T) {
	_, err := ListAccessLogsParams{ChangeTypes: "members,users"}.ToQuery()

	assert.EqualError(t, err, `unknown change type "users"`)
}

func Test_ListAccessLogsParams_ToQuery_RejectsTimeWithoutZone(t *testing.T) {
	_, err := ListAccessLogsParams{To: "2026-12-01"}.ToQuery()

	assert.EqualError(t, err, "to must be an RFC 3339 time, such as 2026-12-01T00:00:00Z")
}

func Test_ListAccessLogsParams_ToQuery_RejectsFromNotBeforeTo(t *testing.T) {
	_, err := ListAccessLogsParams{From: "2026-12-10T00:00:00Z", To: "2026-12-10T00:00:00Z"}.ToQuery()

	assert.EqualError(t, err, "from must be before to")
}

func Test_ListAccessLogsParams_ToQuery_RejectsNegativePagination(t *testing.T) {
	_, err := ListAccessLogsParams{Offset: -1}.ToQuery()

	assert.Error(t, err)
}
