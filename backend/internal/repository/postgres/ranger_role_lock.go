package postgres

import (
	"context"
	"fmt"
	"log/slog"

	"github.com/radiant-network/radiant-api/internal/database"
	"gorm.io/gorm"
)

// RangerRoleLocker serializes the edits of a Ranger role across every process that shares this
// Postgres (API replicas, CLIs) with an advisory lock named after the role.
type RangerRoleLocker struct {
	db *gorm.DB
}

func NewRangerRoleLocker(db database.PostgresDB) *RangerRoleLocker {
	return &RangerRoleLocker{db: db.DB}
}

// LockRole waits for the role's lock and returns the function that releases it. The lock lives on a
// dedicated connection (session lock), not in a transaction: it is held across HTTP calls to
// Ranger, so a transaction would sit idle-in-transaction. Closing the connection also releases it.
func (l *RangerRoleLocker) LockRole(ctx context.Context, role string) (func(), error) {
	sqlDB, err := l.db.DB()
	if err != nil {
		return nil, fmt.Errorf("postgres handle: %w", err)
	}
	conn, err := sqlDB.Conn(ctx)
	if err != nil {
		return nil, fmt.Errorf("acquire postgres connection: %w", err)
	}
	key := "ranger_role:" + role
	if _, err := conn.ExecContext(ctx, "SELECT pg_advisory_lock(hashtext($1))", key); err != nil {
		_ = conn.Close()
		return nil, fmt.Errorf("acquire advisory lock %q: %w", key, err)
	}
	return func() {
		// WithoutCancel: release even when the caller's context is already cancelled.
		if _, err := conn.ExecContext(context.WithoutCancel(ctx), "SELECT pg_advisory_unlock(hashtext($1))", key); err != nil {
			slog.ErrorContext(ctx, "failed to release advisory lock", slog.String("key", key), slog.Any("error", err))
		}
		_ = conn.Close()
	}, nil
}
