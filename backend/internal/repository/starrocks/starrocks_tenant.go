package starrocks

import (
	"bytes"
	"context"
	"crypto/sha256"
	"embed"
	"encoding/hex"
	"fmt"
	"log"
	"log/slog"
	"slices"
	"strings"
	"text/template"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"gorm.io/gorm"
)

//go:embed views/*.sql views/*.sql.tmpl
var viewFS embed.FS

type StarrocksTenantRepository struct {
	db *gorm.DB
}

func NewStarrocksTenantRepository(db database.StarrocksDB) *StarrocksTenantRepository {
	if db.DB == nil {
		log.Print("StarrocksTenantRepository: db is nil")
		return nil
	}
	return &StarrocksTenantRepository{db: db.DB}
}

func (r *StarrocksTenantRepository) EnsureAuthDatabase(ctx context.Context) error {
	for _, stmt := range BuildAuthStatements() {
		if err := r.db.WithContext(ctx).Exec(stmt).Error; err != nil {
			return fmt.Errorf("ensure auth database: %w", err)
		}
	}
	return nil
}

func (r *StarrocksTenantRepository) EnsureClinicalViews(ctx context.Context, tenantCode string, columns map[string][]string) error {
	if err := types.ValidateTenantCode(tenantCode); err != nil {
		return err
	}
	stmts, err := BuildViewStatements(tenantCode, columns)
	if err != nil {
		return err
	}
	stmts = append(stmts, removedViewStatements(types.TenantDatabase(tenantCode))...)
	for _, stmt := range stmts {
		if err := r.db.WithContext(ctx).Exec(stmt).Error; err != nil {
			return fmt.Errorf("ensure views for %q: %w", tenantCode, err)
		}
	}
	return nil
}

func removedViewStatements(db string) []string {
	stmts := make([]string, 0, len(types.RemovedViewTables))
	for _, t := range types.RemovedViewTables {
		stmts = append(stmts, fmt.Sprintf("DROP VIEW IF EXISTS `%s`.`%s`", db, t))
	}
	return stmts
}

// EnsureGenePanelMV creates the tenant's gene panel MV, re-creates it when its definition is not the
// current one, then refreshes it. Run it after EnsureClinicalViews, which creates the tenant database. The
// refresh makes the MV current when this returns: the refresh that StarRocks starts at creation is asynchronous.
func (r *StarrocksTenantRepository) EnsureGenePanelMV(ctx context.Context, tenantCode string) error {
	stmt, definition, err := genePanelMVStatement(tenantCode)
	if err != nil {
		return err
	}
	if err := r.db.WithContext(ctx).Exec(stmt).Error; err != nil {
		return fmt.Errorf("ensure gene panel mv for %q: %w", tenantCode, err)
	}
	current, err := r.genePanelMVIsCurrent(ctx, tenantCode, definition)
	if err != nil {
		return err
	}
	if !current {
		if err := r.recreateGenePanelMV(ctx, tenantCode, stmt); err != nil {
			return err
		}
	}
	return r.RefreshGenePanelMV(ctx, tenantCode)
}

// genePanelMVIsCurrent tells whether the stored MV carries the definition tag: IF NOT EXISTS keeps an MV
// created before its definition changed.
func (r *StarrocksTenantRepository) genePanelMVIsCurrent(ctx context.Context, tenantCode, definition string) (bool, error) {
	// Not information_schema.materialized_views: StarRocks 3.4 fails to read it when a BE is unknown to the FE.
	show := fmt.Sprintf("SHOW CREATE MATERIALIZED VIEW `%s`.`%s`", types.TenantDatabase(tenantCode), types.TenantGenePanelMV)
	var name, stored string
	if err := r.db.WithContext(ctx).Raw(show).Row().Scan(&name, &stored); err != nil {
		return false, fmt.Errorf("check gene panel mv of %q: %w", tenantCode, err)
	}
	return strings.Contains(stored, definition), nil
}

// recreateGenePanelMV drops the MV, then creates it from stmt. Until the refresh that follows, readers get
// "unknown table", then no rows.
func (r *StarrocksTenantRepository) recreateGenePanelMV(ctx context.Context, tenantCode, stmt string) error {
	drop := fmt.Sprintf("DROP MATERIALIZED VIEW IF EXISTS `%s`.`%s`", types.TenantDatabase(tenantCode), types.TenantGenePanelMV)
	if err := r.db.WithContext(ctx).Exec(drop).Error; err != nil {
		return fmt.Errorf("drop outdated gene panel mv of %q: %w", tenantCode, err)
	}
	if err := r.db.WithContext(ctx).Exec(stmt).Error; err != nil {
		return fmt.Errorf("re-create gene panel mv of %q: %w", tenantCode, err)
	}
	slog.Warn("re-created the gene panel mv on its current definition", slog.String("tenant", tenantCode))
	return nil
}

// RefreshGenePanelMV reloads the tenant's gene panel MV from Postgres and returns when the
// refresh task ends, so a caller that just wrote panels reads them back. Pinned to the root pool:
// the upload route calls it inside a request, where the caller's own connection holds no
// REFRESH privilege on the MV.
func (r *StarrocksTenantRepository) RefreshGenePanelMV(ctx context.Context, tenantCode string) error {
	stmt, err := BuildGenePanelMVRefreshStatement(tenantCode)
	if err != nil {
		return err
	}
	if err := r.db.WithContext(database.ContextWithRootPool(ctx)).Exec(stmt).Error; err != nil {
		return fmt.Errorf("refresh gene panel mv for %q: %w", tenantCode, err)
	}
	return nil
}

// BuildGenePanelMVStatement builds the DDL of the tenant's gene panel MV. IF NOT EXISTS keeps
// it idempotent. DEFERRED: no refresh at creation, EnsureGenePanelMV refreshes it synchronously.
// DISTINCT, because panel_has_genes is keyed by Ensembl ID and two IDs can share a symbol. Every
// panel type: the upload fills the genes of the analysis catalog's panels too. The HGNC id comes from
// ensembl_gene, so it follows the HGNC releases at each refresh, and that table must exist first.
func BuildGenePanelMVStatement(tenantCode string) (string, error) {
	stmt, _, err := genePanelMVStatement(tenantCode)
	return stmt, err
}

// genePanelMVStatement returns the DDL and its definition tag, a hash of the DDL put in the MV's
// COMMENT: StarRocks 3.4 rewrites the stored query, so the query itself cannot be compared.
func genePanelMVStatement(tenantCode string) (stmt, definition string, err error) {
	if err := types.ValidateTenantCode(tenantCode); err != nil {
		return "", "", err
	}
	ddl := fmt.Sprintf("CREATE MATERIALIZED VIEW IF NOT EXISTS `%s`.`%s` "+
		"DISTRIBUTED BY HASH(`symbol`) "+
		"REFRESH DEFERRED MANUAL "+
		"AS SELECT DISTINCT p.code AS panel, g.symbol AS symbol, eg.hgnc_id AS hgnc_id "+
		"FROM radiant_jdbc.public.panel p "+
		"JOIN radiant_jdbc.public.panel_has_genes g ON g.panel_id = p.id "+
		"LEFT JOIN `%s`.`%s` eg ON eg.gene_id = g.ensembl_id "+
		"WHERE p.tenant_code = '%s'",
		types.TenantDatabase(tenantCode), types.TenantGenePanelMV,
		types.SharedDatabase, types.EnsemblGeneTable.Name, tenantCode)
	sum := sha256.Sum256([]byte(ddl))
	definition = "definition " + hex.EncodeToString(sum[:8])
	return strings.Replace(ddl, "DISTRIBUTED BY", `COMMENT "`+definition+`" DISTRIBUTED BY`, 1), definition, nil
}

// BuildGenePanelMVRefreshStatement builds the refresh of the tenant's gene panel MV. FORCE,
// because StarRocks does not detect data changes in a PostgreSQL JDBC table.
func BuildGenePanelMVRefreshStatement(tenantCode string) (string, error) {
	if err := types.ValidateTenantCode(tenantCode); err != nil {
		return "", err
	}
	return fmt.Sprintf("REFRESH MATERIALIZED VIEW `%s`.`%s` FORCE WITH SYNC MODE",
		types.TenantDatabase(tenantCode), types.TenantGenePanelMV), nil
}

// BuildAuthStatements builds the global auth database + the PII-grant view DDL. Order
// matters: pii_lab_patient reads pii_grant, and the patient view reads both.
func BuildAuthStatements() []string {
	return []string{
		"CREATE DATABASE IF NOT EXISTS auth",
		readView("auth_pii_grant.sql"),
		readView("auth_pii_lab_patient.sql"),
	}
}

// BuildViewStatements builds the idempotent DDL for a tenant's database and views,
// projecting only federatable columns (SELECT * breaks on jsonb/uuid the JDBC catalog
// can't map). Each view is CREATE OR REPLACE (atomic; replaces a stale definition on
// refresh without a DROP→CREATE gap). A table with views/<table>.sql.tmpl uses that
// template (e.g. patient's can_read_pii flag); the rest get a generated SELECT.
func BuildViewStatements(tenantCode string, columns map[string][]string) ([]string, error) {
	if err := types.ValidateTenantCode(tenantCode); err != nil {
		return nil, err
	}
	db := types.TenantDatabase(tenantCode)
	stmts := []string{fmt.Sprintf("CREATE DATABASE IF NOT EXISTS `%s`", db)}
	for _, t := range types.ViewTables {
		cols := slices.DeleteFunc(slices.Clone(columns[t]), func(c string) bool {
			return slices.Contains(hiddenViewColumns[t], c)
		})
		if len(cols) == 0 {
			continue
		}
		view, err := buildViewStatement(db, tenantCode, t, cols)
		if err != nil {
			return nil, err
		}
		stmts = append(stmts, view)
	}
	return stmts, nil
}

// hiddenViewColumns are left out of the tenant views: patient.person_id would tell which patients
// of different organizations are the same person.
var hiddenViewColumns = map[string][]string{"patient": {"person_id"}}

// viewTemplates holds the parsed views/<table>.sql.tmpl files, keyed by table name.
var viewTemplates = loadViewTemplates()

func loadViewTemplates() map[string]*template.Template {
	entries, err := viewFS.ReadDir("views")
	if err != nil {
		panic("read embedded views dir: " + err.Error())
	}
	templates := map[string]*template.Template{}
	for _, e := range entries {
		table, ok := strings.CutSuffix(e.Name(), ".sql.tmpl")
		if !ok {
			continue
		}
		raw := readView(e.Name())
		templates[table] = template.Must(template.New(table).Parse(raw))
	}
	return templates
}

func buildViewStatement(db, tenantCode, table string, cols []string) (string, error) {
	tmpl, found := viewTemplates[table]
	if !found {
		// Filter to the tenant only when the table is tenant-scoped (has tenant_code).
		// Reference/enum tables and junctions have no tenant_code → exposed unfiltered.
		where := ""
		if slices.Contains(cols, "tenant_code") {
			where = fmt.Sprintf(" WHERE tenant_code = '%s'", tenantCode)
		}
		return fmt.Sprintf("CREATE OR REPLACE VIEW `%s`.`%s` AS SELECT %s FROM radiant_jdbc.public.`%s`%s",
			db, table, joinColumns(cols), table, where), nil
	}
	var buf bytes.Buffer
	if err := tmpl.Execute(&buf, map[string]string{
		"DB":         db,
		"TenantCode": tenantCode,
		"Columns":    joinColumns(cols),
	}); err != nil {
		return "", fmt.Errorf("render view template %q: %w", table, err)
	}
	return buf.String(), nil
}

func readView(name string) string {
	b, err := viewFS.ReadFile("views/" + name)
	if err != nil {
		panic("missing embedded view " + name + ": " + err.Error())
	}
	return string(b)
}

func joinColumns(cols []string) string {
	quoted := make([]string, len(cols))
	for i, c := range cols {
		quoted[i] = "`" + c + "`"
	}
	return strings.Join(quoted, ", ")
}
