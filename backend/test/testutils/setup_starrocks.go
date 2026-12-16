package testutils

import (
	"bufio"
	"context"
	"database/sql"
	"errors"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"

	"github.com/radiant-network/radiant-api/internal/types"
	"gorm.io/driver/mysql"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

// ErrStarrocksReadOnly is returned when test code attempts to write to StarRocks.
var ErrStarrocksReadOnly = errors.New("StarRocks is read-only in tests: writes are not allowed")

// StarRocks is treated as read-only by the test suite: no repository code writes
// to it. To avoid re-ingesting the same fixture folder for every test, we load
// each folder into a stable database name once per process and hand out fresh
// GORM connections pointed at the shared database on subsequent calls.
type fixtureState struct {
	once sync.Once
	err  error
}

var (
	fixtureStatesMu sync.Mutex
	fixtureStates   = map[string]*fixtureState{}
)

func fixtureStateFor(folderName string) *fixtureState {
	fixtureStatesMu.Lock()
	defer fixtureStatesMu.Unlock()
	st, ok := fixtureStates[folderName]
	if !ok {
		st = &fixtureState{}
		fixtureStates[folderName] = st
	}
	return st
}

var perTenantTables = map[string]bool{
	types.GermlineSNVOccurrenceTable.Name:       types.GermlineSNVOccurrenceTable.PerTenant,
	types.SomaticSNVOccurrenceTable.Name:        types.SomaticSNVOccurrenceTable.PerTenant,
	types.GermlineCNVOccurrenceTable.Name:       types.GermlineCNVOccurrenceTable.PerTenant,
	types.SomaticCNVOccurrenceTable.Name:        types.SomaticCNVOccurrenceTable.PerTenant,
	types.ExomiserTable.Name:                    types.ExomiserTable.PerTenant,
	types.VariantTable.Name:                     types.VariantTable.PerTenant,
	types.VariantPartitionedTable.Name:          types.VariantPartitionedTable.PerTenant,
	types.TenantGenePanelTable.Name:             types.TenantGenePanelTable.PerTenant,
	types.GeneCoverageTable.Name:                types.GeneCoverageTable.PerTenant,
	types.GermlineSNVComphetTable.Name:          types.GermlineSNVComphetTable.PerTenant,
	types.GermlineCNVVariantFrequencyTable.Name: types.GermlineCNVVariantFrequencyTable.PerTenant,
	types.SomaticCNVVariantFrequencyTable.Name:  types.SomaticCNVVariantFrequencyTable.PerTenant,
}

// TenantKeyOffset is added to each tenant key column, scaled by the tenant's index in Need.Tenants,
// Example, offsetting seq_id:
// - tenant index 0: + 0 * TenantKeyOffset (unchanged).
// - tenant index 1: + 1 * TenantKeyOffset (seq_id 1 -> 10001).
// - and so on. Keep fixture ids below TenantKeyOffset so ranges never overlap.
const TenantKeyOffset = 10_000

func keyColumnSet(columns []string) map[string]bool {
	set := make(map[string]bool, len(columns))
	for _, c := range columns {
		set[c] = true
	}
	return set
}

func openStarrocksGorm(dbName string) (*gorm.DB, error) {
	ctx := context.Background()
	host, err := StarrocksContainerSetup.Container.Host(ctx)
	if err != nil {
		return nil, fmt.Errorf("failed to get container host: %w", err)
	}
	port, err := StarrocksContainerSetup.Container.MappedPort(ctx, "9030")
	if err != nil {
		return nil, fmt.Errorf("failed to get container port: %w", err)
	}
	dsn := fmt.Sprintf("root:@tcp(%s:%s)/%s?interpolateParams=true&parseTime=true", host, port.Port(), dbName)
	return gorm.Open(mysql.Open(dsn), &gorm.Config{Logger: logger.Default.LogMode(logger.Info)})
}

func initStarrocksDb(folderName string) (*gorm.DB, string, error) {
	dbName := folderName

	st := fixtureStateFor(folderName)
	st.once.Do(func() {
		st.err = loadFixtureFolder(folderName, dbName)
	})
	if st.err != nil {
		log.Fatal("failed to load fixture folder ", folderName, ": ", st.err)
	}

	gormDb, err := openStarrocksGorm(dbName)
	if err != nil {
		log.Fatal("failed to open connection to StarRocks: ", err)
	}
	registerReadOnlyGuard(gormDb)
	return gormDb, dbName, nil
}

// registerReadOnlyGuard registers GORM callbacks that reject write operations.
// This enforces the read-only invariant at runtime: any production or test code
// that attempts to INSERT, UPDATE, or DELETE through the StarRocks *gorm.DB
// will get an immediate error instead of silently succeeding and breaking the
// shared fixture cache.
//
// Guards are registered on both the ORM pipeline (Create/Update/Delete) and
// the Raw pipeline (db.Exec) to cover all write paths.
func registerReadOnlyGuard(db *gorm.DB) {
	rejectWrite := func(db *gorm.DB) {
		db.AddError(ErrStarrocksReadOnly)
	}
	db.Callback().Create().Before("gorm:create").Register("starrocksReadOnly:create", rejectWrite)
	db.Callback().Update().Before("gorm:update").Register("starrocksReadOnly:update", rejectWrite)
	db.Callback().Delete().Before("gorm:delete").Register("starrocksReadOnly:delete", rejectWrite)
	db.Callback().Raw().Before("gorm:raw").Register("starrocksReadOnly:raw", func(db *gorm.DB) {
		if db.Statement != nil && db.Statement.SQL.Len() > 0 {
			upper := strings.ToUpper(db.Statement.SQL.String())
			if strings.HasPrefix(upper, "INSERT") ||
				strings.HasPrefix(upper, "UPDATE") ||
				strings.HasPrefix(upper, "DELETE") ||
				// The fixture loader creates no MV and no removed view: EnsureGenePanelMV drops the outdated MV
				// of a test's own tenant, EnsureClinicalViews the leftover views of types.RemovedViewTables.
				(strings.HasPrefix(upper, "DROP") && !strings.HasPrefix(upper, "DROP MATERIALIZED VIEW") && !dropsRemovedView(upper)) ||
				strings.HasPrefix(upper, "ALTER") ||
				strings.HasPrefix(upper, "TRUNCATE") {
				db.AddError(ErrStarrocksReadOnly)
			}
		}
	})
}

func dropsRemovedView(upperSQL string) bool {
	if !strings.HasPrefix(upperSQL, "DROP VIEW IF EXISTS ") {
		return false
	}
	for _, t := range types.RemovedViewTables {
		if strings.HasSuffix(upperSQL, ".`"+strings.ToUpper(t)+"`") {
			return true
		}
	}
	return false
}

// loadFixtureFolder is run exactly once per fixture folder per process. It
// drops any leftover database from a previous run, recreates it, ingests every
// .tsv in the folder and ensures the JDBC federation catalog exists.
func loadFixtureFolder(folderName, dbName string) error {
	bootstrap, err := openStarrocksGorm("")
	if err != nil {
		return fmt.Errorf("failed to open bootstrap connection: %w", err)
	}
	defer func() {
		if sqlDB, err := bootstrap.DB(); err == nil {
			_ = sqlDB.Close()
		}
	}()

	db, err := bootstrap.DB()
	if err != nil {
		return fmt.Errorf("failed to access bootstrap sql.DB: %w", err)
	}

	if err := recreateDatabase(db, dbName); err != nil {
		return err
	}
	if _, err := db.Exec(fmt.Sprintf("USE %s;", dbName)); err != nil {
		return fmt.Errorf("failed to use database: %w", err)
	}

	files, err := os.ReadDir(filepath.Join(TestResources, folderName))
	if err != nil {
		return fmt.Errorf("failed to read fixture directory: %w", err)
	}
	for _, file := range files {
		if filepath.Ext(file.Name()) != ".tsv" {
			continue
		}
		if err := createTableAndPopulateData(db, folderName, file, 0, nil); err != nil {
			return fmt.Errorf("failed to ingest %s: %w", file.Name(), err)
		}
	}

	if err := createFederationCatalog(db); err != nil {
		return err
	}
	return nil
}

func recreateDatabase(db *sql.DB, name string) error {
	if _, err := db.Exec(fmt.Sprintf("DROP DATABASE IF EXISTS %s;", name)); err != nil {
		return fmt.Errorf("failed to drop existing database %s: %w", name, err)
	}
	if _, err := db.Exec(fmt.Sprintf("CREATE DATABASE %s;", name)); err != nil {
		return fmt.Errorf("failed to create database %s: %w", name, err)
	}
	return nil
}

func createFederationCatalog(db *sql.DB) error {
	federationQuery := fmt.Sprintf(
		`
		CREATE EXTERNAL CATALOG IF NOT EXISTS radiant_jdbc
		PROPERTIES
		(
			"type"="jdbc",
			"user"="radiant",
			"password"="radiant",
			"jdbc_uri"="jdbc:postgresql://%s:5432/radiant",
			"driver_url"="https://repo1.maven.org/maven2/org/postgresql/postgresql/42.3.3/postgresql-42.3.3.jar",
			"driver_class"="org.postgresql.Driver"
		);
	`, PostgresContainerName)
	if _, err := db.Exec(federationQuery); err != nil {
		return fmt.Errorf("failed to create federation catalog: %w", err)
	}
	return nil
}

func initStarrocksMultiTenant(folderName string, tenants, keyColumns []string) (*gorm.DB, error) {
	key := folderName + "|multitenant|" + strings.Join(tenants, ",") + "|" + strings.Join(keyColumns, ",")
	st := fixtureStateFor(key)
	st.once.Do(func() {
		st.err = loadMultiTenantFixture(folderName, tenants, keyColumns)
	})
	if st.err != nil {
		log.Fatal("failed to load multi-tenant fixture ", folderName, ": ", st.err)
	}

	gormDb, err := openStarrocksGorm("")
	if err != nil {
		log.Fatal("failed to open connection to StarRocks: ", err)
	}
	registerReadOnlyGuard(gormDb)
	return gormDb, nil
}

// loadMultiTenantFixture runs once per (folder, tenants, keyColumns) per process.
func loadMultiTenantFixture(folderName string, tenants, keyColumns []string) error {
	bootstrap, err := openStarrocksGorm("")
	if err != nil {
		return fmt.Errorf("failed to open bootstrap connection: %w", err)
	}
	defer func() {
		if sqlDB, err := bootstrap.DB(); err == nil {
			_ = sqlDB.Close()
		}
	}()

	db, err := bootstrap.DB()
	if err != nil {
		return fmt.Errorf("failed to access bootstrap sql.DB: %w", err)
	}

	keyCols := keyColumnSet(keyColumns)

	if err := recreateDatabase(db, types.SharedDatabase); err != nil {
		return err
	}
	for _, code := range tenants {
		if err := recreateDatabase(db, types.TenantDatabase(code)); err != nil {
			return err
		}
	}
	if err := createFederationCatalog(db); err != nil {
		return err
	}

	files, err := os.ReadDir(filepath.Join(TestResources, folderName))
	if err != nil {
		return fmt.Errorf("failed to read fixture directory: %w", err)
	}
	for _, file := range files {
		if filepath.Ext(file.Name()) != ".tsv" {
			continue
		}
		table := strings.TrimSuffix(file.Name(), ".tsv")
		if perTenantTables[table] {
			for i, code := range tenants {
				tenantDB := types.TenantDatabase(code)
				if err := loadTableInto(db, tenantDB, folderName, file, i*TenantKeyOffset, keyCols); err != nil {
					return fmt.Errorf("failed to ingest %s into %s: %w", file.Name(), tenantDB, err)
				}
			}
		} else if err := loadTableInto(db, types.SharedDatabase, folderName, file, 0, nil); err != nil {
			return fmt.Errorf("failed to ingest %s into %s: %w", file.Name(), types.SharedDatabase, err)
		}
	}
	// Each tenant gets the panels of the radiant Postgres fixture tenant, the only one with panels.
	for _, code := range tenants {
		view := fmt.Sprintf("CREATE VIEW `%s`.`%s` AS SELECT * FROM %s WHERE tenant_code = 'radiant'",
			types.TenantDatabase(code), types.PanelTable.Name, types.PanelTable.FederationName)
		if _, err := db.Exec(view); err != nil {
			return fmt.Errorf("failed to create the panel view of %s: %w", code, err)
		}
	}
	return nil
}

// loadTableInto switches the current database and loads one fixture table into it.
func loadTableInto(db *sql.DB, database, folderName string, file os.DirEntry, keyOffset int, keyColumns map[string]bool) error {
	if _, err := db.Exec(fmt.Sprintf("USE %s;", database)); err != nil {
		return fmt.Errorf("failed to use database %s: %w", database, err)
	}
	return createTableAndPopulateData(db, folderName, file, keyOffset, keyColumns)
}

const sqlExpressionColumnSuffix = "@sql"

func createTableAndPopulateData(db *sql.DB, folderName string, file os.DirEntry, keyOffset int, keyColumns map[string]bool) error {
	if filepath.Ext(file.Name()) != ".tsv" {
		return nil
	}

	tableName := strings.TrimSuffix(file.Name(), ".tsv")
	sqlFilePath := filepath.Join(TestResources, "sql", tableName+".sql")

	// Read the SQL file
	sqlFile, err := os.ReadFile(sqlFilePath)
	if err != nil {
		return fmt.Errorf("failed to read SQL file: %v", err)
	}

	// Execute the SQL file to create the table
	_, err = db.Exec(string(sqlFile))
	if err != nil {
		return fmt.Errorf("failed to create table: %v", err)
	}

	// Populate the table with data from the .tsv file
	tsvFilePath := filepath.Join(TestResources, folderName, file.Name())
	tsvFile, err := os.Open(tsvFilePath)
	if err != nil {
		return fmt.Errorf("failed to open TSV file: %v", err)
	}
	defer tsvFile.Close()

	scanner := bufio.NewScanner(tsvFile)
	// Read the header line
	var columns []string
	if scanner.Scan() {
		header := scanner.Text()
		columns = strings.Split(header, "\t")
	}

	// A column whose header ends with sqlExpressionColumnSuffix holds SQL expressions, inlined as is: StarRocks
	// cannot cast a string parameter to some types (e.g. ARRAY<STRUCT>), which are written as
	// `[named_struct('symbol', 'BRCA2', 'nb', 2)]` instead.
	sqlExpressionColumns := make(map[int]bool)
	for i, column := range columns {
		if name, found := strings.CutSuffix(column, sqlExpressionColumnSuffix); found {
			columns[i] = name
			sqlExpressionColumns[i] = true
		}
	}
	columnNames := strings.Join(columns, ", ")
	for scanner.Scan() {
		line := scanner.Text()
		values := strings.Split(line, "\t")

		// Convert to interface{} for stmt.Exec
		args := make([]interface{}, 0, len(values))
		placeholders := make([]string, len(values))
		for i, v := range values {
			if sqlExpressionColumns[i] {
				placeholders[i] = v
				continue
			}
			placeholders[i] = "?"
			switch {
			case v == "NULL":
				args = append(args, nil)
			case keyOffset != 0 && i < len(columns) && keyColumns[columns[i]]:
				n, err := strconv.Atoi(v)
				if err != nil {
					return fmt.Errorf("failed to offset key column %s value %q: %w", columns[i], v, err)
				}
				args = append(args, n+keyOffset)
			default:
				args = append(args, v) // Database driver will handle type conversion
			}
		}

		// Execute the prepared statement
		insertQuery := fmt.Sprintf("INSERT INTO %s (%s) VALUES (%s)", tableName, columnNames, strings.Join(placeholders, ", "))
		_, err = db.Exec(insertQuery, args...)
		if err != nil {
			return fmt.Errorf("failed to insert row: %v", err)
		}
	}

	if err = scanner.Err(); err != nil {
		return fmt.Errorf("error reading TSV file: %v", err)
	}

	return nil
}
