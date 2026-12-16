package testutils

import (
	"context"
	"database/sql"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"sync"
	"testing"

	"github.com/golang-migrate/migrate/v4"
	"github.com/radiant-network/radiant-api/internal/database"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

var (
	gormPostgresDb     *gorm.DB
	setupPostgresMutex sync.RWMutex
)

func cleanUp(gormDb *gorm.DB) {
	var db *sql.DB
	db, _ = gormDb.DB()

	db.Exec("DELETE FROM interpretation_germline WHERE case_id != '1'")
	db.Exec("TRUNCATE TABLE interpretation_germline_history")
	db.Exec("DELETE FROM interpretation_somatic WHERE case_id != '1'")
	db.Exec("TRUNCATE TABLE interpretation_somatic_history")
	db.Exec("DELETE FROM saved_filter WHERE user_id != '1' AND user_id != '2'")
	db.Exec("DELETE FROM batch WHERE created_on > '2025-01-01'")
	db.Exec("DELETE FROM patient WHERE id >= 1000")
	db.Exec("DELETE FROM person WHERE id >= 1000")
	db.Exec("DELETE FROM sample WHERE id >= 1000")
	db.Exec("DELETE FROM sequencing_experiment WHERE id >= 1000")
	db.Exec("DELETE FROM cases WHERE id >= 1000")
	db.Exec("DELETE FROM case_has_sequencing_experiment WHERE case_id >= 1000")
	db.Exec("DELETE FROM family WHERE id >= 1000")
	db.Exec("DELETE FROM obs_categorical WHERE id >= 1000")
	db.Exec("DELETE FROM obs_string WHERE id >= 1000")
	// Deleted last: family/obs_categorical/obs_string above may reference fetus(id) via fetus_id.
	db.Exec("DELETE FROM fetus WHERE id >= 1000")
	db.Exec("DELETE FROM occurrence_note where case_id != 1 AND case_id != 71")
	db.Exec("DELETE FROM occurrence_flag WHERE case_id != 1")
	db.Exec("DELETE FROM case_assignment")
	db.Exec("DELETE FROM task WHERE id >= 1000")
	db.Exec("DELETE FROM task_context WHERE task_id >= 1000")
	db.Exec("DELETE FROM task_has_document WHERE task_id >= 1000")
	db.Exec("DELETE FROM document WHERE id >= 1000")
}

func initPostgresDb() (*gorm.DB, error) {
	ctx := context.Background()
	host, err := PostgresContainerSetup.Container.Host(ctx)
	if err != nil {
		log.Fatal("failed to get container host: ", err)
	}

	port, err := PostgresContainerSetup.Container.MappedPort(ctx, "5432")
	if err != nil {
		log.Fatal("failed to get container port: ", err)
	}

	if gormPostgresDb == nil {
		dsn := fmt.Sprintf("host=%s user=%s password=%s dbname=%s port=%s sslmode=%s", host, "radiant", "radiant", "radiant", port.Port(), "disable")
		local, err := gorm.Open(postgres.Open(dsn), &gorm.Config{})
		if err != nil {
			log.Fatal("failed to open connection to db", err)
			return nil, err
		}

		gormPostgresDb = local
	}

	var db *sql.DB
	db, err = gormPostgresDb.DB()
	if err != nil {
		log.Fatal("failed to connect to Postgres: ", err)
		return nil, err
	}

	// parallel tests can create the schema at the same time
	setupPostgresMutex.Lock()
	defer setupPostgresMutex.Unlock()
	res, err := db.Exec("SELECT * FROM pg_catalog.pg_tables WHERE tablename = 'interpretation_germline'")
	if err != nil {
		log.Fatal("failed to verify if table already exist in Postgres", err)
		return nil, err
	}
	if count, _ := res.RowsAffected(); count == 0 {
		database.MigrateWithParams("file://"+filepath.Join(ModuleRoot(), "scripts", "init-sql", "migrations"), host, port.Port(), "radiant", "radiant", "radiant", "disable", "")
		err := populateData(db)
		if err != nil {
			log.Fatal("failed to insert basic data in Postgres", err)
			return nil, err
		}
	} else {
		log.Print("radiant postgres database already setup")
	}

	return gormPostgresDb, nil
}

// MigratedEmptyPostgres creates the database name in the test container and runs every migration on it,
// with no test data. The database is dropped after the test.
func MigratedEmptyPostgres(t *testing.T, name string) *gorm.DB {
	t.Helper()
	return emptyPostgres(t, name, func(host, port string) {
		database.MigrateWithParams("file://"+filepath.Join(ModuleRoot(), "scripts", "init-sql", "migrations"), host, port, name, "radiant", "radiant", "disable", "")
	})
}

// PostgresMigratedTo is MigratedEmptyPostgres stopped at a migration version, to test the migration after it.
func PostgresMigratedTo(t *testing.T, name string, version uint) *gorm.DB {
	t.Helper()
	return emptyPostgres(t, name, func(host, port string) {
		m, err := migrate.New("file://"+filepath.Join(ModuleRoot(), "scripts", "init-sql", "migrations"),
			fmt.Sprintf("postgres://radiant:radiant@%s:%s/%s?sslmode=disable", host, port, name))
		if err != nil {
			t.Fatalf("init migrations: %v", err)
		}
		defer m.Close()
		if err := m.Migrate(version); err != nil {
			t.Fatalf("migrate %s to %d: %v", name, version, err)
		}
	})
}

func emptyPostgres(t *testing.T, name string, migrateDB func(host, port string)) *gorm.DB {
	t.Helper()
	shared, err := initPostgresDb()
	if err != nil {
		t.Fatalf("init shared postgres: %v", err)
	}
	ctx := context.Background()
	host, err := PostgresContainerSetup.Container.Host(ctx)
	if err != nil {
		t.Fatalf("get container host: %v", err)
	}
	port, err := PostgresContainerSetup.Container.MappedPort(ctx, "5432")
	if err != nil {
		t.Fatalf("get container port: %v", err)
	}
	if err := shared.Exec(fmt.Sprintf("DROP DATABASE IF EXISTS %q", name)).Error; err != nil {
		t.Fatalf("drop database %s: %v", name, err)
	}
	if err := shared.Exec(fmt.Sprintf("CREATE DATABASE %q", name)).Error; err != nil {
		t.Fatalf("create database %s: %v", name, err)
	}
	migrateDB(host, port.Port())

	dsn := fmt.Sprintf("host=%s user=%s password=%s dbname=%s port=%s sslmode=%s", host, "radiant", "radiant", name, port.Port(), "disable")
	db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{})
	if err != nil {
		t.Fatalf("open database %s: %v", name, err)
	}
	t.Cleanup(func() {
		if sqlDB, err := db.DB(); err == nil {
			_ = sqlDB.Close()
		}
		shared.Exec(fmt.Sprintf("DROP DATABASE IF EXISTS %q WITH (FORCE)", name))
	})
	return db
}

func populateData(db *sql.DB) error {
	// Folders are loaded in order; auth fixtures are independent of clinical.
	for _, folder := range []string{"clinical", "auth"} {
		if err := populateFolder(db, folder); err != nil {
			return err
		}
	}
	return nil
}

func populateFolder(db *sql.DB, folder string) error {
	// Read the list of .sql files in the folder (os.ReadDir returns them sorted by name)
	files, err := os.ReadDir(filepath.Join(TestResources, folder))
	if err != nil {
		log.Fatalf("failed to read directory %s: %v", folder, err)
	}

	for _, file := range files {
		if filepath.Ext(file.Name()) == ".sql" {
			sqlFilePath := filepath.Join(TestResources, folder, file.Name())

			// Read the SQL file
			sqlFile, err := os.ReadFile(sqlFilePath)
			if err != nil {
				return fmt.Errorf("failed to read SQL file: %v", err)
			}

			// Execute the SQL file to insert data
			_, err = db.Exec(string(sqlFile))
			if err != nil {
				return fmt.Errorf("failed to insert data: %v for file %s", err, sqlFilePath)
			}
		}
	}
	return nil
}
