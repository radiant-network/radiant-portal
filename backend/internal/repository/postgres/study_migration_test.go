package postgres

import (
	"fmt"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func Test_StudyMigration_RefusesDuplicateSubmitterCaseIdsThenRenamesKeepingRows(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		// The version before 000056.
		db := testutils.PostgresMigratedTo(t, fmt.Sprintf("study_migration_%d", time.Now().UnixNano()), 55)
		migration, err := os.ReadFile(filepath.Join(testutils.ModuleRoot(), "scripts", "init-sql", "migrations", "000056_rename_project_to_study.up.sql"))
		require.NoError(t, err)

		require.NoError(t, db.Exec(`
			INSERT INTO organization (code, name, category_code, tenant_code) VALUES ('LAB', 'Lab', 'diagnostic_laboratory', 'radiant');
			INSERT INTO analysis_catalog (id, code, name_en, tenant_code) VALUES (900, 'MIG', 'Migration Analysis', 'radiant');
			INSERT INTO person (id, tenant_code, sex_code) VALUES (1, 'radiant', 'male');
			INSERT INTO patient (id, person_id, organization_code, tenant_code, life_status_code, submitter_patient_id, submitter_patient_id_type)
			VALUES (1, 1, 'LAB', 'radiant', 'alive', 'P1', 'mrn');
			INSERT INTO project (id, code, name, tenant_code) VALUES (1, 'N1', 'NeuroDev Phase I', 'radiant'), (2, 'N2', 'NeuroDev Phase II', 'radiant');
			INSERT INTO cases (id, proband_id, project_id, analysis_catalog_id, status_code, diagnosis_lab_code, tenant_code, created_on, updated_on, priority_code, case_type_code, case_category_code, ordering_organization_code, submitter_case_id)
			VALUES (1, 1, 1, 900, 'in_progress', 'LAB', 'radiant', now(), now(), 'routine', 'germline', 'postnatal', 'LAB', 'C1'),
			       (2, 1, 2, 900, 'in_progress', 'LAB', 'radiant', now(), now(), 'routine', 'germline', 'postnatal', 'LAB', 'C1');
			INSERT INTO user_preference (user_id, key, content) VALUES
			    ('u1', 'data-table-case-exploration', '{"columnOrder": ["case_id", "project_code", "project_name"], "columnVisibility": {"project_code": true, "project_code_x": true}}'),
			    ('u1', 'table_other', '{"columnOrder": ["project_code"]}'),
			    ('u1', 'data-table-project_tab', '{"columnOrder": ["split_name"]}');
		`).Error)

		err = db.Exec(string(migration)).Error
		require.Error(t, err)
		assert.Contains(t, err.Error(), "submitter_case_id held by more than one case of a tenant (tenant/submitter_case_id): radiant/C1")
		var projectTable, studyTable bool
		require.NoError(t, db.Raw("SELECT to_regclass('public.project') IS NOT NULL").Scan(&projectTable).Error)
		require.NoError(t, db.Raw("SELECT to_regclass('public.study') IS NOT NULL").Scan(&studyTable).Error)
		assert.True(t, projectTable, "a refused migration changes nothing")
		assert.False(t, studyTable, "a refused migration changes nothing")

		require.NoError(t, db.Exec("DELETE FROM cases WHERE id = 2").Error)
		require.NoError(t, db.Exec(string(migration)).Error)

		var studyCodes []string
		require.NoError(t, db.Raw("SELECT code FROM study ORDER BY id").Scan(&studyCodes).Error)
		assert.Equal(t, []string{"N1", "N2"}, studyCodes)
		var studyID int
		require.NoError(t, db.Raw("SELECT study_id FROM cases WHERE id = 1").Scan(&studyID).Error)
		assert.Equal(t, 1, studyID)

		var projectNames []string
		require.NoError(t, db.Raw(`
			SELECT relname FROM pg_class WHERE relname LIKE '%project%'
			-- Postgres 18 names the NOT NULL constraints after the table at creation; older servers have none.
			UNION ALL SELECT conname FROM pg_constraint WHERE conname LIKE '%project%' AND contype <> 'n'
			UNION ALL SELECT attname FROM pg_attribute WHERE attrelid = 'public.cases'::regclass AND attname LIKE '%project%'`).Scan(&projectNames).Error)
		assert.Empty(t, projectNames, "every object of the project table is renamed")
		var studyObjects int
		require.NoError(t, db.Raw(`
			SELECT count(*) FROM pg_constraint WHERE conname IN
			('study_pkey', 'study_code_key', 'study_id_tenant_key', 'study_tenant_code_fkey', 'case_study_id_fkey', 'cases_study_tenant_fkey')`).Scan(&studyObjects).Error)
		assert.Equal(t, 6, studyObjects)
		require.NoError(t, db.Raw(`
			SELECT count(*) FROM pg_class WHERE relname IN ('study_id_seq', 'study_code_ci_key', 'ix_study_tenant_code', 'idx_case_study_id')`).Scan(&studyObjects).Error)
		assert.Equal(t, 4, studyObjects)

		require.NoError(t, db.Exec(`
			INSERT INTO cases (id, proband_id, analysis_catalog_id, status_code, diagnosis_lab_code, tenant_code, created_on, updated_on, priority_code, case_type_code, case_category_code, ordering_organization_code, submitter_case_id)
			VALUES (3, 1, 900, 'in_progress', 'LAB', 'radiant', now(), now(), 'routine', 'germline', 'postnatal', 'LAB', 'C3')`).Error, "a case may have no study")
		err = db.Exec(`
			INSERT INTO cases (id, proband_id, study_id, analysis_catalog_id, status_code, diagnosis_lab_code, tenant_code, created_on, updated_on, priority_code, case_type_code, case_category_code, ordering_organization_code, submitter_case_id)
			VALUES (4, 1, 2, 900, 'in_progress', 'LAB', 'radiant', now(), now(), 'routine', 'germline', 'postnatal', 'LAB', 'C1')`).Error
		require.Error(t, err, "a submitter_case_id is unique in the tenant, whatever the study")
		assert.Contains(t, err.Error(), "uc_cases_submitter_case_id_filtered")

		var caseTable, otherTable string
		require.NoError(t, db.Raw("SELECT content::text FROM user_preference WHERE key = 'data-table-case-exploration'").Scan(&caseTable).Error)
		require.NoError(t, db.Raw("SELECT content::text FROM user_preference WHERE key = 'table_other'").Scan(&otherTable).Error)
		assert.JSONEq(t, `{"columnOrder": ["case_id", "study_code", "study_name"], "columnVisibility": {"study_code": true, "project_code_x": true}}`, caseTable)
		assert.JSONEq(t, `{"columnOrder": ["project_code"]}`, otherTable)
		var studyTabKeys []string
		require.NoError(t, db.Raw("SELECT key FROM user_preference WHERE key LIKE 'data-table-%_tab'").Scan(&studyTabKeys).Error)
		assert.Equal(t, []string{"data-table-study_tab"}, studyTabKeys, "the my network study tab keeps its saved columns")
	})
}
