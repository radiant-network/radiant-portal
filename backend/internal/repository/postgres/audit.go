package postgres

import (
	"context"
	"fmt"
	"log/slog"

	"github.com/radiant-network/radiant-api/internal/observability"
	"github.com/radiant-network/radiant-api/internal/types"
	"gorm.io/gorm"
)

// auditedTransaction runs fn in a transaction that first hands the actor and request id of ctx to
// the auth_audit_log triggers. Every write to an access table goes through it: the settings are
// local to the transaction, so a write outside one would be logged as db:<session_user>.
func auditedTransaction(ctx context.Context, db *gorm.DB, fn func(tx *gorm.DB) error) error {
	actor := types.ActorFromContext(ctx)
	if actor == "" {
		slog.WarnContext(ctx, "access write without an audit actor")
	}
	return db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		requestID, _ := observability.RequestIDFromContext(ctx)
		if err := tx.Exec(
			`SELECT set_config('app.actor', ?, true), set_config('app.request_id', ?, true)`,
			actor, requestID).Error; err != nil {
			return fmt.Errorf("set audit actor: %w", err)
		}
		return fn(tx)
	})
}
