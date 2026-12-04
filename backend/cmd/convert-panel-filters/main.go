// Command convert-panel-filters rewrites the tenant_gene_panel values of the saved filters and of the user
// preferences (the active query, the selected saved filter) from panel names to panel codes, the values the
// gene panel MV now holds. A name is matched, in English or French, against the panels of the tenants the
// owner holds a role in; a value matching none or several is left as is and reported, and so is a filter changed
// while the command runs. Run it with -dry-run first: it prints the same report and writes nothing.
//
//	go run ./cmd/convert-panel-filters -dry-run
//	go run ./cmd/convert-panel-filters
//
// Reads the same Postgres env as the API (PG*).
package main

import (
	"context"
	"flag"
	"log/slog"
	"os"

	_ "github.com/joho/godotenv/autoload"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/repository/postgres"
	"github.com/radiant-network/radiant-api/internal/service"
)

type store struct {
	*postgres.SavedFiltersRepository
	*postgres.UserPreferencesRepository
	*postgres.GenePanelsRepository
}

func main() {
	dryRun := flag.Bool("dry-run", false, "report the conversions without writing them")
	flag.Parse()

	pg, err := database.NewPostgresDB()
	if err != nil {
		fatal("connect postgres", err)
	}
	db := database.PostgresDB{DB: pg}
	s := store{postgres.NewSavedFiltersRepository(db), postgres.NewUserPreferencesRepository(db), postgres.NewGenePanelsRepository(db)}

	report, err := service.ConvertSavedPanelFilters(context.Background(), s, *dryRun)
	if err != nil {
		fatal("convert saved panel filters", err)
	}
	unmapped, skipped := 0, 0
	for _, c := range report {
		slog.Info("panel filter", slog.String("table", c.Table), slog.String("id", c.ID), slog.String("user_id", c.UserID),
			slog.Any("converted", c.Converted), slog.Any("unmapped", c.Unmapped), slog.Bool("skipped", c.Skipped))
		if len(c.Unmapped) > 0 {
			unmapped++
		}
		if c.Skipped {
			skipped++
		}
	}
	level := slog.LevelInfo
	if unmapped > 0 || skipped > 0 {
		level = slog.LevelWarn
	}
	slog.Log(context.Background(), level, "panel filters", slog.Bool("dry_run", *dryRun), slog.Int("reported", len(report)),
		slog.Int("with_unmapped", unmapped), slog.Int("skipped", skipped))
}

func fatal(msg string, err error) {
	slog.Error(msg, slog.Any("error", err))
	os.Exit(1)
}
