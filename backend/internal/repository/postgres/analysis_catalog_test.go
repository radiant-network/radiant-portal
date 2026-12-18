package postgres

import (
	"testing"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func Test_AnalysisCatalogRepository_UpdateAndDelete_LeaveTheSameCodeOfAnotherTenant(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		const code, other = "ZZ-REPO-ISO", "zz_ac_iso"
		scratchTenant(t, env.Postgres, other)
		defer env.Postgres.Exec("DELETE FROM organization WHERE code = 'ZZ_B_ISO_LAB'")
		defer env.Postgres.Exec("DELETE FROM analysis_catalog WHERE code = ?", code)
		require.NoError(t, env.Postgres.Exec(`INSERT INTO organization (code, name, category_code, tenant_code)
			VALUES ('ZZ_B_ISO_LAB', 'Tenant B lab', 'diagnostic_laboratory', ?)`, other).Error)
		repo := NewAnalysisCatalogRepository(database.PostgresDB{DB: env.Postgres})
		create := func(lab string) types.CreateAnalysisCatalogRequest {
			return types.CreateAnalysisCatalogRequest{Code: code, UpdateAnalysisCatalogRequest: types.UpdateAnalysisCatalogRequest{
				NameEn: "Before", NameFr: "Avant", CaseTypeCode: "germline", DiagnosisLabCodes: []string{lab}}}
		}
		require.NoError(t, repo.CreateAnalysis(t.Context(), "radiant", create("LDM-CHUSJ")))
		require.NoError(t, repo.CreateAnalysis(t.Context(), other, create("ZZ_B_ISO_LAB")))

		require.NoError(t, repo.UpdateAnalysis(t.Context(), "radiant", code, types.UpdateAnalysisCatalogRequest{
			NameEn: "After", NameFr: "Après", CaseTypeCode: "somatic", DiagnosisLabCodes: []string{"LDM-CHUSJ"}}))
		require.NoError(t, repo.DeleteAnalysis(t.Context(), "radiant", code))

		var rows []struct {
			TenantCode string
			NameEn     string
			Labs       int
		}
		require.NoError(t, env.Postgres.Raw(`SELECT ca.tenant_code, ca.name_en,
				(SELECT count(*) FROM analysis_catalog_diagnosis_lab l WHERE l.analysis_catalog_id = ca.id) AS labs
			FROM analysis_catalog ca WHERE ca.code = ?`, code).Scan(&rows).Error)
		assert.Equal(t, []struct {
			TenantCode string
			NameEn     string
			Labs       int
		}{{TenantCode: other, NameEn: "Before", Labs: 1}}, rows)
	})
}
