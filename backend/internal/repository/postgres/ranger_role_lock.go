package postgres

import (
	"context"
	"database/sql"
	"database/sql/driver"
	"fmt"
	"time"

	"github.com/radiant-network/radiant-api/internal/database"
	"gorm.io/gorm"
)

const rangerRoleLockWait = 30 * time.Second

// RangerRoleLocker serializes the edits of a Ranger role across every process that shares this
// Postgres (API replicas, CLIs) with an advisory lock named after the role.
type RangerRoleLocker struct {
	db   *gorm.DB
	wait time.Duration
}

func NewRangerRoleLocker(db database.PostgresDB) *RangerRoleLocker {
	return &RangerRoleLocker{db: db.DB, wait: rangerRoleLockWait}
}

// LockRole waits up to l.wait for the role's lock and returns the function that releases it. The
// lock lives on a dedicated connection (session lock), not in a transaction: it is held across HTTP
// calls to Ranger, so a transaction would sit idle-in-transaction.
func (l *RangerRoleLocker) LockRole(ctx context.Context, role string) (func(), error) {
	sqlDB, err := l.db.DB()
	if err != nil {
		return nil, fmt.Errorf("postgres handle: %w", err)
	}
	waitCtx, cancel := context.WithTimeout(ctx, l.wait)
	defer cancel()
	conn, err := sqlDB.Conn(waitCtx)
	if err != nil {
		return nil, fmt.Errorf("acquire postgres connection: %w", err)
	}
	key := "ranger_role:" + role
	if _, err := conn.ExecContext(waitCtx, "SELECT pg_advisory_lock(hashtext($1))", key); err != nil {
		discardConn(conn)
		return nil, fmt.Errorf("acquire advisory lock %q: %w", key, err)
	}
	return func() { discardConn(conn) }, nil
}

// discardConn closes the physical connection, which ends the session and so releases its advisory
// locks. A plain Close would return it to the pool, still holding the lock if an unlock had failed.
func discardConn(conn *sql.Conn) {
	_ = conn.Raw(func(any) error { return driver.ErrBadConn })
	_ = conn.Close()
}
