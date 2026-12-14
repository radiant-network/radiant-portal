// Command refresh-tenants re-applies the derived Postgres, StarRocks and Ranger configuration
// for every tenant — or one with -code — after a schema or policy change. It adds the default
// roles and actions a tenant lacks, refreshes the per-tenant StarRocks views, creates or
// refreshes each tenant's gene panel MV, AND the global Ranger PII-masking policies
// (self-access + row-filter on auth.pii_grant, patient column masks) plus each tenant role's nesting under the masking-subject marker.
// Idempotent, control-plane only.
//
// Unlike the API-startup view refresh (cmd/api/view_refresh.go), this needs Ranger admin
// creds, so masking lives here — the manual / break-glass entry point. The gene panel MV
// lives here too: the startup refresh exits on error, and an MV refresh reads Postgres
// through JDBC, so a failure there would crash-loop the API.
//
//	go run ./cmd/refresh-tenants            # every tenant
//	go run ./cmd/refresh-tenants -code demo # one tenant
//
// Reads the same env as the API (DB_* for StarRocks, PG* for Postgres, RANGER_* for Ranger).
package main

import (
	"context"
	"flag"
	"log/slog"
	"os"

	_ "github.com/joho/godotenv/autoload"

	"github.com/radiant-network/radiant-api/internal/client"
	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/repository/postgres"
	"github.com/radiant-network/radiant-api/internal/repository/starrocks"
	"github.com/radiant-network/radiant-api/internal/service"
	"github.com/radiant-network/radiant-api/internal/types"
)

func main() {
	code := flag.String("code", "", "tenant code to refresh; refreshes all tenants if omitted")
	flag.Parse()

	pg, err := database.NewPostgresDB()
	if err != nil {
		fatal("connect postgres", err)
	}
	sr, err := database.NewStarrocksDB()
	if err != nil {
		fatal("connect starrocks", err)
	}
	tenants := postgres.NewTenantRepository(database.PostgresDB{DB: pg})
	views := starrocks.NewStarrocksTenantRepository(database.StarrocksDB{DB: sr})
	ranger := client.NewRangerAdminClient(client.RangerConfigFromEnv()).WithRoleLocker(postgres.NewRangerRoleLocker(database.PostgresDB{DB: pg}))

	ctx := types.ContextWithActor(context.Background(), "cmd:refresh-tenants")

	codes := []string{*code}
	if *code != "" {
		if err := types.ValidateTenantCode(*code); err != nil {
			fatal("invalid tenant code", err)
		}
	} else if codes, err = tenants.ListTenants(ctx); err != nil {
		fatal("list tenants", err)
	}

	if err := service.SeedAllDefaultRoles(ctx, tenants, codes); err != nil {
		fatal("seed default roles", err)
	}
	slog.Info("seeded default roles", slog.Any("codes", codes))

	if *code != "" {
		refreshOne(ctx, tenants, views, *code)
	} else {
		refreshed, err := service.RefreshAllTenantViews(ctx, tenants, views)
		if err != nil {
			fatal("refresh all views", err)
		}
		slog.Info("refreshed tenant views", slog.Int("tenants", len(refreshed)), slog.Any("codes", refreshed))
		if err := service.EnsureAllGenePanelMVs(ctx, views, codes); err != nil {
			fatal("ensure gene panel mvs", err)
		}
		slog.Info("ensured gene panel mvs", slog.Any("codes", codes))
	}

	if err := service.RefreshMaskingPolicies(ctx, ranger, codes); err != nil {
		fatal("refresh masking policies", err)
	}
	slog.Info("refreshed masking policies", slog.Any("codes", codes))
}

func refreshOne(ctx context.Context, tenants *postgres.TenantRepository, views *starrocks.StarrocksTenantRepository, code string) {
	if err := views.EnsureAuthDatabase(ctx); err != nil {
		fatal("ensure auth database", err)
	}
	columns, err := tenants.FederatableColumnsForViews(ctx)
	if err != nil {
		fatal("federatable columns", err)
	}
	if err := views.EnsureClinicalViews(ctx, code, columns); err != nil {
		fatal("refresh views", err)
	}
	if err := views.EnsureGenePanelMV(ctx, code); err != nil {
		fatal("ensure gene panel mv", err)
	}
	slog.Info("refreshed tenant views", slog.String("tenant", code), slog.Int("views", len(types.ViewTables)))
}

func fatal(msg string, err error) {
	slog.Error(msg, slog.Any("error", err))
	os.Exit(1)
}
