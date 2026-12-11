package server

import (
	"bufio"
	"context"
	"encoding/csv"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/radiant-network/radiant-api/internal/types"
)

type accessLogReader interface {
	SearchAccessLogs(ctx context.Context, tenantCode string, query types.AccessLogQuery) ([]types.AccessLogOperation, int64, error)
}

type accessLogExporter interface {
	ExportAccessLogs(ctx context.Context, tenantCode string, query types.AccessLogQuery, each func(types.AccessLogExportRow) error) error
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
		tenant, query, ok := accessLogQuery(c)
		if !ok {
			return
		}
		operations, count, err := repo.SearchAccessLogs(c.Request.Context(), tenant, query)
		if err != nil {
			HandleError(c, err)
			return
		}
		c.JSON(http.StatusOK, types.AccessLogSearchResponse{List: operations, Count: count})
	}
}

// ExportAccessLogsHandler
// @Summary Export the tenant's access log as CSV
// @Id exportAccessLogs
// @Description Returns, as a CSV file, every access change of the tenant in the path that the search
// @Description returns for the same criteria, over all its pages, from the most recent to the
// @Description oldest: one row per change, one per changed field of an update. UTF-8 with a byte
// @Description order mark; a cell that a spreadsheet would run as a formula starts with `'`. Requires
// @Description the `can_see_auth_audit_log` action.
// @Tags access_logs
// @Security bearerauth
// @Param tenant path string true "Tenant code"
// @Param user_id query string false "Member's user id; keeps the grants of that member"
// @Param role query string false "Role code; keeps the role, its actions and its grants"
// @Param actor query string false "Actor, as returned in `actor.value` (e.g. `user:<user id>`, `cmd:create-user`)"
// @Param change_types query string false "Comma-separated types of change among members, role_grants, role_definitions and organizations; keeps any of them"
// @Param from query string false "RFC 3339 time; keeps the changes made at or after it"
// @Param to query string false "RFC 3339 time; keeps the changes made before it"
// @Param Accept-Language header string false "Language of the role names: fr, otherwise en"
// @Produce text/csv
// @Success 200 {string} binary "CSV file"
// @Header 200 {string} Content-Disposition "attachment; filename=access-log-<tenant>-<UTC date>.csv"
// @Failure 400 {object} types.ApiError
// @Failure 401 {object} types.ApiError
// @Failure 403 {object} types.ApiError
// @Failure 500 {object} types.ApiError
// @Header 500 {string} X-Correlation-ID "Unique id correlating this error with the server-side log entry"
// @Router /{tenant}/access_logs/export [get]
func ExportAccessLogsHandler(repo accessLogExporter) gin.HandlerFunc {
	return func(c *gin.Context) {
		tenant, query, ok := accessLogQuery(c)
		if !ok {
			return
		}
		fileName := fmt.Sprintf("access-log-%s-%s.csv", tenant, time.Now().UTC().Format(time.DateOnly))
		c.Header("Content-Type", "text/csv; charset=utf-8")
		c.Header("Content-Disposition", fmt.Sprintf("attachment; filename=%q", fileName))

		// Buffered, so an error before the first flush still becomes a 500 instead of a short file. The
		// count tells whether bytes went out: c.Writer.Written() misses the ones the gzip middleware holds.
		sent := &countingWriter{w: c.Writer}
		buffer := bufio.NewWriter(sent)
		file := csv.NewWriter(buffer)
		file.UseCRLF = true
		_, _ = buffer.WriteString("\ufeff")
		err := file.Write(accessLogCSVHeader)
		if err == nil {
			err = repo.ExportAccessLogs(c.Request.Context(), tenant, query, func(row types.AccessLogExportRow) error {
				return file.WriteAll(accessLogCSVRecords(row))
			})
		}
		if err == nil {
			file.Flush()
			if err = file.Error(); err == nil {
				err = buffer.Flush()
			}
		}
		switch {
		case err == nil:
		case c.Request.Context().Err() != nil:
			slog.InfoContext(c.Request.Context(), "access log export cancelled by the client", slog.Any("error", err))
		case sent.n == 0:
			c.Writer.Header().Del("Content-Type")
			c.Writer.Header().Del("Content-Disposition")
			HandleError(c, err)
		default:
			abortStream(c, err)
		}
	}
}

type countingWriter struct {
	w io.Writer
	n int64
}

func (cw *countingWriter) Write(p []byte) (int, error) {
	n, err := cw.w.Write(p)
	cw.n += int64(n)
	return n, err
}

// abortStream closes the connection of a response already started, so that the client sees a
// failed download rather than a file that ends early.
func abortStream(c *gin.Context, err error) {
	slog.ErrorContext(c.Request.Context(), "access log export failed after the file started", slog.Any("error", err))
	if hijacker, ok := c.Writer.(http.Hijacker); ok {
		if conn, _, hijackErr := hijacker.Hijack(); hijackErr == nil {
			_ = conn.Close()
		}
	}
}

// accessLogQuery reads the tenant and the criteria shared by the search and the export, answering
// the request itself when they are invalid.
func accessLogQuery(c *gin.Context) (string, types.AccessLogQuery, bool) {
	var params types.ListAccessLogsParams
	if err := c.ShouldBindQuery(&params); err != nil {
		HandleValidationError(c, err)
		return "", types.AccessLogQuery{}, false
	}
	query, err := params.ToQuery()
	if err != nil {
		HandleValidationError(c, err)
		return "", types.AccessLogQuery{}, false
	}
	tenant, err := GetTenant(c)
	if err != nil {
		HandleError(c, err)
		return "", types.AccessLogQuery{}, false
	}
	return *tenant, query, true
}
