package types

import "context"

type actorContextKey struct{}

// ContextWithActor names who makes the access changes made under ctx, for the access audit log:
// user:<sub> for an API caller, cmd:<binary> for a command.
func ContextWithActor(ctx context.Context, actor string) context.Context {
	return context.WithValue(ctx, actorContextKey{}, actor)
}

// ActorFromContext returns the actor bound to ctx, or "" when none is.
func ActorFromContext(ctx context.Context) string {
	actor, _ := ctx.Value(actorContextKey{}).(string)
	return actor
}
