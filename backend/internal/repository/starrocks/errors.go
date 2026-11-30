package starrocks

import (
	"errors"
	"strings"

	"github.com/go-sql-driver/mysql"
)

// StarRocks' error code for an unknown table (other analysis errors are 1064). It reaches the API unchanged through
// mysql-proxy, which only pipes the packets after login.
const starrocksUnknownTable = 5502

// isUnknownTable reports that table itself is unknown, not a table that a view over it reads. StarRocks names it
// qualified or not: Unknown table '<db>.<table>'.
func isUnknownTable(err error, table string) bool {
	var mysqlErr *mysql.MySQLError
	if !errors.As(err, &mysqlErr) || mysqlErr.Number != starrocksUnknownTable {
		return false
	}
	return strings.Contains(mysqlErr.Message, "'"+table+"'") || strings.Contains(mysqlErr.Message, "."+table+"'")
}
