package starrocks

import (
	"context"
	"fmt"
	"strings"
	"testing"
	"time"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/internal/utils/joins"
	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func buildSNVSQL(db *gorm.DB) string {
	tx := AddImplicitSNVOccurrencesFilters(types.GermlineSNVOccurrenceTable, 1, 5, db, 0)
	tx = JoinSNVOccurrencesWithVariants(types.GermlineSNVOccurrenceTable, tx)
	var dest []map[string]any
	return tx.Find(&dest).Statement.SQL.String()
}

func Test_SingleRowLookup_BoundTenant_NoBrokenImplicitOrderBy(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		ctx := types.ContextWithTenant(env.Ctx, "tenant1")
		db := env.Starrocks.Session(&gorm.Session{DryRun: true}).WithContext(ctx)
		tx := db.Table(fmt.Sprintf("%s %s", types.VariantTable.TenantQualifiedName(ctx), types.VariantTable.Alias)).
			Where("v.locus_id = ?", -1).
			Select("v.hgvsg")
		var vh types.VariantHeader
		sql := tx.Take(&vh).Statement.SQL.String()

		assert.Contains(t, sql, "tenant1_tenant.snv__variant")
		assert.NotContains(t, sql, "`.`") // the empty table qualifier First()'s ORDER BY produces
	})
}

func Test_SNVOccurrences_TenantIsolation(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		db := env.Starrocks.Session(&gorm.Session{DryRun: true}).
			WithContext(types.ContextWithTenant(env.Ctx, "tenant1"))

		sql := buildSNVSQL(db)

		assert.Contains(t, sql, "tenant1_tenant.germline__snv__occurrence")
		assert.Contains(t, sql, "tenant1_tenant.snv__variant")
		assert.NotContains(t, sql, "tenant2_tenant")
	})
}

func Test_SNVOccurrences_Comphet_Join_TenantIsolation(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		db := env.Starrocks.Session(&gorm.Session{DryRun: true}).
			WithContext(types.ContextWithTenant(env.Ctx, "tenant1"))

		tx := AddImplicitSNVOccurrencesFilters(types.GermlineSNVOccurrenceTable, 1, 5, db, 0)
		tx = JoinSNVOccurrencesWithComphet(types.GermlineSNVOccurrenceTable, 1, 5, 0, tx)
		var dest []map[string]any
		sql := tx.Find(&dest).Statement.SQL.String()

		assert.Contains(t, sql, "tenant1_tenant.germline__snv__comphet")
		assert.NotContains(t, sql, "tenant2_tenant")
	})
}

// The repository tests load their fixtures into a single database and bind no tenant, so they
// all rely on unqualified table names.
func Test_SNVOccurrences_NoTenant_KeepsBareNames(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		db := env.Starrocks.Session(&gorm.Session{DryRun: true}).WithContext(env.Ctx)

		sql := buildSNVSQL(db)

		assert.NotContains(t, sql, "_tenant.")
		assert.NotContains(t, sql, "radiant.")
		assert.Contains(t, sql, "germline__snv__occurrence")
		assert.Contains(t, sql, "snv__variant")
	})
}

// snv__variant is per-tenant while snv__consequence stays the full annotated catalog in the
// shared base DB, so GetVariantOverview is now a two-database join in a single statement.
// Execute it, not just DryRun it — rendering the qualified names proves nothing about
// StarRocks resolving a cross-database join.
func Test_VariantOverview_CrossDatabaseJoin_Executes(t *testing.T) {
	// Need must match Test_SNVOccurrences_TenantIsolation_Executes exactly: the multi-tenant
	// loader caches per (folder, tenants, keyColumns) but the databases it builds are globally
	// named, so a Need that differs in any of those recreates radiant/<code>_tenant underneath
	// the other test. Offsetting seq_id leaves snv__variant untouched (it is keyed on locus_id
	// and has no seq_id), so both tenants hold the same loci — which is what this test needs,
	// since offsetting locus_id would put tenant2's variants at loci the shared consequence
	// catalog lacks and invert the real superset/subset relationship.
	testutils.RunTest(t, testutils.Need{
		Starrocks:        "simple",
		Tenants:          []string{"tenant1", "tenant2"},
		TenantKeyColumns: []string{"seq_id"},
	},
		func(t *testing.T, env *testutils.Env) {
			ctx := env.TenantCtx("tenant1")

			var dest []map[string]any
			sql := env.Starrocks.Session(&gorm.Session{DryRun: true}).WithContext(ctx).
				Table(fmt.Sprintf("%s %s", types.VariantTable.TenantQualifiedName(ctx), types.VariantTable.Alias)).
				Joins(fmt.Sprintf("JOIN %s c ON v.locus_id=c.locus_id", types.ConsequenceTable.TenantQualifiedName(ctx))).
				Select("v.locus, c.sift_pred").
				Find(&dest).Statement.SQL.String()
			assert.Contains(t, sql, "tenant1_tenant.snv__variant")
			assert.Contains(t, sql, "radiant.snv__consequence")

			repo := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks})
			overview, err := repo.GetVariantOverview(ctx, 1000)
			require.NoError(t, err)
			require.NotNil(t, overview)

			assert.Equal(t, "locus1", overview.Locus) // v, from tenant1_tenant
			assert.Equal(t, "T", overview.SiftPred)   // c, from the shared base DB
		})
}

func runGermlineSNVJoin(t *testing.T, db *gorm.DB, seqID int) []map[string]any {
	t.Helper()
	tx := AddImplicitSNVOccurrencesFilters(types.GermlineSNVOccurrenceTable, seqID, 5, db, 1)
	tx = JoinSNVOccurrencesWithVariants(types.GermlineSNVOccurrenceTable, tx)
	var dest []map[string]any
	if err := tx.Select("g_snv_o.seq_id, g_snv_o.locus_id, v.hgvsg").Find(&dest).Error; err != nil {
		t.Fatalf("query germline SNV occurrences (seq_id=%d): %v", seqID, err)
	}
	return dest
}

func Test_SNVOccurrences_TenantIsolation_Executes(t *testing.T) {
	testutils.RunTest(t, testutils.Need{
		Starrocks:        "simple",
		Tenants:          []string{"tenant1", "tenant2"},
		TenantKeyColumns: []string{"seq_id"}, // offset only seq_id; the query still filters task_id=5
	},
		func(t *testing.T, env *testutils.Env) {
			t1 := env.Starrocks.Session(&gorm.Session{}).WithContext(env.TenantCtx("tenant1"))
			t2 := env.Starrocks.Session(&gorm.Session{}).WithContext(env.TenantCtx("tenant2"))

			// tenant1's seq_id=1 rows live only in tenant1_tenant.
			assert.NotEmpty(t, runGermlineSNVJoin(t, t1, 1),
				"tenant1 must see its own seq_id=1 rows")
			assert.Empty(t, runGermlineSNVJoin(t, t2, 1),
				"tenant2 must NOT see tenant1's seq_id=1 rows")

			// tenant2's rows are offset and live only in tenant2_tenant.
			offsetSeqID := 1 + testutils.TenantKeyOffset
			assert.NotEmpty(t, runGermlineSNVJoin(t, t2, offsetSeqID),
				"tenant2 must see its own offset rows")
			assert.Empty(t, runGermlineSNVJoin(t, t1, offsetSeqID),
				"tenant1 must NOT see tenant2's offset rows")
		})
}

func Test_CNVGenesOverlapSQL_Reads_Only_The_Bound_Tenant_Gene_Panel_MV(t *testing.T) {
	t.Parallel()
	sql := cnvGenesOverlapSQL(types.ContextWithTenant(context.Background(), "tenant1"))

	assert.Contains(t, sql, "tenant1_tenant.gene_panel_mv")
	assert.Equal(t, 1, strings.Count(sql, "gene_panel_mv"), "the MV must be read once, through the tenant database")
	assert.Contains(t, sql, "JOIN tenant1_tenant.panel panel", "the panel names must come from the tenant's own panels")
}

func Test_CNVGenesOverlapSQL_BoundTenant_Reads_The_Shared_Reference_Transcript(t *testing.T) {
	t.Parallel()
	sql := cnvGenesOverlapSQL(types.ContextWithTenant(context.Background(), "tenant1"))

	assert.Contains(t, sql, "radiant.gene_reference_transcript rt")
	assert.NotContains(t, sql, "tenant1_tenant.gene_reference_transcript")
}

func Test_CaseWithProbandSample_BoundTenant_QualifiesSubqueryTables(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		ctx := types.ContextWithTenant(env.Ctx, "tenant1")
		db := env.Starrocks.Session(&gorm.Session{DryRun: true}).WithContext(ctx)
		tx := db.Table(fmt.Sprintf("%s %s", types.CaseTable.TenantQualifiedName(ctx), types.CaseTable.Alias))
		tx = joins.Starrocks().CaseWithProbandSample(tx)
		var dest []map[string]any
		sql := tx.Find(&dest).Statement.SQL.String()

		assert.Contains(t, sql, "tenant1_tenant.case_has_sequencing_experiment chseq")
		assert.Contains(t, sql, "tenant1_tenant.sequencing_experiment s")
		assert.Contains(t, sql, "tenant1_tenant.sample spl")
		assert.NotContains(t, sql, "radiant_jdbc")
	})
}

func Test_CaseWithRuns_BoundTenant_QualifiesSubqueryTables(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		ctx := types.ContextWithTenant(env.Ctx, "tenant1")
		db := env.Starrocks.Session(&gorm.Session{DryRun: true}).WithContext(ctx)
		tx := db.Table(fmt.Sprintf("%s %s", types.CaseTable.TenantQualifiedName(ctx), types.CaseTable.Alias))
		tx = joins.Starrocks().CaseWithRuns(tx)
		var dest []map[string]any
		sql := tx.Find(&dest).Statement.SQL.String()

		assert.Contains(t, sql, "tenant1_tenant.cases c")
		assert.Contains(t, sql, "tenant1_tenant.case_has_sequencing_experiment chseq")
		assert.Contains(t, sql, "tenant1_tenant.sequencing_experiment s")
		assert.Contains(t, sql, "tenant1_tenant.sample spl")
		assert.NotContains(t, sql, "radiant_jdbc")
	})
}

type sqlCapture struct {
	logger.Interface
	statements []string
}

func (c *sqlCapture) LogMode(logger.LogLevel) logger.Interface { return c }

func (c *sqlCapture) Trace(_ context.Context, _ time.Time, fc func() (string, int64), _ error) {
	sql, _ := fc()
	c.statements = append(c.statements, sql)
}

// The multi-tenant loader builds no federated view, so the list query fails on the first one it reads;
// the SQL it sent still shows which interpretation table the counts join reads.
func capturedSNVListSQL(t *testing.T, env *testutils.Env, list func(db *gorm.DB) error) string {
	t.Helper()
	capture := &sqlCapture{Interface: logger.Discard}
	_ = list(env.Starrocks.Session(&gorm.Session{Logger: capture}))
	for i := len(capture.statements) - 1; i >= 0; i-- {
		if strings.Contains(capture.statements[i], "AS interpretation_classification_counts") {
			return capture.statements[i]
		}
	}
	require.FailNow(t, "no list statement captured", capture.statements)
	return ""
}

func Test_Germline_SNV_GetOccurrences_Interpretation_Counts_Read_Only_The_Bound_Tenant(t *testing.T) {
	// Need must match Test_SNVOccurrences_TenantIsolation_Executes exactly (see Test_VariantOverview_CrossDatabaseJoin_Executes).
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Tenants: []string{"tenant1", "tenant2"}, TenantKeyColumns: []string{"seq_id"}}, func(t *testing.T, env *testutils.Env) {
		query, err := types.NewOccurrenceListQueryFromSqon(GermlineSNVQueryConfigForTest, allGermlineSNVFields, nil, nil, nil)
		require.NoError(t, err)

		sql := capturedSNVListSQL(t, env, func(db *gorm.DB) error {
			_, err := NewGermlineSNVOccurrencesRepository(database.StarrocksDB{DB: db}).GetOccurrences(env.TenantCtx("tenant1"), 1, 1, 5, query)
			return err
		})

		assert.Contains(t, sql, "FROM tenant1_tenant.interpretation_germline WHERE locus_id IN (")
		assert.NotContains(t, sql, "radiant_jdbc.public.interpretation_germline")
		assert.NotContains(t, sql, "tenant2_tenant")
	})
}

func Test_Somatic_SNV_GetOccurrences_Interpretation_Counts_Read_Only_The_Bound_Tenant(t *testing.T) {
	// Need must match Test_SNVOccurrences_TenantIsolation_Executes exactly (see Test_VariantOverview_CrossDatabaseJoin_Executes).
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Tenants: []string{"tenant1", "tenant2"}, TenantKeyColumns: []string{"seq_id"}}, func(t *testing.T, env *testutils.Env) {
		query, err := types.NewOccurrenceListQueryFromSqon(SomaticSNVQueryConfigForTest, allSomaticSNVFields, nil, nil, nil)
		require.NoError(t, err)

		sql := capturedSNVListSQL(t, env, func(db *gorm.DB) error {
			_, err := NewSomaticSNVOccurrencesRepository(database.StarrocksDB{DB: db}).GetOccurrences(env.TenantCtx("tenant1"), 2, 74, 74, query)
			return err
		})

		assert.Contains(t, sql, "FROM tenant1_tenant.interpretation_somatic WHERE locus_id IN (")
		assert.NotContains(t, sql, "radiant_jdbc.public.interpretation_somatic")
		assert.NotContains(t, sql, "tenant2_tenant")
	})
}
