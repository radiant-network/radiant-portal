package types

import (
	"context"
	"os"
)

// SharedDatabaseEnv overrides the shared base database name defaults to "radiant".
const SharedDatabaseEnv = "SHARED_DATABASE"

// FederationSchema is the radiant_jdbc catalog schema read when no tenant is bound to the
// context: outside the /:tenant routes, and in the repository tests' single-database fixtures.
const FederationSchema = "radiant_jdbc.public"

var SharedDatabase = sharedDatabaseFromEnv()

func sharedDatabaseFromEnv() string {
	if v := os.Getenv(SharedDatabaseEnv); v != "" {
		return v
	}
	return "radiant"
}

type tenantContextKey struct{}

// ContextWithTenant binds a tenant code to ctx so the read path resolves that tenant's view
// database (see TenantSchema). RequireTenantAccess sets it on the request context.
func ContextWithTenant(ctx context.Context, tenantCode string) context.Context {
	return context.WithValue(ctx, tenantContextKey{}, tenantCode)
}

// TenantFromContext returns the tenant code bound to ctx, if any.
func TenantFromContext(ctx context.Context) (string, bool) {
	code, ok := ctx.Value(tenantContextKey{}).(string)
	return code, ok
}

// TenantSchema returns the StarRocks schema the API should read federated tables from for the
// active request: the tenant's view database (<code>_tenant) when a tenant is bound to ctx,
// else the radiant_jdbc federation.
func TenantSchema(ctx context.Context) string {
	if code, ok := TenantFromContext(ctx); ok && code != "" {
		return TenantDatabase(code)
	}
	return FederationSchema
}

// TenantDatabaseOrEmpty returns the tenant database if a tenant is bound to ctx, otherwise empty:
// the repository tests load their fixtures into a single database and bind no tenant.
func TenantDatabaseOrEmpty(ctx context.Context) string {
	if code, ok := TenantFromContext(ctx); ok && code != "" {
		return TenantDatabase(code)
	}
	return ""
}

// SharedDatabaseOrEmpty is TenantDatabaseOrEmpty for the shared database.
func SharedDatabaseOrEmpty(ctx context.Context) string {
	if code, ok := TenantFromContext(ctx); ok && code != "" {
		return SharedDatabase
	}
	return ""
}
