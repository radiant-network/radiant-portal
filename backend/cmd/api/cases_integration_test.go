package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/repository/postgres"
	"github.com/radiant-network/radiant-api/internal/repository/starrocks"
	"github.com/radiant-network/radiant-api/internal/server"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func assertSearchCasesHandler(t *testing.T, data string, body string, expected string) {
	testutils.RunTest(t, testutils.Need{Starrocks: data, Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := starrocks.NewCasesRepository(database.StarrocksDB{DB: env.Starrocks})
		assignmentsRepo := postgres.NewCaseAssignmentsRepository(database.PostgresDB{DB: env.Postgres})
		router := tenantRouter()
		router.POST("/:tenant/cases/search", server.SearchCasesHandler(repo, assignmentsRepo))

		req, _ := http.NewRequest("POST", "/radiant/cases/search", bytes.NewBuffer([]byte(body)))
		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusOK, w.Code)
		assert.JSONEq(t, expected, w.Body.String())
	})
}

// Seeded cases 1 and 2 (test/data/clinical/03_cases.sql) and the group written here are both read
// through the federation, so the group scopes the search to exactly those two.
func Test_SearchCasesHandler_WithCaseGroup_ScopesToGroup(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		trackCaseGroup(t, env, "it_search_cg")
		pg := database.PostgresDB{DB: env.Postgres}
		_, _, err := postgres.NewCaseGroupsRepository(pg).UpsertCaseGroup(t.Context(), "radiant", "it_search_cg", []int{2, 1}, "it")
		require.NoError(t, err)
		router := tenantRouter()
		router.POST("/:tenant/cases/search", server.SearchCasesHandler(starrocks.NewCasesRepository(database.StarrocksDB{DB: env.Starrocks}), postgres.NewCaseAssignmentsRepository(pg)))

		w := serve(router, "POST", "/radiant/cases/search", `{"search_criteria":[{"field":"case_group","operator":"in","value":["it_search_cg"]}], "sort":[{"field":"case_id","order":"asc"}]}`)

		require.Equal(t, http.StatusOK, w.Code, w.Body.String())
		var resp types.CasesSearchResponse
		require.NoError(t, json.Unmarshal(w.Body.Bytes(), &resp))
		assert.Equal(t, int64(2), resp.Count)
		ids := make([]int, 0, len(resp.List))
		for _, c := range resp.List {
			ids = append(ids, c.CaseID)
		}
		assert.Equal(t, []int{1, 2}, ids)
	})
}

func Test_SearchCasesHandler_WithUnknownCaseGroup_EmptyPage(t *testing.T) {
	expected := `{"list": [], "count": 0}`
	body := `{"search_criteria":[{"field":"case_group","value":["it_search_cg_missing"]}]}`
	assertSearchCasesHandler(t, "simple", body, expected)
}

func Test_SearchCasesHandler_WithCriteria(t *testing.T) {
	expected := `{"list": [{"analysis_catalog_code":"WGA", "analysis_catalog_name":"Whole Genome Analysis", "case_type":"germline_family", "assignees":[], "case_id":7, "created_on":"2021-09-12T13:08:00Z", "proband_id":20, "submitter_proband_id":"MRN-283792", "proband_submitter_sample_ids":["S14048"], "priority_code":"routine", "study_code":"N2", "study_name":"NeuroDev Phase II", "ordering_organization_code":"CHOP", "ordering_organization_name":"Children Hospital of Philadelphia", "diagnosis_lab_code":"CQGC", "status_code":"revoked", "updated_on":"2021-09-12T13:08:00Z", "has_variants":true}], "count": 1}`
	body := `{
			"additional_fields":[],
			"search_criteria":[{"field": "status_code", "value": ["revoked"]}]
		}`
	assertSearchCasesHandler(t, "simple", body, expected)
}

func Test_SearchCasesHandler_WithAdditionalFields(t *testing.T) {
	expected := `{"list": [{"analysis_catalog_code":"WGA", "analysis_catalog_name":"Whole Genome Analysis", "case_type":"germline_family", "assignees":[], "case_id":7, "created_on":"2021-09-12T13:08:00Z", "organization_code":"CHUSJ", "proband_id":20, "submitter_proband_id":"MRN-283792", "proband_submitter_sample_ids":["S14048"], "run_names":["1635"], "primary_condition_id":"MONDO:0000003", "primary_condition_name":"colorblindness, partial", "priority_code":"routine", "study_code":"N2", "study_name":"NeuroDev Phase II", "ordering_organization_code":"CHOP", "ordering_organization_name":"Children Hospital of Philadelphia", "diagnosis_lab_code":"CQGC", "status_code":"revoked", "updated_on":"2021-09-12T13:08:00Z", "has_variants":true}], "count": 1}`
	body := `{
			"additional_fields":["primary_condition_id", "primary_condition_name", "organization_code", "run_names"],
			"search_criteria":[{"field": "status_code", "value": ["revoked"]}]
		}`
	assertSearchCasesHandler(t, "simple", body, expected)
}

func Test_SearchCasesHandler_WithSortAndLimit(t *testing.T) {
	// case_id 74/73 (CLIN-6117 prenatal fixtures) now sort first here: their mothers (patient
	// 65/64) have the highest proband_id in the fixture set. has_variants is false because no
	// StarRocks staging_sequencing_experiment row backs their (Postgres-only) sequencing
	// experiments. Case 73 (twins) is correctly "germline_family" — a fixed COUNT DISTINCT bug
	// (see SearchCases's distinct_members_count) previously miscounted its 2 fetuses as 0 real
	// members, wrongly leaving it classified as a singleton.
	expected := `{"list": [{"analysis_catalog_code":"WGA", "analysis_catalog_name":"Whole Genome Analysis", "case_type":"germline_family", "assignees":[], "case_id":74, "created_on":"2019-01-03T13:08:00Z", "proband_id":65, "submitter_proband_id":"MRN-283837", "proband_submitter_sample_ids":[], "priority_code":"asap", "study_code":"N1", "study_name":"NeuroDev Phase I", "ordering_organization_code":"CHUSJ", "ordering_organization_name":"Centre hospitalier universitaire Sainte-Justine", "diagnosis_lab_code":"CQGC", "status_code":"in_progress", "updated_on":"2019-01-03T13:08:00Z", "has_variants":false}, {"analysis_catalog_code":"WGA", "analysis_catalog_name":"Whole Genome Analysis", "case_type":"germline_family", "assignees":[], "case_id":73, "created_on":"2019-01-02T13:08:00Z", "proband_id":64, "submitter_proband_id":"MRN-283836", "proband_submitter_sample_ids":[], "priority_code":"asap", "study_code":"N1", "study_name":"NeuroDev Phase I", "ordering_organization_code":"CHUSJ", "ordering_organization_name":"Centre hospitalier universitaire Sainte-Justine", "diagnosis_lab_code":"CQGC", "status_code":"in_progress", "updated_on":"2019-01-02T13:08:00Z", "has_variants":false}], "count": 26}`
	body := `{
			"additional_fields":[],
			"sort":[{"field": "proband_id", "order": "desc"}],
			"limit": 2
		}`
	assertSearchCasesHandler(t, "simple", body, expected)
}

func Test_SearchCasesHandler_RunNamesRequested_CaseWithoutRunOmitsTheKey(t *testing.T) {
	// Cases 74/73 have no proband sequencing with a run: run_names is omitted (omitempty), not an empty array.
	expected := `{"list": [{"analysis_catalog_code":"WGA", "analysis_catalog_name":"Whole Genome Analysis", "case_type":"germline_family", "assignees":[], "case_id":74, "created_on":"2019-01-03T13:08:00Z", "proband_id":65, "submitter_proband_id":"MRN-283837", "proband_submitter_sample_ids":[], "priority_code":"asap", "study_code":"N1", "study_name":"NeuroDev Phase I", "ordering_organization_code":"CHUSJ", "ordering_organization_name":"Centre hospitalier universitaire Sainte-Justine", "diagnosis_lab_code":"CQGC", "status_code":"in_progress", "updated_on":"2019-01-03T13:08:00Z", "has_variants":false}, {"analysis_catalog_code":"WGA", "analysis_catalog_name":"Whole Genome Analysis", "case_type":"germline_family", "assignees":[], "case_id":73, "created_on":"2019-01-02T13:08:00Z", "proband_id":64, "submitter_proband_id":"MRN-283836", "proband_submitter_sample_ids":[], "priority_code":"asap", "study_code":"N1", "study_name":"NeuroDev Phase I", "ordering_organization_code":"CHUSJ", "ordering_organization_name":"Centre hospitalier universitaire Sainte-Justine", "diagnosis_lab_code":"CQGC", "status_code":"in_progress", "updated_on":"2019-01-02T13:08:00Z", "has_variants":false}], "count": 26}`
	body := `{
			"additional_fields":["run_names"],
			"sort":[{"field": "proband_id", "order": "desc"}],
			"limit": 2
		}`
	assertSearchCasesHandler(t, "simple", body, expected)
}

func Test_SearchCasesHandler_WithVariants(t *testing.T) {
	expected := `{"list":[{"assignees":[], "case_id":1,"proband_id":3, "submitter_proband_id":"MRN-283775","proband_submitter_sample_ids":["S13224"],"priority_code":"routine","status_code":"in_progress","analysis_catalog_code":"WGA","analysis_catalog_name":"Whole Genome Analysis","case_type":"germline_family","ordering_organization_code":"CHUSJ","ordering_organization_name":"Centre hospitalier universitaire Sainte-Justine","diagnosis_lab_code":"CQGC","study_code":"N1","study_name":"NeuroDev Phase I","created_on":"2021-09-12T13:08:00Z","updated_on":"2021-09-12T13:08:00Z","has_variants":true},{"assignees":[], "case_id":2, "proband_id":4, "submitter_proband_id":"MRN-283776","proband_submitter_sample_ids":["S13227"],"priority_code":"routine","status_code":"in_progress","analysis_catalog_code":"WGA","analysis_catalog_name":"Whole Genome Analysis","case_type":"germline_family","ordering_organization_code":"CHUSJ","ordering_organization_name":"Centre hospitalier universitaire Sainte-Justine","diagnosis_lab_code":"CQGC","study_code":"N1","study_name":"NeuroDev Phase I", "created_on":"2021-09-12T13:08:00Z","updated_on":"2021-09-12T13:08:00Z","has_variants":false}],"count":26}`
	body := `{
			"additional_fields":[],
			"sort":[{"field": "case_id", "order": "asc"}],
			"limit": 2
		}`
	assertSearchCasesHandler(t, "simple", body, expected)
}

func assertCaseIdsAutoComplete(t *testing.T, data string, prefix string, limit int, expected string) {
	testutils.RunTest(t, testutils.Need{Starrocks: data}, func(t *testing.T, env *testutils.Env) {
		repo := starrocks.NewCasesRepository(database.StarrocksDB{DB: env.Starrocks})
		router := tenantRouter()
		router.GET("/:tenant/cases/autocomplete", server.CasesAutocompleteHandler(repo))

		req, _ := http.NewRequest("GET", fmt.Sprintf("/radiant/cases/autocomplete?prefix=%s&limit=%d", prefix, limit), bytes.NewBuffer([]byte("{}")))
		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusOK, w.Code)
		assert.JSONEq(t, expected, w.Body.String())
	})
}

func Test_CaseIdsAutoComplete(t *testing.T) {
	// The exact matches first, then the types interleaved: run 1617 is the first run, ahead of case 10.
	expected := `[{"type":"case_id", "value":"1"}, {"type":"patient_id", "value":"1"}, {"type":"run_name", "value":"1617"}, {"type":"case_id", "value":"10"}, {"type":"patient_id", "value":"10"}]`
	assertCaseIdsAutoComplete(t, "simple", "1", 5, expected)
}

func Test_CaseIdsAutoComplete_SuggestsSubmitterPatientIdUnderItsFilterField(t *testing.T) {
	expected := `[{"type":"submitter_patient_id", "value":"MRN-283775"}]`
	assertCaseIdsAutoComplete(t, "simple", "mrn-283775", 10, expected)
}

func assertGetCasesFilters(t *testing.T, data string, expected string) {
	// Exclusive: parallel provisioning tests add users to radiant, and the assignee list is asserted exactly.
	testutils.RunTest(t, testutils.Need{Starrocks: data, Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		caseRepo := starrocks.NewCasesRepository(database.StarrocksDB{DB: env.Starrocks})
		caseAssignmentsRepo := postgres.NewCaseAssignmentsRepository(database.PostgresDB{DB: env.Postgres})
		router := tenantRouter()
		router.GET("/:tenant/cases/filters", server.CasesFiltersHandler(caseRepo, caseAssignmentsRepo))

		req, _ := http.NewRequest("GET", "/radiant/cases/filters", bytes.NewBuffer([]byte("{}")))
		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusOK, w.Code)
		assert.JSONEq(t, expected, w.Body.String())
	})
}

func Test_GetCasesFilters(t *testing.T) {
	expected := `{
		"analysis_catalog_code":[
			{"key":"HYPM", "label":"Malignant Hyperthermia"},
			{"key":"IDGD", "label":"Intellectual Deficiency and Global Developmental Delay"},
			{"key":"MYOC", "label":"Congenital Myopathies"},
			{"key":"WGA", "label":"Whole Genome Analysis"}], 
		"diagnosis_lab_code":[
			{"key":"LDM-CHOP", "label":"Molecular Diagnostic Laboratory, CHOP"},
			{"key":"LDM-CHUSJ", "label":"Laboratoire de diagnostic moléculaire, CHU Sainte-Justine"}],
		"priority_code":[
			{"key":"asap", "label":"Asap"},
			{"key":"routine", "label":"Routine"},
			{"key":"stat", "label":"Stat"},
			{"key":"urgent", "label":"Urgent"}], 
		"study_code":[
			{"key":"N1", "label":"NeuroDev Phase I"},
			{"key":"N2", "label":"NeuroDev Phase II"}], 
		"ordering_organization_code":[
			{"key":"CHOP", "label":"Children Hospital of Philadelphia"}, 
			{"key":"CHUSJ", "label":"Centre hospitalier universitaire Sainte-Justine"},
			{"key":"TENANT_B_ORG", "label":"Tenant B Org"},
			{"key":"UCSF", "label":"University of California San-Francisco"}], 
		"status_code":[
			{"key":"completed", "label":"Closed"},
			{"key":"draft", "label":"Draft"},
			{"key":"in_progress", "label":"In Progress"},
			{"key":"in_review", "label":"In Review"},
			{"key":"inconclusive", "label":"Inconclusive"},
			{"key":"processing", "label":"Processing"},
			{"key":"reopened", "label":"Reopened"},
			{"key":"resolved", "label":"Resolved"},
			{"key":"revoked", "label":"Cancelled"},
			{"key":"submitted", "label":"Pending"},
			{"key":"unresolved", "label":"Unresolved"}],
		"life_status_code":[
			{"key":"alive", "label":"Alive"},
			{"key":"deceased", "label":"Deceased"},
			{"key":"unknown", "label":"Unknown"}],
		"case_category_code":[
			{"key":"postnatal", "label":"Postnatal"},
			{"key":"prenatal", "label":"Prenatal"}],
		"panel_code":[
			{"key":"EPILEP", "label":"Epilepsy"},
			{"key":"HEART", "label":"Heart diseases"}],
		"case_type":[
			{"key":"germline"},
			{"key":"germline_family"},
			{"key":"somatic"}],
		"assignee_id":[
			{"user_id":"25286548-fbef-4e93-b3c4-c659e6169396", "first_name":"Alice", "last_name":"Adams", "email":"alice@test.authz"},
			{"user_id":"b6e6d0dd-7aa5-4018-ae03-1f5076801360", "first_name":"Carol", "last_name":"Cohen", "email":"carol@test.authz"},
			{"user_id":"e10fee0b-063b-4dcd-b086-90d1c9eb239d", "first_name":"Dan", "last_name":"Doyle", "email":"dan@test.authz"},
			{"user_id":"6c330322-c746-4436-bb76-efd2cd943686", "first_name":"Pat", "last_name":"Patel", "email":"pat@test.authz"},
			{"user_id":"79a8855e-3782-4dc8-be2a-8afdb34d6359", "first_name":"Wendy", "last_name":"Walsh", "email":"wendy@test.authz"}]
		}`
	assertGetCasesFilters(t, "simple", expected)
}

func getCaseEntityIntegration(t *testing.T, env *testutils.Env, patientViewEnabled bool, caseId string, acceptLanguage string) *httptest.ResponseRecorder {
	t.Helper()
	repo := starrocks.NewCasesRepository(database.StarrocksDB{DB: env.Starrocks}).WithPcxPatientKeys(patientViewEnabled)
	igvRepo := starrocks.NewIGVRepository(database.StarrocksDB{DB: env.Starrocks})
	assignmentsRepo := postgres.NewCaseAssignmentsRepository(database.PostgresDB{DB: env.Postgres})
	router := tenantRouter()
	router.Use(server.Locale())
	router.GET("/:tenant/cases/:case_id", server.CaseEntityHandler(repo, igvRepo, assignmentsRepo))

	req, _ := http.NewRequest("GET", "/radiant/cases/"+caseId, bytes.NewBuffer([]byte("{}")))
	if acceptLanguage != "" {
		req.Header.Set("Accept-Language", acceptLanguage)
	}
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	return w
}

func assertCaseEntityHandler(t *testing.T, data string, caseId int, expected string) {
	testutils.RunTest(t, testutils.Need{Starrocks: data, Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		w := getCaseEntityIntegration(t, env, false, fmt.Sprint(caseId), "")

		assert.Equal(t, http.StatusOK, w.Code)
		assert.JSONEq(t, expected, w.Body.String())
	})
}

// caseMemberPatientKeys keeps only the identity and patient_key of each member, so the assertions stay on the link.
func caseMemberPatientKeys(t *testing.T, body []byte) string {
	t.Helper()
	var entity struct {
		Members []struct {
			PatientID  *int    `json:"patient_id,omitempty"`
			PatientKey *string `json:"patient_key,omitempty"`
		} `json:"members"`
	}
	require.NoError(t, json.Unmarshal(body, &entity))
	members, err := json.Marshal(entity.Members)
	require.NoError(t, err)
	return string(members)
}

func Test_CaseEntityHandler_PatientViewEnabled_MembersInPcxCarryTheirPatientKey(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "pcx_patients", Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		w := getCaseEntityIntegration(t, env, true, "1", "")

		require.Equal(t, http.StatusOK, w.Code)
		assert.JSONEq(t, `[
			{"patient_id": 3, "patient_key": "00000000-0000-4000-8000-000000000001"},
			{"patient_id": 1},
			{"patient_id": 2}
		]`, caseMemberPatientKeys(t, w.Body.Bytes()))
	})
}

func Test_CaseEntityHandler_PatientViewDisabled_NoPatientKeyEvenWithPcxViews(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "pcx_patients", Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		w := getCaseEntityIntegration(t, env, false, "1", "")

		require.Equal(t, http.StatusOK, w.Code)
		assert.JSONEq(t, `[{"patient_id": 3}, {"patient_id": 1}, {"patient_id": 2}]`, caseMemberPatientKeys(t, w.Body.Bytes()))
	})
}

func Test_CaseEntityHandler_PatientViewEnabledWithoutPcxViews_CaseServedWithoutPatientKey(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		w := getCaseEntityIntegration(t, env, true, "1", "")

		require.Equal(t, http.StatusOK, w.Code)
		assert.JSONEq(t, `[{"patient_id": 3}, {"patient_id": 1}, {"patient_id": 2}]`, caseMemberPatientKeys(t, w.Body.Bytes()))
	})
}

// caseMemberLabels keeps only the labels the locale translates, so the assertions stay on them.
func caseMemberLabels(t *testing.T, body []byte) string {
	t.Helper()
	var entity struct {
		Members []struct {
			Ethnicities   json.RawMessage `json:"ethnicities,omitempty"`
			Consanguinity json.RawMessage `json:"consanguinity,omitempty"`
			Exams         []struct {
				ExamCode string `json:"exam_code"`
				Name     string `json:"name"`
			} `json:"exams,omitempty"`
		} `json:"members"`
	}
	require.NoError(t, json.Unmarshal(body, &entity))
	members, err := json.Marshal(entity.Members)
	require.NoError(t, err)
	return string(members)
}

// caseCatalogNames keeps only the analysis catalog and panel names, so the assertions stay on them.
func caseCatalogNames(t *testing.T, body []byte) string {
	t.Helper()
	var entity struct {
		AnalysisCatalogName string `json:"analysis_catalog_name"`
		PanelName           string `json:"panel_name"`
	}
	require.NoError(t, json.Unmarshal(body, &entity))
	names, err := json.Marshal(entity)
	require.NoError(t, err)
	return string(names)
}

func Test_CaseEntityHandler_French_LabelsInFrenchWithEnglishFallback(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		w := getCaseEntityIntegration(t, env, false, "74", "fr")

		require.Equal(t, http.StatusOK, w.Code)
		assert.JSONEq(t, `[
			{
				"ethnicities":[
					{"code":"BLK", "name":"Noir"},
					{"code":"MIX", "name":"Origine mixte"},
					{"code":"NO-FR", "name":"Ancestry without French label"}
				],
				"consanguinity":{"code":"consanguinity", "name":"Consanguinity in family"},
				"exams":[
					{"exam_code":"eeg", "name":"Électroencéphalogramme (EEG)"},
					{"exam_code":"emg", "name":"Électromyographie (EMG)"},
					{"exam_code":"emg", "name":"Électromyographie (EMG)"},
					{"exam_code":"other", "name":"Autre"}
				]
			},
			{},
			{
				"exams":[
					{"exam_code":"eeg", "name":"Électroencéphalogramme (EEG)"},
					{"exam_code":"other", "name":"Autre"}
				]
			}
		]`, caseMemberLabels(t, w.Body.Bytes()))
		assert.JSONEq(t, `{"exam_values":["Anomalie à l'électromyographie", "EMG: myopathic abnormalities"]}`, casePhenotypeNames(t, w.Body.Bytes()))

		withFrench := getCaseEntityIntegration(t, env, false, "1", "fr")
		require.Equal(t, http.StatusOK, withFrench.Code)
		assert.JSONEq(t, `{"analysis_catalog_name":"Analyse du génome entier", "panel_name":"Épilepsie"}`, caseCatalogNames(t, withFrench.Body.Bytes()))
		// Global developmental delay has no French name.
		assert.JSONEq(t, `{"phenotypes":["Autisme", "Global developmental delay"]}`, casePhenotypeNames(t, withFrench.Body.Bytes()))
		withoutFrench := getCaseEntityIntegration(t, env, false, "3", "fr")
		require.Equal(t, http.StatusOK, withoutFrench.Code)
		assert.JSONEq(t, `{"analysis_catalog_name":"Intellectual Deficiency and Global Developmental Delay", "panel_name":"Heart diseases"}`,
			caseCatalogNames(t, withoutFrench.Body.Bytes()))
	})
}

// casePhenotypeNames keeps only the HPO names of the members' phenotypes and HPO-coded exam values.
func casePhenotypeNames(t *testing.T, body []byte) string {
	t.Helper()
	type phenotype struct {
		Name string `json:"name"`
	}
	var entity struct {
		Members []struct {
			ObservedPhenotypes    []phenotype `json:"observed_phenotypes"`
			NonObservedPhenotypes []phenotype `json:"non_observed_phenotypes"`
			Exams                 []struct {
				ValueName string `json:"value_name"`
			} `json:"exams"`
		} `json:"members"`
	}
	require.NoError(t, json.Unmarshal(body, &entity))
	var names struct {
		Phenotypes []string `json:"phenotypes,omitempty"`
		ExamValues []string `json:"exam_values,omitempty"`
	}
	for _, m := range entity.Members {
		for _, p := range append(m.ObservedPhenotypes, m.NonObservedPhenotypes...) {
			if p.Name != "" {
				names.Phenotypes = append(names.Phenotypes, p.Name)
			}
		}
		for _, e := range m.Exams {
			if e.ValueName != "" {
				names.ExamValues = append(names.ExamValues, e.ValueName)
			}
		}
	}
	out, err := json.Marshal(names)
	require.NoError(t, err)
	return string(out)
}

func Test_CaseEntityHandler_PrenatalCaseWithExams(t *testing.T) {
	expected := `{
		"assignees":[], "case_id":74,
		"case_type":"germline_family",
		"diagnosis_hypothesis":"Suspected congenital myotonic dystrophy",
		"analysis_catalog_code":"WGA",
		"analysis_catalog_name":"Whole Genome Analysis",
		"case_category_code":"prenatal",
		"case_category_name":"Prenatal",
		"created_on":"2019-01-03T13:08:00Z",
		"updated_on":"2019-01-03T13:08:00Z",
		"prescriber":"Felix Laflamme",
		"ordering_organization_code":"CHUSJ",
		"ordering_organization_name":"Centre hospitalier universitaire Sainte-Justine",
		"diagnosis_lab_code":"CQGC",
		"diagnosis_lab_name":"Quebec Clinical Genomic Center",
		"priority_code":"asap",
		"status_code":"in_progress",
		"primary_condition_id":"MONDO:0700092",
		"primary_condition_name":"neurodevelopmental disorder",
		"note":"Administrative comment",
		"study_code":"N1",
		"study_name":"NeuroDev Phase I",
		"panel_code":"EPILEP",
		"panel_name":"Epilepsy",
		"sequencing_experiments":[
			{"seq_id":77, "patient_id":65, "fetus_id":4, "relationship_to_proband":"fetus", "sample_id":129, "sample_submitter_id":"S-PRENAT-74", "sample_type_code":"dna", "affected_status_code":"unknown", "histology_code":"normal", "experimental_strategy_code":"wxs", "status_code":"completed", "updated_on":"2026-04-03T13:08:00Z", "has_variants":false, "has_snv":false, "has_cnv":false}
		],
		"members":[
			{
				"relationship_to_proband":"proband",
				"affected_status_code":"affected",
				"patient_id":65,
				"first_name":"Léa",
				"last_name":"Bernier",
				"date_of_birth":"1990-06-15T00:00:00Z",
				"life_status_code":"alive",
				"sex_code":"female",
				"submitter_patient_id":"MRN-283837",
				"jhn":"BER9006157788",
				"organization_code":"CHUSJ",
				"organization_name":"Centre hospitalier universitaire Sainte-Justine",
				"observed_phenotypes":[{"id":"HP:0000822", "onset_code":"unknown"}],
				"ethnicities":[
					{"code":"BLK", "name":"Black"},
					{"code":"MIX", "name":"Mixed"},
					{"code":"NO-FR", "name":"Ancestry without French label"}
				],
				"consanguinity":{"code":"consanguinity", "name":"Consanguinity in family"},
				"notes":["High-risk pregnancy follow-up"],
				"family_history":[
					{"family_member_code":"brother", "condition":"Epilepsy"},
					{"family_member_code":"mother", "condition":"Myotonic dystrophy"}
				],
				"exams":[
					{"exam_code":"eeg", "name":"Electroencephalogram (EEG)", "interpretation_code":"normal", "value":"normal"},
					{"exam_code":"emg", "name":"Electromyography (EMG)", "interpretation_code":"abnormal", "value":"HP:0003457", "value_name":"EMG abnormality", "coding_system":"HPO"},
					{"exam_code":"emg", "name":"Electromyography (EMG)", "interpretation_code":"abnormal", "value":"HP:0003458", "value_name":"EMG: myopathic abnormalities", "coding_system":"HPO"},
					{"exam_code":"other", "name":"Other", "value":"Ophthalmology consult 2026"}
				]
			},
			{
				"relationship_to_proband":"father",
				"affected_status_code":"non_affected",
				"patient_id":66,
				"first_name":"Nicolas",
				"last_name":"Fortin",
				"date_of_birth":"1987-02-20T00:00:00Z",
				"life_status_code":"alive",
				"sex_code":"male",
				"submitter_patient_id":"MRN-283838",
				"jhn":"FOR8702204321",
				"organization_code":"CHUSJ",
				"organization_name":"Centre hospitalier universitaire Sainte-Justine"
			},
			{
				"relationship_to_proband":"fetus",
				"affected_status_code":"unknown",
				"fetus_id":4,
				"last_menstrual_period":"2026-03-01T00:00:00Z",
				"life_status_code":"alive",
				"sex_code":"male",
				"observed_phenotypes":[{"id":"HP:0001631", "onset_code":"antenatal"}],
				"notes":["Findings on the second-trimester ultrasound"],
				"exams":[
					{"exam_code":"eeg", "name":"Electroencephalogram (EEG)", "interpretation_code":"abnormal", "value":"abnormal"},
					{"exam_code":"other", "name":"Other", "interpretation_code":"abnormal", "value":"Bilateral ventriculomegaly"}
				]
			}
		],
		"tasks":[],
		"has_igv_files":false
	}`
	assertCaseEntityHandler(t, "simple", 74, expected)
}

func Test_CaseEntityHandler(t *testing.T) {
	expected := `{
		"sequencing_experiments":[
			{"affected_status_code":"affected", "experimental_strategy_code":"wgs", "patient_id":3, "relationship_to_proband":"proband", "sample_id":1, "sample_submitter_id":"S13224", "sample_type_code": "dna", "seq_id":1, "status_code":"completed", "updated_on":"2021-09-12T13:08:00Z", "histology_code": "normal", "has_variants": true, "has_snv": true, "has_cnv": false},
			{"affected_status_code":"affected", "experimental_strategy_code":"wgs", "patient_id":1, "relationship_to_proband":"mother", "sample_id":2, "sample_submitter_id":"S13225", "sample_type_code": "dna", "seq_id":2, "status_code":"completed", "updated_on":"2021-09-12T13:08:00Z", "histology_code": "normal", "has_variants": true, "has_snv": true, "has_cnv": false},
			{"affected_status_code":"non_affected", "experimental_strategy_code":"wgs", "patient_id":2, "relationship_to_proband":"father", "sample_id":3, "sample_submitter_id":"S13226", "sample_type_code": "dna", "seq_id":3, "status_code":"completed", "updated_on":"2021-09-12T13:08:00Z", "histology_code": "normal", "has_variants": false, "has_snv": false, "has_cnv": false}
		],
		"analysis_catalog_code":"WGA",
		"analysis_catalog_name":"Whole Genome Analysis",
		"case_category_code": "postnatal",
		"case_category_name": "Postnatal",
		"assignees":[], "case_id":1,
		"case_type":"germline_family", 
		"created_on":"2021-09-12T13:08:00Z", 
		"members":[
			{
				"affected_status_code":"affected", 
				"date_of_birth":"1973-03-23T00:00:00Z",
				"organization_code":"CHUSJ", 
				"organization_name":"Centre hospitalier universitaire Sainte-Justine", 
				"submitter_patient_id":"MRN-283775", 
				"patient_id":3, 
				"relationship_to_proband":"proband",
				"sex_code":"male", 
				"first_name":"Marie",
				"jhn":"LAM7303233380",
				"last_name":"Lambert",
				"life_status_code":"alive",
				"non_observed_phenotypes": [{"id": "HP:0000717", "name": "Autism", "onset_code": "childhood"}, {"id": "HP:0001263", "name": "Global developmental delay", "onset_code": "childhood"}]
			},
			{
				"affected_status_code":"affected", 
				"date_of_birth":"2012-02-03T00:00:00Z", 
				"organization_code":"CHUSJ", 
				"organization_name":"Centre hospitalier universitaire Sainte-Justine", 
				"submitter_patient_id":"MRN-283773", 
				"patient_id":1, 
				"relationship_to_proband":"mother",
				"sex_code":"female",
				"first_name":"Juliette",
				"jhn":"GAG1202030277",
				"last_name":"Gagnon",
				"life_status_code":"alive"
			},
			{
				"affected_status_code":"non_affected", 
				"date_of_birth":"1970-01-30T00:00:00Z", 
				"organization_code":"CHUSJ", 
				"organization_name":"Centre hospitalier universitaire Sainte-Justine", 
				"submitter_patient_id":"MRN-283774", 
				"patient_id":2, 
				"relationship_to_proband":"father", 
				"sex_code":"male",
				"first_name":"Antoine",
				"jhn":"LEF7001303889",
				"last_name":"Lefebvre",
				"life_status_code":"alive"
			}
		], 
		"note": "Administrative comment",
		"diagnosis_lab_code": "CQGC",
		"diagnosis_lab_name": "Quebec Clinical Genomic Center",
		"has_igv_files": true,
		"panel_code": "EPILEP",
		"panel_name": "Epilepsy",		
		"prescriber": "Felix Laflamme",
		"primary_condition_id": "MONDO:0700092",
		"primary_condition_name": "neurodevelopmental disorder",
		"priority_code": "routine",
		"study_code": "N1",
		"study_name": "NeuroDev Phase I",
		"ordering_organization_code": "CHUSJ",
		"ordering_organization_name": "Centre hospitalier universitaire Sainte-Justine",
		"status_code":"in_progress", 
		"tasks":[
			{"id": 1, "type_code": "alignment_germline_variant_calling", "type_name": "Genome Alignment and Germline Variant Calling", "created_on": "2021-10-12T13:08:00Z", "patients": ["proband"]},
			{"id": 2, "type_code": "alignment_germline_variant_calling", "type_name": "Genome Alignment and Germline Variant Calling", "created_on": "2021-10-12T13:08:00Z", "patients": ["mother"]},
			{"id": 3, "type_code": "alignment_germline_variant_calling", "type_name": "Genome Alignment and Germline Variant Calling", "created_on": "2021-10-12T13:08:00Z", "patients": ["father"]},
			{"id": 4, "type_code": "family_variant_calling", "type_name": "Family Joint Genotyping", "created_on": "2021-10-12T13:08:00Z", "patients": ["father", "mother", "proband"]},
			{"id": 5, "type_code": "radiant_germline_annotation", "type_name": "RADIANT Germline Annotation", "created_on": "2021-10-12T13:08:00Z", "patients": ["father", "mother", "proband"]}
		],
		"updated_on":"2021-09-12T13:08:00Z"
	}`
	assertCaseEntityHandler(t, "simple", 1, expected)
}

func assertCaseEntityDocumentsSearchHandler(t *testing.T, data string, caseId int, body string, expected string) {
	testutils.RunTest(t, testutils.Need{Starrocks: data}, func(t *testing.T, env *testutils.Env) {
		repo := starrocks.NewDocumentsRepository(database.StarrocksDB{DB: env.Starrocks})
		router := tenantRouter()
		router.POST("/:tenant/cases/:case_id/documents/search", server.CaseEntityDocumentsSearchHandler(repo))

		req, _ := http.NewRequest("POST", fmt.Sprintf("/radiant/cases/%d/documents/search", caseId), bytes.NewBuffer([]byte(body)))
		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusOK, w.Code)
		assert.JSONEq(t, expected, w.Body.String())
	})
}

func Test_CaseEntityDocumentsSearchHandler_WithSortAndLimit(t *testing.T) {
	expected := `{
		"list": [
			{
				"case_id":21, 
				"created_on":"2021-09-12T13:08:00Z",
				"data_type_code":"alignment", 
				"document_id":47, 
				"format_code":"cram", 
				"name":"FI0037732.S14857.cram", 
				"patient_id":60, 
				"diagnosis_lab_code":"CQGC", 
				"diagnosis_lab_name":"Quebec Clinical Genomic Center", 
				"relationship_to_proband_code":"proband", 
				"size":1.02778567393e+11, 
				"submitter_sample_id":"S14857", 
				"task_id":68,
				"task_type_name":"Genome Alignment and Germline Variant Calling"
			}, {
				"case_id":21, 
				"created_on":"2021-09-12T13:08:00Z",
				"data_type_code":"alignment", 
				"document_id":59, 
				"format_code":"cram", 
				"name":"FI0037755.S14858.cram", 
				"patient_id":61, 
				"diagnosis_lab_code":"CQGC", 
				"diagnosis_lab_name":"Quebec Clinical Genomic Center", 
				"relationship_to_proband_code":"mother", 
				"size":1.03970420817e+11, 
				"submitter_sample_id":"S14858", 
				"task_id":69,
				"task_type_name":"Genome Alignment and Germline Variant Calling"
			}
		], 
		"count": 6}`
	body := `{
			"additional_fields":[],
			"sort":[{"field": "name", "order": "asc"}, {"field": "relationship_to_proband_code", "order": "desc"}],
			"limit": 2
		}`
	assertCaseEntityDocumentsSearchHandler(t, "simple", 21, body, expected)
}

func assertCaseEntityDocumentsFiltersHandler(t *testing.T, data string, caseId int, expected string) {
	testutils.RunTest(t, testutils.Need{Starrocks: data}, func(t *testing.T, env *testutils.Env) {
		repo := starrocks.NewDocumentsRepository(database.StarrocksDB{DB: env.Starrocks})
		router := tenantRouter()
		router.GET("/:tenant/cases/:case_id/documents/filters", server.CaseEntityDocumentsFiltersHandler(repo))

		req, _ := http.NewRequest("GET", fmt.Sprintf("/radiant/cases/%d/documents/filters", caseId), bytes.NewBuffer([]byte("{}")))
		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusOK, w.Code)
		assert.JSONEq(t, expected, w.Body.String())
	})
}

func Test_CaseEntityDocumentsFiltersHandler(t *testing.T) {
	expected := `{
		"data_type_code":[
			{"key":"aggqc", "label":"Aggregate Quality Control Report"},
			{"key":"alignment", "label":"Aligned Reads"},
			{"key":"alirpg", "label":"Aligned Reads (masked)"},
			{"key":"chrmr", "label":"Mitochondrial Report"},
			{"key":"clinical_report", "label":"Clinical Report"},
			{"key":"cnvvis", "label":"CNV Visualization"}, 
			{"key":"covgene", "label":"Coverage by Gene Report"}, 
			{"key":"exomiser", "label":"Exomiser Report"}, 
			{"key":"exomiser_cnv", "label":"Exomiser CNV Report"},
			{"key":"exp", "label":"Expression PNG"}, 
			{"key":"gcnv", "label":"Germline CNV"}, 
			{"key":"gsv", "label":"Germline SV"}, 
			{"key":"igv", "label":"IGV Track"}, 
			{"key":"nrrv", "label":"Annotated Variant Report"},
			{"key":"qcrun", "label":"Sequencing Run QC Report"}, 
			{"key":"scnv", "label":"Somatic CNV"}, 
			{"key":"snv", "label":"Germline SNV"}, 
			{"key":"snvpg", "label":"Germline SNV (masked/filtered)"},
			{"key":"somfu", "label":"Somatic Fusion Dragen VCF"}, 
			{"key":"ssnv", "label":"Somatic SNV"}, 
			{"key":"ssup", "label":"Sequencing Data Supplement"}, 
			{"key":"ssv", "label":"Somatic SV"}
		], 
		"format_code":[
			{"key":"bed", "label":"BED File"}, 
			{"key":"bw", "label":"BW File"}, 
			{"key":"cram", "label":"CRAM File"}, 
			{"key":"csv", "label":"CSV File"}, 
			{"key":"gvcf", "label":"gVCF File"}, 
			{"key":"html", "label":"HTML File"}, 
			{"key":"json", "label":"JSON File"}, 
			{"key":"maf", "label":"MAF File"}, 
			{"key":"pdf", "label":"PDF File"}, 
			{"key":"png", "label":"PNG File"}, 
			{"key":"tgz", "label":"TGZ Archive File"}, 
			{"key":"tsv", "label":"TSV File"}, 
			{"key":"txt", "label":"Text File"},
			{"key":"vcf", "label":"VCF File"},
			{"key":"xlsx", "label":"XLSX File"},
			{"key":"zip", "label":"ZIP Archive File"}
		], 
		"relationship_to_proband_code":[
			{"key":"brother", "label":"Brother"},
			{"key":"child", "label":"Child"},
			{"key":"dauc", "label":"Daughter"},
			{"key":"father", "label":"Father"},
			{"key":"fetus", "label":"Fetus"},
			{"key":"ftwinbro", "label":"Fraternal Twin Brother"},
			{"key":"ftwinsis", "label":"Fraternal Twin Sister"},
			{"key":"grnddau", "label":"Granddaughter"},
			{"key":"grndson", "label":"Grandson"},
			{"key":"hbro", "label":"Half-Brother"},
			{"key":"hsis", "label":"Half-Sister"},
			{"key":"itwinbro", "label":"Identical Twin Brother"},
			{"key":"itwinsis", "label":"Identical Twin Sister"},
			{"key":"matmem", "label":"Maternal Family Member"},
			{"key":"maunt", "label":"Maternal Aunt"},
			{"key":"mcousn", "label":"Maternal Cousin"},
			{"key":"mgrfth", "label":"Maternal Grandfather"},
			{"key":"mgrmth", "label":"Maternal Grandmother"},
			{"key":"mother", "label":"Mother"},
			{"key":"muncle", "label":"Maternal Uncle"},
			{"key":"nephew", "label":"Nephew"},
			{"key":"niece", "label":"Niece"},
			{"key":"other", "label":"Other"},
			{"key":"patmem", "label":"Paternal Family Member"},
			{"key":"paunt", "label":"Paternal Aunt"},
			{"key":"pcousn", "label":"Paternal Cousin"},
			{"key":"pgrfth", "label":"Paternal Grandfather"},
			{"key":"pgrmth", "label":"Paternal Grandmother"},
			{"key":"proband", "label":"Proband"},
			{"key":"puncle", "label":"Paternal Uncle"},
			{"key":"sibling", "label":"Sibling"},
			{"key":"sister", "label":"Sister"},
			{"key":"sonc", "label":"Son"}
		]}`
	assertCaseEntityDocumentsFiltersHandler(t, "simple", 21, expected)
}

func Test_CaseIdsAutoComplete_SuggestsProbandSamples(t *testing.T) {
	expected := `[{"type":"proband_submitter_sample_ids", "value":"SRX1091647"}]`
	assertCaseIdsAutoComplete(t, "simple", "srx109164", 5, expected)
}

func Test_SearchCasesHandler_WithRunName_FindsCaseByNormalSampleRun(t *testing.T) {
	// Run 1678 holds only the normal sample of somatic case 71; the Run column shows its tumoral run 1679.
	expected := `{"list": [{"analysis_catalog_code":"WGA", "analysis_catalog_name":"Whole Genome Analysis", "assignees":[], "case_id":71, "case_type":"somatic", "created_on":"2026-03-09T13:08:00Z", "diagnosis_lab_code":"CQGC", "has_variants":true, "ordering_organization_code":"CHUSJ", "ordering_organization_name":"Centre hospitalier universitaire Sainte-Justine", "priority_code":"stat", "proband_id":62, "proband_submitter_sample_ids":["SRX1091647"], "study_code":"N1", "study_name":"NeuroDev Phase I", "run_names":["1679"], "status_code":"in_progress", "submitter_proband_id":"MRN-283834", "updated_on":"2026-03-09T13:08:00Z"}], "count": 1}`
	body := `{
			"additional_fields":["run_names"],
			"search_criteria":[{"field": "run_name", "value": ["1678"]}]
		}`
	assertSearchCasesHandler(t, "simple", body, expected)
}

func Test_CaseIdsAutoComplete_SuggestsRuns(t *testing.T) {
	expected := `[{"type":"run_name", "value":"1701"}, {"type":"run_name", "value":"1702"}, {"type":"run_name", "value":"1703"}, {"type":"run_name", "value":"1704"}]`
	assertCaseIdsAutoComplete(t, "simple", "170", 10, expected)
}

func Test_SearchCasesHandler_WithAssigneeId_FindsCasesAssignedToTheUser(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		require.NoError(t, env.Postgres.Exec("INSERT INTO case_assignment (case_id, user_id, tenant_code) VALUES (71, ?, 'radiant')", wendyID).Error)
		t.Cleanup(func() { env.Postgres.Exec("DELETE FROM case_assignment WHERE case_id = 71") })
		caseRepo := starrocks.NewCasesRepository(database.StarrocksDB{DB: env.Starrocks})
		caseAssignmentsRepo := postgres.NewCaseAssignmentsRepository(database.PostgresDB{DB: env.Postgres})
		router := tenantRouter()
		router.POST("/:tenant/cases/search", server.SearchCasesHandler(caseRepo, caseAssignmentsRepo))

		body := `{"search_criteria":[{"field": "assignee_id", "value": ["` + wendyID + `"]}]}`
		req, _ := http.NewRequest("POST", "/radiant/cases/search", bytes.NewBuffer([]byte(body)))
		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusOK, w.Code)
		assert.JSONEq(t, `{"list": [{"analysis_catalog_code":"WGA", "analysis_catalog_name":"Whole Genome Analysis", "assignees":[{"user_id":"`+wendyID+`", "first_name":"Wendy", "last_name":"Walsh", "email":"wendy@test.authz"}], "case_id":71, "case_type":"somatic", "created_on":"2026-03-09T13:08:00Z", "diagnosis_lab_code":"CQGC", "has_variants":true, "ordering_organization_code":"CHUSJ", "ordering_organization_name":"Centre hospitalier universitaire Sainte-Justine", "priority_code":"stat", "proband_id":62, "proband_submitter_sample_ids":["SRX1091647"], "study_code":"N1", "study_name":"NeuroDev Phase I", "status_code":"in_progress", "submitter_proband_id":"MRN-283834", "updated_on":"2026-03-09T13:08:00Z"}], "count": 1}`, w.Body.String())
	})
}
