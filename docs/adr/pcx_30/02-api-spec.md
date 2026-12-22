# API spec

## Conventions

Every response is already filtered by the caller's PHI access: the API reads the secured views as the user and never adds or removes identifiers itself.

- **Base path.** `/{tenant}/patients`, under the existing tenant routes (`RequireTenantAccess`, per-user StarRocks pool). Every route requires `can_search_case`.
- **Feature flag.** The routes are registered only when `PATIENT_VIEW_ENABLED` is on (off: 404), like the other `*_ENABLED` flags; the frontend hides the nav entry behind the "Patient View" beta feature.
- **Identifier.** Each patient carries `patient_id` + `patient_id_type` (`mrn` | `research_id`) + `can_read_phi`. The type can differ row by row when a user has PHI access at some organizations only. MRN and research ID are never returned together.
- **Patient key.** `patient_key` is a random UUID per (`organization_code`, MRN), stored in the source table `pcx_30_patient_key` and exposed by the secured view `v_pcx_30_patient_key` (and so by the list view). It is the same for every user, so links can be shared; it carries no identifier and needs no secret. The API resolves it to (`organization_code`, `patient_id_type`, `patient_id`) as the caller, then reads the other views with that triple.
- **Names.** `given_name` / `family_name` hold placeholders (`<research_id>_given_name`) when `can_read_phi` is false; the frontend shows "Restricted" instead.
- **Days and dates.** A `day` is the patient's age in days since birth (`age_at_*_days`); unknown values (`-1`, `Not Reported`, `Not Available`) become `null`. A `date` is ISO `YYYY-MM-DD`, present only when `can_read_phi` is true, `null` otherwise.
- **Codes.** Enumerated values are lowercase snake_case codes translated by the frontend: `gender`, `vital_status`, `event_type`, `patient_id_type`, key-date `source`. Clinical vocabularies (diagnoses, locations, agents, protocols) stay as free text.
- **Lists in text.** Semicolon-separated source values (tumor locations, metastasis locations, chemotherapy agents) are returned as string arrays.
- **Errors.** 403 without `can_search_case`; 404 for an unknown or malformed `patient_key` (no hint that the patient exists); 400 for an invalid search body.

## Endpoints

The read-only routes below are all gated by `can_search_case`, sit next to the existing `/patients/batch` ingestion routes.

| Method and path | Request | Response | Operation id |
| --- | --- | --- | --- |
| `POST /{tenant}/patients/search` | `ListBodyWithCriteria` | `PatientsSearchResponse` = `{ list: PatientListItem[], count }` | `searchPatients` |
| `GET /{tenant}/patients/autocomplete?prefix=&limit=` | query prefix (min. 1 character), limit (default 10) | `AutocompleteResult[]` = `[{ type, value }]`, the type shared with the case list | `autocompletePatients` |
| `GET /{tenant}/patients/filters` | none | `PatientFilters` | `patientsFilters` |
| ~~`GET /{tenant}/patients/statistics`~~ | none | ~~`PatientStatistics`~~ | ~~`patientsStatistics`~~ (cancelled 2026-11-09) |
| `GET /{tenant}/patients/{patient_key}` | path `patient_key` | `PatientEntity`: header, sidebar and overview | `patientEntity` |
| `GET /{tenant}/patients/{patient_key}/processing_report/download_url` | path `patient_key` | `PreSignedURL` of the patient's CHARM processing report (a self-contained HTML page, PHI like the tumor board files; the entity's `has_processing_report` tells whether the caller can open one); 404 without a report or PHI access; gated by `can_read_pii` at the patient's organization (403 otherwise) | `patientProcessingReportDownloadUrl` |
| `GET /{tenant}/patients/{patient_key}/treatments` | path `patient_key` | `PatientTreatments`: treatments and timeline tabs | `patientTreatments` |
| `GET /{tenant}/patients/{patient_key}/laboratory` | path `patient_key` | `PatientLaboratory` | `patientLaboratory` |
| `GET /{tenant}/patients/{patient_key}/imaging` | path `patient_key` | `PatientImaging` | `patientImaging` |
| `GET /{tenant}/patients/{patient_key}/genomics` | path `patient_key` | `PatientGenomics` | `patientGenomics` |
| `GET /{tenant}/patients/{patient_key}/external_records` | path `patient_key` | `PatientExternalRecords`: sidebar External Records card, the organizations linked through TEFCA or Carequality and the documents retrieved from them | `patientExternalRecords` |
| `GET /{tenant}/patients/{patient_key}/trial_eligibilities` | path `patient_key` | `PatientTrialEligibilities`: Clinical Trials tab, the eligibility verdicts BRIM extracted from the patient's notes, each named by its BRIM `variable_name` (PNOC035 so far); `reasoning` and `brim_url` are PHI | `patientTrialEligibilities` |
| `GET /{tenant}/patients/{patient_key}/tumor_board` | path `patient_key` | `PatientTumorBoard`: Tumor Board tab, the sessions (most recent first; `date` and the report are PHI, `recommendations` split on semicolons) and `has_deck` | `patientTumorBoard` |
| `GET /{tenant}/patients/{patient_key}/tumor_board/deck/download_url` | path `patient_key` | `PreSignedURL` `{ url, expires_at }` of the patient's presentation deck; 404 without a deck or PHI access; gated by `can_read_pii` at the patient's organization (403 otherwise) | `patientTumorBoardDeckDownloadUrl` |
| `GET /{tenant}/patients/{patient_key}/tumor_board/sessions/{session_id}/download_url` | path `patient_key`, `session_id` | `PreSignedURL` of a session's report; 404 without a report or PHI access; gated by `can_read_pii` at the patient's organization (403 otherwise) | `patientTumorBoardReportDownloadUrl` |

**One endpoint per tab.** Every secured view re-runs its grant lookups on each read (~200 ms for one patient), and the list view joins eight of them (~1.2 s even for one row). So no patient page endpoint reads the list view: each resolves `patient_key` through `v_pcx_30_patient_key`, then reads its views concurrently. The entity endpoint serves the header, sidebar and overview from demographics, vital status, events and treatment summary, the diagnosis picked from the events as the list view does; each other tab has its own endpoint, fetched the first time the tab is opened.

**Search body.** The existing `ListBodyWithCriteria`: `search_criteria` (`field`, `value[]`, `operator`, default `in`), `limit`, `page_index`, `sort` (`field`, `order` asc/desc). Default sort: `can_read_phi` desc, then `organization_code` asc, then `patient_id` asc (patients the user can identify first, then by site, then by identifier; stable for pagination). Default limit 10.

| Field | Filter | Sort | Operator |
| --- | --- | --- | --- |
| `vital_status` | yes | yes | `in` |
| `organization_code` | yes | yes | `in` |
| `cns_integrated_diagnosis` | yes | yes | `in` |
| `diagnosis_type_cohort` (the "Cohort" column) | yes | yes | `in` |
| `age_at_initial_dx_group` (virtual: HPO onset group of `age_at_initial_dx_days`, years of 365.25 days: `congenital` day 0, `neonatal` < 28 days, `infantile` < 1 year, `childhood` < 5, `juvenile` < 16, `young_adult` < 40, `middle_age` < 60, `senior`; `unknown` when the age is not a number: -1, Not Reported, Not Available. Antenatal cannot be derived, a negative age being the unknown sentinel) | yes | no | `in` |
| `chemotherapy_agents` ("Treatment exposure": the agents of every therapy, split on commas, trimmed, lowercased, without the Not Reported / Not Applicable / Not Available sentinels; synonyms and doses are not normalized) | yes, a patient matches when they received any of the values | no | `in` |
| `got_radiation_ever` (true when the patient has any row in the radiation view, whatever its content, as the data team defines it; never null) | yes, values `true` / `false` | no | `in` |
| `patient_id` (set by a selected suggestion) | yes | yes | `in` |
| `patient_name` (virtual: `given_name` + `family_name`, set by a selected suggestion) | yes, only on rows where `can_read_phi` is true | no | `in` |
| `can_read_phi` | no | yes (default sort) | none |
| `birth_year`, `gender`, `survival_days` | no | yes | none |

There is no free-text search, as in the case list: the box only suggests, and a selected suggestion becomes an `in` criterion on the field named by its `type`, replacing the previous one. Names are suggested and filtered only on rows where `can_read_phi` is true, so a user cannot find a restricted patient by name.

```json
// POST /radiant/patients/search, after selecting the suggestion { "type": "patient_id", "value": "PCX30-0004" }
{
  "search_criteria": [
    { "field": "vital_status", "value": ["deceased"] },
    { "field": "organization_code", "value": ["CHOP", "UCSF"] },
    { "field": "patient_id", "value": ["PCX30-0004"] }
  ],
  "limit": 10,
  "page_index": 0,
  "sort": [{ "field": "can_read_phi", "order": "desc" }, { "field": "organization_code", "order": "asc" }, { "field": "patient_id", "order": "asc" }]
}
```

**Autocomplete.** Same behaviour as the case list search box (`DataTableFilters` with `filterSearch`, `minSearchLength` 1, 10 results grouped by type): a case-insensitive prefix match on `patient_id` (type `patient_id`, MRN or research ID) and on the start of any word of the name (type `patient_name`, value "given family", only where `can_read_phi` is true: "pat" finds William Patel), read from `v_pcx_30_patient_list` as the user, ordered by value, capped by `limit`. It returns the shared `AutocompleteResult` so the existing component works unchanged.

**Filters.** Values only (`FiltersValue`: key, label), like the case filters, with no per-value counts, among the patients the caller can see. `age_at_initial_dx_group` always returns every group, in age order, even when no patient falls in it. Yes/no filters have the keys `true` and `false` (labels `Yes` and `No`) and become a boolean criterion: `{"field": "got_radiation_ever", "value": [true]}`. Protocol and molecular subtype have no data source yet.

**Statistics.** Cancelled 2026-11-09, the endpoint was removed. Was: computed on the whole cohort the user can see, not on the current filters, as in the prototype. `by_protocol` groups on `protocol_name` (not name and arm), for the "Patients per treatment protocol" chart.

**Entity.** About 9 queries on the secured views filtered by `organization_code`, `patient_id_type`, `patient_id`, plus the portal cases when `radiant_patient_id` is set (as proband or family member). Returns 404 for a malformed key or one that matches no row of the list view.

**Genomics.** The case module's data, read-only, joined on `radiant_patient_id`; empty for a patient outside the portal.
- `cases`: every case where the patient is the proband or a family member, latest update first. `case_type` follows the case list's rule (`SearchCases`): `somatic` for a somatic case, `germline` when the case has a single sequenced member (a fetus counts as one), `germline_family` otherwise. "Req. By" is the ordering organization only. The primary condition's name comes from `mondo_term`.
- `interpretations`: the germline and somatic interpretations of those cases, latest `updated_at` first. Gene and amino acid change come from the interpreted transcript (`snv__consequence` on locus and transcript), `hgvsg` from the tenant's `snv__variant`, the analysis from the case. Classifications are returned as the case module records them, so the read-only interpretation badge works unchanged.
- Every interpretation is listed: there is no default filter on the classification (PO decision, 2026-10-20).
- These are portal record dates (`updated_on`, `updated_at`), not dates of the patient's history: they are not PHI and are returned to every user.

**Key dates.** Initial diagnosis: the treatment summary's initial diagnosis when its day is known, else the first `Initial CNS Tumor` event with a known day, the same rule as the list's `age_at_initial_dx_days`. Latest encounter: the last known vital status (`vital_status_at`), which the source records at an encounter (confirmed by the data team, 2026-10-14). Sources are hard-coded `clinical` and `registry`.

## Models

The OpenAPI schema names below are the Go types' `@Name` (`backend/internal/types/pcx_patient.go`); the generated TypeScript client exposes them as-is. Shapes in TypeScript notation; `| null` marks a value that can be missing or masked. In the generated client those fields are optional (`?:`), like the other types of the portal.

```typescript
type PatientIdType = 'mrn' | 'research_id';
type Gender = 'female' | 'male' | 'not_reported' | 'not_available';
type VitalStatus = 'alive' | 'deceased';
type EventType = 'initial_cns_tumor' | 'progressive' | 'recurrence' | 'second_malignancy' | 'deceased' | 'unavailable' | 'not_reported';
type KeyDateSource = 'clinical' | 'registry';

interface PatientIdentity {
  patient_key: string;             // UUID from v_pcx_30_patient_key, goes in the URL
  patient_id: string;
  patient_id_type: PatientIdType;
  can_read_phi: boolean;
  radiant_patient_id: number | null; // portal patient.id, null outside the portal
  organization_code: string;
  organization_name: string;
  given_name: string;              // placeholder when !can_read_phi
  family_name: string;             // placeholder when !can_read_phi
}

interface PatientListItem extends PatientIdentity {
  birth_year: number | null;
  gender: Gender;
  diagnosis_type_cohort: string | null;
  cns_integrated_diagnosis: string | null;        // from the initial event
  cns_integrated_diagnosis_source: string | null; // dataset of that diagnosis, e.g. CBTN or OpenPedCan
  vital_status: VitalStatus;
  age_at_vital_status_days: number | null;
  age_at_initial_dx_days: number | null;
  survival_days: number | null;    // vital status day - initial diagnosis day
  has_imaging: boolean;
  case_count: number;              // portal cases, 0 outside the portal
}

// PatientsSearchResponse = { list: PatientListItem[]; count: number }

// Filters reuse the shared FiltersValue { key, label? } of the case filters: no counts.
interface PatientFilters {
  vital_status: FiltersValue[];
  organization_code: FiltersValue[]; // label = organization_name
  cns_integrated_diagnosis: FiltersValue[];
  diagnosis_type_cohort: FiltersValue[];
  age_at_initial_dx_group: FiltersValue[]; // every key, always: congenital … senior, unknown
  chemotherapy_agents: FiltersValue[];     // lowercase, as recorded
  got_radiation_ever: FiltersValue[];      // keys true, false; labels Yes, No
}

// Autocomplete reuses the shared AutocompleteResult { type, value } of the case list:
// type = 'patient_id' | 'patient_name' (names only where can_read_phi is true); it becomes a search criterion on that field.

// Buckets reuse the shared Aggregation { key, label?, count }.
interface PatientStatistics {
  total: number;
  imaging_count: number;
  with_cases_count: number;
  by_diagnosis: Aggregation[];
  by_age_bucket: Aggregation[];    // keys 0-4, 5-9, 10-14, 15-19, 20+. OPEN: age today (from birth_year) or age at initial diagnosis?
  by_protocol: Aggregation[];      // patients per protocol_name, a patient counted once per protocol
  by_organization: PatientOrganizationVitalCount[];
  survival: PatientSurvival[];     // input for YAC's Kaplan-Meier (format to agree with HIDIVE)
}

interface PatientOrganizationVitalCount { organization_code: string; organization_name: string; alive: number; deceased: number }
interface PatientSurvival { organization_code: string; cns_integrated_diagnosis: string | null; days: number; event: boolean } // event = deceased

interface PatientDayDate { day: number | null; date: string | null }
interface PatientKeyDate extends PatientDayDate { source: KeyDateSource }
interface PatientKeyDates { initial_diagnosis: PatientKeyDate; latest_encounter: PatientKeyDate } // hard-coded sources: clinical, registry

interface PatientEntity extends PatientIdentity {
  birth_year: number | null;
  gender: Gender;
  diagnosis_type_cohort: string | null;
  cns_integrated_diagnosis: string | null;        // from the initial event, as in the list
  cns_integrated_diagnosis_source: string | null;
  vital_status: VitalStatus;
  birth_date: string | null;
  race: string | null;
  ethnicity: string | null;
  postal_code: string | null;      // full when can_read_phi, 3 digits + XX otherwise
  data_type_cohort: string | null;
  key_dates: PatientKeyDates;
  initial_diagnosis_evidence_url: string | null; // BRIM link, format TBD
  vital_status_at: PatientDayDate;
  events: PatientEvent[];
  treatment_summary: PatientTreatmentSummary | null;
}

interface PatientTreatments {
  surgeries: PatientSurgery[];
  radiations: PatientRadiation[];
  therapies: PatientTherapy[];
  trial_enrollments: PatientTrialEnrollment[];  // Clinical trials tab, most recent start first
}

interface PatientLaboratory {
  cbc: PatientCbc | null;                       // null when the patient has no CBC
  performance_status: PatientPerformanceScore[];
  csf: PatientCsf | null;                       // null when the patient has no CSF result
}

interface PatientImaging { sessions: PatientImagingSession[] }

interface PatientGenomics {
  cases: PatientCase[];
  interpretations: PatientInterpretation[];
}

interface PatientEvent extends PatientDayDate {
  event_type: EventType;
  cns_diagnosis_category: string | null;
  cns_integrated_diagnosis: string | null;
  cns_integrated_diagnosis_source: string | null;
  tumor_locations: string[];
  tumor_location_other: string | null;
  metastasis: string | null;       // Yes / No / Not Applicable, as in the source
  metastasis_locations: string[];
  metastasis_location_other: string | null;
}

interface PatientSurgery extends PatientDayDate {
  extent_of_tumor_resection: string | null;
  is_initial_treatment: boolean | null; // source Yes / No; null when Not Reported
}

// Raw from the view, no normalization. unit = Gy, cGy or CGE, or a sentinel (Not Applicable, Not Reported, Not Available).
interface PatientDose { value: string | null; unit: string | null }

interface PatientRadiation {
  start: PatientDayDate;
  stop: PatientDayDate;
  site: string | null;
  site_other: string | null;
  type: string | null;
  type_other: string | null;
  craniospinal_dose: PatientDose;  // total_radiation_dose
  total_primary_dose: PatientDose; // total_radiation_dose_focal ("Total to Primary")
  focal_boost_dose: PatientDose | null; // total to primary - craniospinal, only when both are numbers in the same unit
  is_initial_treatment: boolean | null;
}

interface PatientTherapy {
  start: PatientDayDate;
  stop: PatientDayDate;
  protocol_name_and_arm: string | null;
  protocol_name: string | null;
  protocol_arm: string | null;
  chemotherapy_type: string | null;
  chemotherapy_agents: string[];
  is_initial_treatment: boolean | null; // source Yes / No; null when Not Reported
}

// The therapies whose chemotherapy_type is "Treatment follows a protocol and subject is enrolled on a protocol",
// merged by protocol_name_and_arm (one therapy per phase). Following a protocol without enrollment is left out.
interface PatientTrialEnrollment {
  start: PatientDayDate;          // earliest start of its therapies
  stop: PatientDayDate;           // latest stop of its therapies
  protocol_name: string;          // as in the source, Other / Not Reported included
  protocol_arm: string | null;    // null when Not Applicable
  chemotherapy_agents: string[];  // of all its therapies, without duplicates
  is_initial_treatment: boolean;  // true when any of its therapies is
}

interface PatientImagingSession extends PatientDayDate {
  session_id: string;
  session_name: string;
  anatomical_site: string | null;
  imaging_modality: string | null;
  flywheel_url: string | null;
}

// Laboratory. Raw from the views: units are not normalized (ANC comes in /uL and x10E9/L, 1000x apart).
// The CBC is the most recent panel: every analyte comes from it, so the day and date are the panel's.
interface PatientLabResult { value: number | null; unit: string | null }
interface PatientCbc extends PatientDayDate { wbc: PatientLabResult; hemoglobin: PatientLabResult; platelets: PatientLabResult; anc: PatientLabResult }

// The view holds the latest score of either scale (one row per patient today); a list so one score per scale fits later.
// The date is when the result was released (observation.issued): the source has no assessment date.
interface PatientPerformanceScore extends PatientDayDate {
  scale: 'lansky' | 'karnofsky';
  score: number;                   // 10 to 100, steps of 10
  score_text: string | null;       // as recorded
}

// Read display: it carries the comparator ('<10 mg/dL'), and '<1.0' means undetectable, not 1.0.
interface PatientCsfResult extends PatientDayDate {
  display: string | null;
  value: number | null;
  comparator: string | null;       // protein and glucose only
  unit: string | null;
}
interface PatientCsfCytology extends PatientDayDate {
  test_name: string | null;
  malignant_cells: 'positive' | 'suspicious' | 'negative' | 'non_diagnostic' | 'no_malignancy_statement' | null;
  evidence_tier: 'named' | 'text_confirmed' | 'same_day_only' | null; // how the report was attributed to CSF
  multi_specimen_report: boolean | null; // the finding may pertain to a non-CSF specimen
}
interface PatientCsf {
  protein: PatientCsfResult;
  glucose: PatientCsfResult;
  wbc: PatientCsfResult;           // nucleated cells
  rbc: PatientCsfResult;
  cytology: PatientCsfCytology;
  cell_free_dna: PatientDayDate;   // when the test was done; the source has no value
}

// "ever" = first occurrence at any time; "initial" = part of the initial treatment.
interface PatientTreatmentSummary {
  initial_dx: PatientDayDate;
  first_event: PatientDayDate;
  first_radiation_ever: PatientDayDate;
  initial_radiation: PatientDayDate;
  first_chemo_ever: PatientDayDate;
  initial_chemo: PatientDayDate;
  first_methotrexate_ever: PatientDayDate;
  had_initial_radiation: boolean;
  had_initial_chemo: boolean;
  had_initial_methotrexate: boolean;
  initial_treatment_order: string | null;
}

interface PatientCase {
  case_id: number;
  relationship: 'proband' | string; // relationship_to_proband code otherwise
  status_code: string;
  priority_code: string | null;
  case_type_code: string;
  case_type: 'somatic' | 'germline' | 'germline_family'; // as in the case list
  analysis_catalog_code: string | null;
  analysis_catalog_name: string | null;
  primary_condition_id: string | null;   // MONDO id
  primary_condition_name: string | null;
  ordering_organization_code: string | null; // "Req. By"
  ordering_organization_name: string | null;
  diagnosis_lab_code: string;
  updated_on: string;              // date-time, "Updated"
}

interface PatientInterpretation {
  origin: 'germline' | 'somatic';
  case_id: number;
  sequencing_id: number;
  locus_id: string;                // link to the variant entity
  hgvsg: string | null;
  symbol: string | null;           // gene of the interpreted transcript
  aa_change: string | null;        // on the interpreted transcript
  classification: string | null;   // germline: LOINC answer code (LA6668-3…); somatic: oncogenicity, as recorded
  analysis_catalog_code: string | null;
  analysis_catalog_name: string | null;
  updated_at: string;              // date-time, last interpretation date
}
```

Not in the contract yet, to be added without breaking anything: the tumor board reports (their view is not ready; B8 adds the list and the download endpoint), and the predisposition and clinical-trial models, once the other team's views are described. Until then those tabs have no API data. Laboratory reads `v_cbc_latest_results`, `v_lansky_karnofsky_latest` and `v_csf_results_latest_by_component`; CSF opening pressure has no source, and the cytology free text (`cytology_final_diagnosis`, `cytology_result_text`) is left out: it quotes the patient's name and MRN.

## Frontend alignment

The frontend (PR #1677, SJRA-1977) runs on mocks in `frontend/apps/patient/src/api/patient.ts`; these are the changes agreed on 2026-10-01 before it switches to the generated client.

| Topic | Current mock | Change |
| --- | --- | --- |
| Identifier | `patient_id` shown under the name plus a separate MRN column | One ID column from `patient_id` + `patient_id_type` |
| URL | Route and link built from `patient_id`; header title = URL param | Route `/patient/entity/:patientKey` from the row's `patient_key`; title from `patient_id` |
| Names | Always shown | "Restricted" with a lock when `can_read_phi` is false |
| Organization | Fixed `UCSF \| CHOP \| Seattle` site type | `organization_code` + `organization_name` strings |
| Codes | `sex: Female \| Male` | `gender`, `vital_status` lowercase codes; `cns_integrated_diagnosis` |
| Sidebar | Separate `fetchPatientSidebarInfo` call | `key_dates` inside `PatientEntity` |
| Key dates | `{ day, source }` | `{ day, date, source }`; `source` hard-coded `clinical` / `registry` |
| External records (TEFCA) | `{ organization, linked, connected }` | Not in the API: static card for the demo; a status enum if it ever becomes real |
