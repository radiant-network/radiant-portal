package postgres

import (
	"fmt"
	"testing"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/internal/utils"
	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
)

func Test_GetFamilyById_OK(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewFamilyRepository(database.PostgresDB{DB: env.Postgres})
		result, err := repo.GetFamilyById(t.Context(), 1)

		expected := &types.Family{
			ID:                        1,
			CaseID:                    1,
			FamilyMemberID:            utils.IntPtr(1),
			RelationshipToProbandCode: "mother",
			AffectedStatusCode:        "affected",
			TenantCode:                types.DefaultTenantCode,
		}

		assert.NoError(t, err)
		assert.Equal(t, expected, result)
	})
}

func Test_GetFamilyById_NotFound(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewFamilyRepository(database.PostgresDB{DB: env.Postgres})
		result, err := repo.GetFamilyById(t.Context(), 9999)
		assert.NoError(t, err)
		assert.Nil(t, result)
	})
}

func Test_CreateFamily_OK(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		newFamily := &types.Family{
			ID:                        999,
			CaseID:                    1,
			FamilyMemberID:            utils.IntPtr(1),
			RelationshipToProbandCode: "mother",
			AffectedStatusCode:        "affected",
			TenantCode:                types.DefaultTenantCode,
		}

		repo := NewFamilyRepository(database.PostgresDB{DB: env.Postgres})
		err := repo.CreateFamily(t.Context(), newFamily)
		assert.NoError(t, err)

		result, err := repo.GetFamilyById(t.Context(), 999)
		assert.NoError(t, err)
		assert.Equal(t, newFamily, result)

		env.Postgres.Exec("DELETE FROM family WHERE id=999")
	})
}

func Test_CreateFamily_NilError(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewFamilyRepository(database.PostgresDB{DB: env.Postgres})
		err := repo.CreateFamily(t.Context(), nil)
		assert.ErrorIs(t, err, ErrNilRecord)
	})
}

// The subject guard rejects before any SQL runs, so these need no write.
func Test_CreateFamily_RejectsBothSubjectsSet(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewFamilyRepository(database.PostgresDB{DB: env.Postgres})
		err := repo.CreateFamily(t.Context(), &Family{
			CaseID:                    1,
			FamilyMemberID:            utils.IntPtr(1),
			FetusID:                   utils.IntPtr(1),
			RelationshipToProbandCode: "proband",
			AffectedStatusCode:        "affected",
			TenantCode:                "radiant",
		})
		assert.ErrorIs(t, err, ErrInvalidSubject)
	})
}

func Test_CreateFamily_RejectsNoSubjectSet(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewFamilyRepository(database.PostgresDB{DB: env.Postgres})
		err := repo.CreateFamily(t.Context(), &Family{
			CaseID:                    1,
			RelationshipToProbandCode: "proband",
			AffectedStatusCode:        "affected",
			TenantCode:                "radiant",
		})
		assert.ErrorIs(t, err, ErrInvalidSubject)
	})
}

func Test_DeleteFamilyByCaseID_OK(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		db := env.Postgres
		repo := NewFamilyRepository(database.PostgresDB{DB: db})

		// Two dedicated cases so the delete-by-case-id can be asserted not to touch the other one.
		createTestCase(t, db, 100013)
		createTestCase(t, db, 100014)

		db.Exec(`INSERT INTO family (id, case_id, family_member_id, relationship_to_proband_code, affected_status_code, tenant_code) VALUES (100011, 100013, 1, 'proband', 'affected', 'radiant')`)
		db.Exec(`INSERT INTO family (id, case_id, family_member_id, relationship_to_proband_code, affected_status_code, tenant_code) VALUES (100012, 100014, 1, 'mother', 'non_affected', 'radiant')`)
		t.Cleanup(func() {
			db.Exec("DELETE FROM family WHERE id IN (100011, 100012)")
		})

		err := repo.DeleteFamilyByCaseID(t.Context(), 100013)
		assert.NoError(t, err)

		deleted, err := repo.GetFamilyById(t.Context(), 100011)
		assert.NoError(t, err)
		assert.Nil(t, deleted)

		untouched, err := repo.GetFamilyById(t.Context(), 100012)
		assert.NoError(t, err)
		assert.NotNil(t, untouched)
	})
}

func seedIsSequencedPatient(t *testing.T, db *gorm.DB, id int) {
	t.Helper()
	require.NoError(t, db.Exec(`
		WITH person AS (INSERT INTO person (id, tenant_code, sex_code) VALUES (?, 'radiant', 'female'))
		INSERT INTO patient (id, organization_code, tenant_code, life_status_code, submitter_patient_id, submitter_patient_id_type, person_id)
		VALUES (?, 'CQGC', 'radiant', 'alive', ?, 'MR', ?)
	`, id, id, fmt.Sprintf("P-IS-SEQUENCED-%d", id), id).Error)
	t.Cleanup(func() {
		db.Exec("DELETE FROM patient WHERE id = ?", id)
		db.Exec("DELETE FROM person WHERE id = ?", id)
	})
}

func seedIsSequencedCase(t *testing.T, db *gorm.DB, id, probandID int, category string) {
	t.Helper()
	orgCode := "CQGC"
	require.NoError(t, NewCasesRepository(database.PostgresDB{DB: db}).CreateCase(t.Context(), &types.Case{
		ID:                       id,
		ProbandID:                probandID,
		StatusCode:               "in_progress",
		AnalysisCatalogID:        1,
		CaseTypeCode:             "germline",
		CaseCategoryCode:         category,
		OrderingOrganizationCode: &orgCode,
		DiagnosisLabCode:         &orgCode,
		TenantCode:               types.DefaultTenantCode,
	}))
	t.Cleanup(func() {
		db.Exec("DELETE FROM case_has_sequencing_experiment WHERE case_id = ?", id)
		db.Exec("DELETE FROM family WHERE case_id = ?", id)
		db.Exec("DELETE FROM cases WHERE id = ?", id)
	})
}

func seedIsSequencedMember(t *testing.T, db *gorm.DB, id, caseID, patientID int, relationship string) {
	t.Helper()
	require.NoError(t, db.Exec(`
		INSERT INTO family (id, case_id, family_member_id, relationship_to_proband_code, affected_status_code, tenant_code)
		VALUES (?, ?, ?, ?, 'affected', 'radiant')
	`, id, caseID, patientID, relationship).Error)
}

func seedIsSequencedFetus(t *testing.T, db *gorm.DB, id, caseID, motherID int) {
	t.Helper()
	require.NoError(t, db.Exec(`
		INSERT INTO fetus (id, submitter_fetus_id, mother_id, organization_code, life_status_code, sex_code, tenant_code)
		VALUES (?, ?, ?, 'CQGC', 'alive', 'unknown', 'radiant')
	`, id, fmt.Sprintf("F-IS-SEQUENCED-%d", id), motherID).Error)
	require.NoError(t, db.Exec(`
		INSERT INTO family (id, case_id, fetus_id, relationship_to_proband_code, affected_status_code, tenant_code)
		VALUES (?, ?, ?, 'fetus', 'affected', 'radiant')
	`, id, caseID, id).Error)
	t.Cleanup(func() {
		db.Exec("DELETE FROM family WHERE fetus_id = ?", id)
		db.Exec("DELETE FROM fetus WHERE id = ?", id)
	})
}

// seedAttachedSequencing attaches to the case a sequencing of a sample drawn from patientID, of the
// fetus fetusID when it is set.
func seedAttachedSequencing(t *testing.T, db *gorm.DB, id, caseID, patientID int, fetusID *int) {
	t.Helper()
	require.NoError(t, db.Exec(`
		INSERT INTO sample (id, type_code, histology_code, submitter_sample_id, patient_id, fetus_id, organization_code, tenant_code)
		VALUES (?, 'blood', 'normal', ?, ?, ?, 'CQGC', 'radiant')
	`, id, fmt.Sprintf("S-IS-SEQUENCED-%d", id), patientID, fetusID).Error)
	require.NoError(t, db.Exec(`
		INSERT INTO sequencing_experiment (id, sample_id, status_code, aliquot, sequencing_lab_code, tenant_code, experimental_strategy_code, sequencing_read_technology_code, platform_code, created_on, updated_on)
		VALUES (?, ?, 'completed', ?, 'CQGC', 'radiant', 'wgs', 'short_read', 'illumina', now(), now())
	`, id, id, fmt.Sprintf("A-IS-SEQUENCED-%d", id)).Error)
	require.NoError(t, db.Exec(`INSERT INTO case_has_sequencing_experiment (case_id, sequencing_experiment_id) VALUES (?, ?)`, caseID, id).Error)
	t.Cleanup(func() {
		db.Exec("DELETE FROM case_has_sequencing_experiment WHERE sequencing_experiment_id = ?", id)
		db.Exec("DELETE FROM sequencing_experiment WHERE id = ?", id)
		db.Exec("DELETE FROM sample WHERE id = ?", id)
	})
}

func isSequencedByFamilyID(t *testing.T, db *gorm.DB, caseID int) map[int]bool {
	t.Helper()
	var rows []Family
	require.NoError(t, db.Where("case_id = ?", caseID).Find(&rows).Error)
	got := map[int]bool{}
	for _, r := range rows {
		got[r.ID] = r.IsSequenced
	}
	return got
}

func Test_RefreshIsSequenced_PostnatalCase_ProbandAndSequencedRelatives(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		db := env.Postgres
		proband, mother, father := 711, 712, 713
		for _, id := range []int{proband, mother, father} {
			seedIsSequencedPatient(t, db, id)
		}
		seedIsSequencedCase(t, db, 711, proband, "postnatal")
		seedIsSequencedMember(t, db, 711, 711, proband, "proband")
		seedIsSequencedMember(t, db, 712, 711, mother, "mother")
		seedIsSequencedMember(t, db, 713, 711, father, "father")
		seedAttachedSequencing(t, db, 713, 711, father, nil)

		repo := NewFamilyRepository(database.PostgresDB{DB: db})
		require.NoError(t, repo.RefreshIsSequenced(t.Context(), 711))

		assert.Equal(t, map[int]bool{711: true, 712: false, 713: true}, isSequencedByFamilyID(t, db, 711))
	})
}

func Test_RefreshIsSequenced_PrenatalCase_FetalSampleMarksTheFetusNotTheMother(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		db := env.Postgres
		mother := 721
		seedIsSequencedPatient(t, db, mother)
		seedIsSequencedCase(t, db, 721, mother, "prenatal")
		seedIsSequencedMember(t, db, 721, 721, mother, "proband")
		twinA, twinB := 722, 723
		seedIsSequencedFetus(t, db, twinA, 721, mother)
		seedIsSequencedFetus(t, db, twinB, 721, mother)
		seedAttachedSequencing(t, db, 722, 721, mother, utils.IntPtr(twinA))

		repo := NewFamilyRepository(database.PostgresDB{DB: db})
		require.NoError(t, repo.RefreshIsSequenced(t.Context(), 721))

		assert.Equal(t, map[int]bool{721: false, twinA: true, twinB: true}, isSequencedByFamilyID(t, db, 721))
	})
}

func Test_RefreshIsSequenced_PrenatalCase_MotherWithHerOwnSample(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		db := env.Postgres
		mother := 731
		seedIsSequencedPatient(t, db, mother)
		seedIsSequencedCase(t, db, 731, mother, "prenatal")
		seedIsSequencedMember(t, db, 731, 731, mother, "proband")
		seedIsSequencedFetus(t, db, 732, 731, mother)
		seedAttachedSequencing(t, db, 731, 731, mother, nil)

		repo := NewFamilyRepository(database.PostgresDB{DB: db})
		require.NoError(t, repo.RefreshIsSequenced(t.Context(), 731))

		assert.Equal(t, map[int]bool{731: true, 732: true}, isSequencedByFamilyID(t, db, 731))
	})
}

func Test_RefreshIsSequenced_LeavesTheOtherCasesAlone(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		db := env.Postgres
		proband := 741
		seedIsSequencedPatient(t, db, proband)
		seedIsSequencedCase(t, db, 741, proband, "postnatal")
		seedIsSequencedCase(t, db, 742, proband, "postnatal")
		seedIsSequencedMember(t, db, 741, 741, proband, "proband")
		seedIsSequencedMember(t, db, 742, 742, proband, "proband")

		repo := NewFamilyRepository(database.PostgresDB{DB: db})
		require.NoError(t, repo.RefreshIsSequenced(t.Context(), 741))

		assert.Equal(t, map[int]bool{741: true}, isSequencedByFamilyID(t, db, 741))
		assert.Equal(t, map[int]bool{742: false}, isSequencedByFamilyID(t, db, 742))
	})
}

// The migration backfills every case with a NULL case id; the seed rows it also sets are put back.
func Test_RefreshFamilyIsSequenced_NullCaseID_RefreshesEveryCase(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		db := env.Postgres
		t.Cleanup(func() { db.Exec("UPDATE family SET is_sequenced = false") })
		proband := 751
		seedIsSequencedPatient(t, db, proband)
		seedIsSequencedCase(t, db, 751, proband, "postnatal")
		seedIsSequencedCase(t, db, 752, proband, "postnatal")
		seedIsSequencedMember(t, db, 751, 751, proband, "proband")
		seedIsSequencedMember(t, db, 752, 752, proband, "proband")

		require.NoError(t, db.Exec("SELECT public.refresh_family_is_sequenced(NULL)").Error)

		assert.Equal(t, map[int]bool{751: true}, isSequencedByFamilyID(t, db, 751))
		assert.Equal(t, map[int]bool{752: true}, isSequencedByFamilyID(t, db, 752))
	})
}
