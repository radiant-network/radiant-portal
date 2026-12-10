package server

import (
	"context"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/radiant-network/radiant-api/internal/types"
)

type accessLogReader interface {
	SearchAccessLogs(ctx context.Context, tenantCode string, query types.AccessLogQuery) ([]types.AccessLogOperation, int64, error)
}

// ListAccessLogsHandler
// @Summary Search the tenant's access log
// @Id listAccessLogs
// @Description Returns the access changes of the tenant in the path (members, role grants, role
// @Description definitions, organizations), grouped into operations: the changes written in one
// @Description transaction, such as one request or one command run. Operations come from the most
// @Description recent to the oldest. With a criterion, an operation holds only its matching changes.
// @Description Requires the `can_see_auth_audit_log` action. `count` is the number of matching
// @Description operations, before pagination.
// @Tags access_logs
// @Security bearerauth
// @Param tenant path string true "Tenant code"
// @Param user_id query string false "Member's user id; keeps the grants of that member"
// @Param role query string false "Role code; keeps the role, its actions and its grants"
// @Param actor query string false "Actor, as returned in `actor.value` (e.g. `user:<user id>`, `cmd:create-user`)"
// @Param change_types query string false "Comma-separated types of change among members, role_grants, role_definitions and organizations; keeps any of them"
// @Param from query string false "RFC 3339 time; keeps the changes made at or after it"
// @Param to query string false "RFC 3339 time; keeps the changes made before it"
// @Param limit query int false "Page size (default 25, capped at 200)"
// @Param offset query int false "Number of operations to skip"
// @Param page_index query int false "Page to return, as an alternative to offset"
// @Produce json
// @Success 200 {object} types.AccessLogSearchResponse
// @Failure 400 {object} types.ApiError
// @Failure 401 {object} types.ApiError
// @Failure 403 {object} types.ApiError
// @Failure 500 {object} types.ApiError
// @Header 500 {string} X-Correlation-ID "Unique id correlating this error with the server-side log entry"
// @Router /{tenant}/access_logs [get]
func ListAccessLogsHandler(repo accessLogReader) gin.HandlerFunc {
	return func(c *gin.Context) {
		var params types.ListAccessLogsParams
		if err := c.ShouldBindQuery(&params); err != nil {
			HandleValidationError(c, err)
			return
		}
		query, err := params.ToQuery()
		if err != nil {
			HandleValidationError(c, err)
			return
		}
		tenant, err := GetTenant(c)
		if err != nil {
			HandleError(c, err)
			return
		}

		operations, count, err := repo.SearchAccessLogs(c.Request.Context(), *tenant, query)
		if err != nil {
			HandleError(c, err)
			return
		}
		c.JSON(http.StatusOK, types.AccessLogSearchResponse{List: operations, Count: count})
	}
}
