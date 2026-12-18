package starrocks

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/internal/utils"
	"golang.org/x/sync/errgroup"
	"gorm.io/gorm"
)

// PcxPatientsRepository reads the PCX 3.0 patient views. They are secured views read as the caller, so
// every row is already resolved for them: no PHI rule is applied here.
type PcxPatientsRepository struct {
	db *gorm.DB
}

func NewPcxPatientsRepository(db database.StarrocksDB) *PcxPatientsRepository {
	return &PcxPatientsRepository{db: db.DB}
}

var pcxViewMissingWarned sync.Map

// pcxViewMissing reports that the tenant lacks view, read as no patient: a tenant without PCX data has none. The
// warning, once per tenant and process, is the only sign left of a PCX tenant whose views were never loaded.
func pcxViewMissing(ctx context.Context, err error, view types.Table) bool {
	if !isUnknownTable(err, view.Name) {
		return false
	}
	tenant, _ := types.TenantFromContext(ctx)
	if _, warned := pcxViewMissingWarned.LoadOrStore(tenant, true); !warned {
		slog.WarnContext(ctx, "PCX view missing, read as no patient", slog.String("tenant", tenant), slog.Any("error", err))
	}
	return true
}

type pcxPatientListRow struct {
	types.PatientListItem
	TotalCount int64
}

// SearchPatients reads the page and the total in one query: every read of the view re-runs the grant
// lookups of the secured views it is built on.
func (r *PcxPatientsRepository) SearchPatients(ctx context.Context, query types.ListQuery) ([]types.PatientListItem, int64, error) {
	db := r.db.WithContext(ctx)
	matching := func() *gorm.DB {
		// patient_name only exists where the caller can read PHI, so a name criterion never matches a restricted patient.
		list := db.Table(types.PcxPatientListTable.TenantQualifiedName(ctx)).
			Select(fmt.Sprintf("*, CASE WHEN can_read_phi THEN concat(given_name, ' ', family_name) END AS patient_name, %s AS age_at_initial_dx_group", ageAtInitialDxGroupSQL))
		tx := db.Table(fmt.Sprintf("(?) %s", types.PcxPatientListTable.Alias), list)
		utils.AddWhere(query, tx)
		return tx
	}

	columns := make([]string, 0, len(query.SelectedFields())+1)
	for _, field := range query.SelectedFields() {
		columns = append(columns, fmt.Sprintf("%s.%s AS %s", field.Table.Alias, field.Name, field.GetAlias()))
	}
	columns = append(columns, "count(*) OVER () AS total_count")
	tx := matching().Select(columns)
	utils.AddPaginationAndSort(tx, query)

	rows := []pcxPatientListRow{}
	if err := tx.Find(&rows).Error; err != nil {
		if pcxViewMissing(ctx, err, types.PcxPatientListTable) {
			return []types.PatientListItem{}, 0, nil
		}
		return nil, 0, fmt.Errorf("error searching patients: %w", err)
	}

	patients := make([]types.PatientListItem, len(rows))
	for i, row := range rows {
		patients[i] = row.PatientListItem
	}
	if len(rows) > 0 {
		return patients, rows[0].TotalCount, nil
	}

	// A page past the last match has no row to carry the total.
	var count int64
	if err := matching().Count(&count).Error; err != nil {
		return nil, 0, fmt.Errorf("error counting patients: %w", err)
	}
	return patients, count, nil
}

// AutocompletePatients suggests identifiers that start with prefix and, where the caller can read PHI, full names
// with a word that starts with it: "pat" finds "William Patel". Case-insensitive; % and _ in prefix are literal.
// It reads the demographics view once, each patient unnested into one candidate per suggestion type.
func (r *PcxPatientsRepository) AutocompletePatients(ctx context.Context, prefix string, limit int) ([]types.AutocompleteResult, error) {
	db := r.db.WithContext(ctx)
	escaped := likeEscaper.Replace(strings.ToLower(prefix))

	results := []types.AutocompleteResult{}
	tx := db.Table(fmt.Sprintf("%s d, unnest(['patient_id', 'patient_name']) AS u(type)", types.PcxDemographicsTable.TenantQualifiedName(ctx))).
		Distinct("u.type AS type", "CASE u.type WHEN 'patient_id' THEN d.patient_id ELSE concat(d.given_name, ' ', d.family_name) END AS value").
		Where("(u.type = 'patient_id' AND lower(d.patient_id) LIKE ?) OR (u.type = 'patient_name' AND d.can_read_phi AND lower(concat(' ', d.given_name, ' ', d.family_name)) LIKE ?)",
			escaped+"%", "% "+escaped+"%").
		Order("value asc, type asc").Limit(limit)
	if err := tx.Find(&results).Error; err != nil {
		if pcxViewMissing(ctx, err, types.PcxDemographicsTable) {
			return []types.AutocompleteResult{}, nil
		}
		return nil, fmt.Errorf("error autocompleting patients: %w", err)
	}
	return results, nil
}

var likeEscaper = strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)

// HPO onset groups. Negative and non-numeric ages are already NULL in the view, so antenatal cannot be told apart.
const ageAtInitialDxGroupSQL = `CASE WHEN age_at_initial_dx_days IS NULL THEN 'unknown'
	WHEN age_at_initial_dx_days = 0 THEN 'congenital'
	WHEN age_at_initial_dx_days < 28 THEN 'neonatal'
	WHEN age_at_initial_dx_days < 365.25 THEN 'infantile'
	WHEN age_at_initial_dx_days < 5 * 365.25 THEN 'childhood'
	WHEN age_at_initial_dx_days < 16 * 365.25 THEN 'juvenile'
	WHEN age_at_initial_dx_days < 40 * 365.25 THEN 'young_adult'
	WHEN age_at_initial_dx_days < 60 * 365.25 THEN 'middle_age'
	ELSE 'senior' END`

var ageAtInitialDxGroups = []string{"congenital", "neonatal", "infantile", "childhood", "juvenile", "young_adult", "middle_age", "senior", "unknown"}

func booleanFilterSQL(column string) string {
	return fmt.Sprintf("CASE WHEN %s THEN 'true' WHEN NOT %s THEN 'false' END", column, column)
}

var booleanFilterLabels = map[string]string{"true": "Yes", "false": "No"}

// A patient without agents unnests to one NULL so the lateral join keeps them for the other filters.
const unnestedAgentsSQL = "unnest(CASE WHEN array_length(pl.chemotherapy_agents) > 0 THEN pl.chemotherapy_agents ELSE [CAST(NULL AS VARCHAR)] END)"

type pcxPatientFilterArrays struct {
	VitalStatus            *string
	CnsDiagnosisCategory   *string
	CnsIntegratedDiagnosis *string
	DiagnosisTypeCohort    *string
	GotRadiationEver       *string
	ChemotherapyAgents     *string
	Organizations          *string
}

// GetPatientsFilters returns the values of the list filters among the patients the caller can see, all from
// one scan of the view.
func (r *PcxPatientsRepository) GetPatientsFilters(ctx context.Context) (*types.PatientFilters, error) {
	db := r.db.WithContext(ctx)
	var arrays pcxPatientFilterArrays
	tx := db.Table(fmt.Sprintf("%s pl, %s AS u(agent)", types.PcxPatientListTable.TenantQualifiedName(ctx), unnestedAgentsSQL)).Select(fmt.Sprintf(`array_agg(DISTINCT vital_status) AS vital_status,
		array_agg(DISTINCT cns_diagnosis_category) AS cns_diagnosis_category,
		array_agg(DISTINCT cns_integrated_diagnosis) AS cns_integrated_diagnosis,
		array_agg(DISTINCT diagnosis_type_cohort) AS diagnosis_type_cohort,
		array_agg(DISTINCT %s) AS got_radiation_ever,
		array_agg(DISTINCT u.agent) AS chemotherapy_agents,
		array_agg(DISTINCT [organization_code, organization_name]) AS organizations`, booleanFilterSQL("got_radiation_ever")))
	if err := tx.Scan(&arrays).Error; err != nil {
		if pcxViewMissing(ctx, err, types.PcxPatientListTable) {
			return pcxPatientFilters(pcxPatientFilterArrays{})
		}
		return nil, fmt.Errorf("error fetching patient filters: %w", err)
	}
	return pcxPatientFilters(arrays)
}

func pcxPatientFilters(arrays pcxPatientFilterArrays) (*types.PatientFilters, error) {
	filters := types.PatientFilters{AgeAtInitialDxGroup: []types.FiltersValue{}}
	for _, group := range ageAtInitialDxGroups {
		filters.AgeAtInitialDxGroup = append(filters.AgeAtInitialDxGroup, types.FiltersValue{Key: group})
	}
	var err error
	if filters.VitalStatus, err = filterValues(arrays.VitalStatus); err != nil {
		return nil, fmt.Errorf("error reading patient filter vital_status: %w", err)
	}
	if filters.CnsDiagnosisCategory, err = filterValues(arrays.CnsDiagnosisCategory); err != nil {
		return nil, fmt.Errorf("error reading patient filter cns_diagnosis_category: %w", err)
	}
	if filters.CnsIntegratedDiagnosis, err = filterValues(arrays.CnsIntegratedDiagnosis); err != nil {
		return nil, fmt.Errorf("error reading patient filter cns_integrated_diagnosis: %w", err)
	}
	if filters.DiagnosisTypeCohort, err = filterValues(arrays.DiagnosisTypeCohort); err != nil {
		return nil, fmt.Errorf("error reading patient filter diagnosis_type_cohort: %w", err)
	}
	if filters.ChemotherapyAgents, err = filterValues(arrays.ChemotherapyAgents); err != nil {
		return nil, fmt.Errorf("error reading patient filter chemotherapy_agents: %w", err)
	}
	if filters.GotRadiationEver, err = filterValues(arrays.GotRadiationEver); err != nil {
		return nil, fmt.Errorf("error reading patient filter got_radiation_ever: %w", err)
	}
	sort.SliceStable(filters.GotRadiationEver, func(i, j int) bool {
		return filters.GotRadiationEver[i].Key > filters.GotRadiationEver[j].Key
	})
	for i := range filters.GotRadiationEver {
		filters.GotRadiationEver[i].Label = booleanFilterLabels[filters.GotRadiationEver[i].Key]
	}
	if filters.OrganizationCode, err = organizationFilterValues(arrays.Organizations); err != nil {
		return nil, fmt.Errorf("error reading patient filter organization_code: %w", err)
	}
	return &filters, nil
}

type pcxPatientIdentifier struct {
	organizationCode, patientIDType, patientID string
}

// pcxDayDate selects an age column as text (the views mix INT and VARCHAR with sentinels) and a date column as a
// DATE, NULL when it is not one.
func pcxDayDate(ageColumn, dateColumn, as string) string {
	return fmt.Sprintf("CAST(%s AS VARCHAR) AS %s_day, CAST(%s AS DATE) AS %s_date", ageColumn, as, dateColumn, as)
}

func dayDate(day *string, date *types.DateISO8601) types.PatientDayDate {
	return types.PatientDayDate{Day: pcxDay(day), Date: date}
}

// GetPatient returns the header, sidebar and overview of patient_key, nil when the key matches no patient the caller
// can see. Every view is read as the caller, with the identifier the caller sees, so PHI is already resolved per row.
// It does not read the list view: one row of it costs every secured view it joins.
func (r *PcxPatientsRepository) GetPatient(ctx context.Context, patientKey string) (*types.PatientEntity, error) {
	id, err := r.patientIdentifier(ctx, patientKey)
	if err != nil || id == nil {
		return nil, err
	}
	patient := types.PatientEntity{PatientIdentity: types.PatientIdentity{
		PatientKey: patientKey, OrganizationCode: id.organizationCode, PatientIDType: id.patientIDType, PatientID: id.patientID,
	}}
	g, gctx := errgroup.WithContext(ctx)
	db := r.db.WithContext(gctx)
	g.Go(func() error { return fillPcxDemographics(gctx, db, *id, &patient) })
	g.Go(func() (err error) {
		patient.VitalStatus, patient.VitalStatusAt, err = pcxVitalStatus(gctx, db, *id)
		return err
	})
	g.Go(func() (err error) {
		patient.Events, err = pcxEvents(gctx, db, *id)
		return err
	})
	g.Go(func() (err error) {
		patient.TreatmentSummary, err = pcxTreatmentSummary(gctx, db, *id)
		return err
	})
	g.Go(func() (err error) {
		patient.InitialTumorResections, err = pcxInitialTumorResections(gctx, db, *id)
		return err
	})
	g.Go(func() (err error) {
		reportURL, err := pcxProcessingReportURL(gctx, db, *id)
		patient.HasProcessingReport = reportURL != nil
		return err
	})
	if err := g.Wait(); err != nil {
		return nil, err
	}
	if initial := pcxInitialEvent(patient.Events); initial != nil {
		patient.CnsIntegratedDiagnosis, patient.CnsIntegratedDiagnosisSource = initial.CnsIntegratedDiagnosis, initial.CnsIntegratedDiagnosisSource
	}
	patient.KeyDates = pcxKeyDates(patient.TreatmentSummary, patient.Events, patient.VitalStatusAt)
	return &patient, nil
}

// patientIdentifier resolves patient_key through the key view alone, nil when the caller cannot see the patient.
func (r *PcxPatientsRepository) patientIdentifier(ctx context.Context, patientKey string) (*pcxPatientIdentifier, error) {
	var rows []struct {
		OrganizationCode string
		PatientIDType    string
		PatientID        string
	}
	tx := r.db.WithContext(ctx).Table(types.PcxPatientKeyTable.TenantQualifiedName(ctx)).
		Select("organization_code, patient_id_type, patient_id").Where("patient_key = ?", patientKey).Limit(1)
	if err := tx.Find(&rows).Error; err != nil {
		if pcxViewMissing(ctx, err, types.PcxPatientKeyTable) {
			return nil, nil
		}
		return nil, fmt.Errorf("error fetching patient key: %w", err)
	}
	if len(rows) == 0 {
		return nil, nil
	}
	return &pcxPatientIdentifier{rows[0].OrganizationCode, rows[0].PatientIDType, rows[0].PatientID}, nil
}

// OrgsForPatientKey returns the organization of the patient, none for an unknown key.
func (r *PcxPatientsRepository) OrgsForPatientKey(ctx context.Context, patientKey string) ([]string, error) {
	id, err := r.patientIdentifier(ctx, patientKey)
	if err != nil || id == nil {
		return []string{}, err
	}
	return []string{id.organizationCode}, nil
}

func (r *PcxPatientsRepository) GetPatientTreatments(ctx context.Context, patientKey string) (*types.PatientTreatments, error) {
	id, err := r.patientIdentifier(ctx, patientKey)
	if err != nil || id == nil {
		return nil, err
	}
	var treatments types.PatientTreatments
	g, gctx := errgroup.WithContext(ctx)
	db := r.db.WithContext(gctx)
	g.Go(func() (err error) {
		treatments.Surgeries, err = pcxSurgeries(gctx, db, *id)
		return err
	})
	g.Go(func() (err error) {
		treatments.Radiations, err = pcxRadiations(gctx, db, *id)
		return err
	})
	g.Go(func() (err error) {
		treatments.Therapies, err = pcxTherapies(gctx, db, *id)
		return err
	})
	if err := g.Wait(); err != nil {
		return nil, err
	}
	treatments.TrialEnrollments = pcxTrialEnrollments(treatments.Therapies)
	return &treatments, nil
}

func (r *PcxPatientsRepository) GetPatientLaboratory(ctx context.Context, patientKey string) (*types.PatientLaboratory, error) {
	id, err := r.patientIdentifier(ctx, patientKey)
	if err != nil || id == nil {
		return nil, err
	}
	var laboratory types.PatientLaboratory
	g, gctx := errgroup.WithContext(ctx)
	db := r.db.WithContext(gctx)
	g.Go(func() (err error) {
		laboratory.Cbc, err = pcxCbc(gctx, db, *id)
		return err
	})
	g.Go(func() (err error) {
		laboratory.PerformanceStatus, err = pcxPerformanceStatus(gctx, db, *id)
		return err
	})
	g.Go(func() (err error) {
		laboratory.Csf, err = pcxCsf(gctx, db, *id)
		return err
	})
	if err := g.Wait(); err != nil {
		return nil, err
	}
	return &laboratory, nil
}

func (r *PcxPatientsRepository) GetPatientImaging(ctx context.Context, patientKey string) (*types.PatientImaging, error) {
	id, err := r.patientIdentifier(ctx, patientKey)
	if err != nil || id == nil {
		return nil, err
	}
	sessions, err := pcxImaging(ctx, r.db.WithContext(ctx), *id)
	if err != nil {
		return nil, err
	}
	return &types.PatientImaging{Sessions: sessions}, nil
}

func (r *PcxPatientsRepository) GetPatientTrialEligibilities(ctx context.Context, patientKey string) (*types.PatientTrialEligibilities, error) {
	id, err := r.patientIdentifier(ctx, patientKey)
	if err != nil || id == nil {
		return nil, err
	}
	var rows []struct {
		VariableName     string
		EligibilityValue string
		GeneratedValue   *string
		Confidence       *string
		ReviewStatus     *string
		Reasoning        *string
		BrimURL          *string `gorm:"column:brim_url"`
		BrimLoadedAt     time.Time
	}
	// BRIM writes '' for an unreviewed verdict, not NULL.
	tx := pcxView(ctx, r.db.WithContext(ctx), types.PcxPnoc035EligibilityTable, *id).
		Select("variable_name, eligibility_value, generated_value, confidence, nullif(review_status, '') AS review_status, reasoning, brim_url, brim_loaded_at").
		Order("brim_loaded_at DESC, variable_name")
	if err := tx.Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("error fetching patient trial eligibilities: %w", err)
	}
	assessments := make([]types.PatientTrialEligibility, len(rows))
	for i, row := range rows {
		assessments[i] = types.PatientTrialEligibility{VariableName: row.VariableName, Verdict: row.EligibilityValue,
			GeneratedVerdict: row.GeneratedValue, Confidence: row.Confidence, ReviewStatus: row.ReviewStatus,
			Reasoning: row.Reasoning, BrimURL: row.BrimURL, LoadedAt: row.BrimLoadedAt}
	}
	return &types.PatientTrialEligibilities{Assessments: assessments}, nil
}

func (r *PcxPatientsRepository) GetPatientTumorBoard(ctx context.Context, patientKey string) (*types.PatientTumorBoard, error) {
	id, err := r.patientIdentifier(ctx, patientKey)
	if err != nil || id == nil {
		return nil, err
	}
	board := types.PatientTumorBoard{}
	g, gctx := errgroup.WithContext(ctx)
	db := r.db.WithContext(gctx)
	g.Go(func() (err error) {
		board.Sessions, err = pcxTumorBoardSessions(gctx, db, *id)
		return err
	})
	g.Go(func() (err error) {
		deckURL, err := pcxTumorBoardDeckURL(gctx, db, *id)
		board.HasDeck = deckURL != nil
		return err
	})
	if err := g.Wait(); err != nil {
		return nil, err
	}
	return &board, nil
}

// GetPatientTumorBoardDeckURL returns the S3 URL of the patient's deck, nil for an unknown key, without a deck or without
// PHI access.
func (r *PcxPatientsRepository) GetPatientTumorBoardDeckURL(ctx context.Context, patientKey string) (*string, error) {
	id, err := r.patientIdentifier(ctx, patientKey)
	if err != nil || id == nil {
		return nil, err
	}
	return pcxTumorBoardDeckURL(ctx, r.db.WithContext(ctx), *id)
}

// GetPatientTumorBoardReportURL returns the S3 URL of a session's report, nil for an unknown key or session, without a
// report or without PHI access.
func (r *PcxPatientsRepository) GetPatientTumorBoardReportURL(ctx context.Context, patientKey string, sessionID int) (*string, error) {
	id, err := r.patientIdentifier(ctx, patientKey)
	if err != nil || id == nil {
		return nil, err
	}
	var urls []string
	tx := pcxView(ctx, r.db.WithContext(ctx), types.PcxTumorBoardSessionTable, *id).
		Where("session_id = ? AND report_url IS NOT NULL", sessionID).Limit(1).Pluck("report_url", &urls)
	if tx.Error != nil {
		return nil, fmt.Errorf("error fetching tumor board report: %w", tx.Error)
	}
	if len(urls) == 0 {
		return nil, nil
	}
	return &urls[0], nil
}

func pcxTumorBoardSessions(ctx context.Context, db *gorm.DB, id pcxPatientIdentifier) ([]types.PatientTumorBoardSession, error) {
	var rows []struct {
		SessionID       int
		BoardDay        *string
		BoardDate       *types.DateISO8601
		Reason          *string
		Diagnosis       *string
		Consensus       *string
		Recommendations *string
		Status          *string
		ReportURL       *string `gorm:"column:report_url"`
	}
	tx := pcxView(ctx, db, types.PcxTumorBoardSessionTable, id).
		Select("session_id, " + pcxDayDate("age_at_tumor_board_days", "tumor_board_date", "board") +
			", reason, diagnosis, consensus, recommendations, status, report_url").
		Order("age_at_tumor_board_days IS NULL, age_at_tumor_board_days DESC, session_id DESC")
	if err := tx.Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("error fetching patient tumor board sessions: %w", err)
	}
	sessions := make([]types.PatientTumorBoardSession, len(rows))
	for i, row := range rows {
		sessions[i] = types.PatientTumorBoardSession{PatientDayDate: dayDate(row.BoardDay, row.BoardDate), SessionID: row.SessionID,
			Reason: row.Reason, Diagnosis: row.Diagnosis, Consensus: row.Consensus,
			Recommendations: pcxList(row.Recommendations, ";"), Status: row.Status, HasReport: row.ReportURL != nil}
	}
	return sessions, nil
}

func pcxTumorBoardDeckURL(ctx context.Context, db *gorm.DB, id pcxPatientIdentifier) (*string, error) {
	var urls []string
	tx := pcxView(ctx, db, types.PcxTumorBoardDeckTable, id).Where("deck_url IS NOT NULL").Limit(1).Pluck("deck_url", &urls)
	if tx.Error != nil {
		return nil, fmt.Errorf("error fetching tumor board deck: %w", tx.Error)
	}
	if len(urls) == 0 {
		return nil, nil
	}
	return &urls[0], nil
}

// GetPatientProcessingReportURL returns the S3 URL of the patient's CHARM processing report, nil
// for an unknown key, without a report or without PHI access.
func (r *PcxPatientsRepository) GetPatientProcessingReportURL(ctx context.Context, patientKey string) (*string, error) {
	id, err := r.patientIdentifier(ctx, patientKey)
	if err != nil || id == nil {
		return nil, err
	}
	return pcxProcessingReportURL(ctx, r.db.WithContext(ctx), *id)
}

func pcxProcessingReportURL(ctx context.Context, db *gorm.DB, id pcxPatientIdentifier) (*string, error) {
	var urls []string
	tx := pcxView(ctx, db, types.PcxProcessingReportTable, id).Where("report_url IS NOT NULL").Limit(1).Pluck("report_url", &urls)
	if tx.Error != nil {
		return nil, fmt.Errorf("error fetching processing report: %w", tx.Error)
	}
	if len(urls) == 0 {
		return nil, nil
	}
	return &urls[0], nil
}

func (r *PcxPatientsRepository) GetPatientExternalRecords(ctx context.Context, patientKey string) (*types.PatientExternalRecords, error) {
	id, err := r.patientIdentifier(ctx, patientKey)
	if err != nil || id == nil {
		return nil, err
	}
	var rows []struct {
		HinOrgName    string
		Network       *string
		ClassName     string
		TypeName      string
		DocumentCount *int
	}
	tx := pcxView(ctx, r.db.WithContext(ctx), types.PcxHinExchangeTable, *id).
		Select("hin_org_name, network, coalesce(document_class_name, document_type_name, '') AS class_name, " +
			"coalesce(document_type_name, document_class_name, '') AS type_name, document_count").
		Order("document_count DESC, type_name")
	if err := tx.Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("error fetching patient exchanges: %w", err)
	}

	byName := map[string]*types.PatientExchangeOrganization{}
	classes := map[string]map[string]*types.PatientDocumentClass{}
	organization := func(name string) *types.PatientExchangeOrganization {
		if o, ok := byName[name]; ok {
			return o
		}
		o := &types.PatientExchangeOrganization{Name: name}
		byName[name], classes[name] = o, map[string]*types.PatientDocumentClass{}
		return o
	}
	records := types.PatientExternalRecords{Organizations: []types.PatientExchangeOrganization{}}
	distinctClasses := map[string]bool{}
	for _, row := range rows {
		o := organization(row.HinOrgName)
		if o.Network == nil {
			o.Network = row.Network
		}
		if row.DocumentCount == nil {
			continue
		}
		count := *row.DocumentCount
		c, ok := classes[row.HinOrgName][row.ClassName]
		if !ok {
			c = &types.PatientDocumentClass{Name: row.ClassName, Types: []types.PatientDocumentType{}}
			classes[row.HinOrgName][row.ClassName] = c
		}
		c.Types = append(c.Types, types.PatientDocumentType{Name: row.TypeName, DocumentCount: count})
		c.DocumentCount += count
		o.DocumentCount += count
		records.DocumentCount += count
		distinctClasses[row.ClassName] = true
	}
	for name, o := range byName {
		o.DocumentClasses = []types.PatientDocumentClass{}
		for _, c := range classes[name] {
			if len(c.Types) == 1 && c.Types[0].Name == c.Name {
				c.Types = []types.PatientDocumentType{}
			}
			o.DocumentClasses = append(o.DocumentClasses, *c)
		}
		sort.Slice(o.DocumentClasses, func(i, j int) bool {
			a, b := o.DocumentClasses[i], o.DocumentClasses[j]
			if a.DocumentCount != b.DocumentCount {
				return a.DocumentCount > b.DocumentCount
			}
			return a.Name < b.Name
		})
		records.Organizations = append(records.Organizations, *o)
	}
	sort.Slice(records.Organizations, func(i, j int) bool {
		a, b := records.Organizations[i], records.Organizations[j]
		if a.DocumentCount != b.DocumentCount {
			return a.DocumentCount > b.DocumentCount
		}
		return a.Name < b.Name
	})
	records.OrganizationCount = len(records.Organizations)
	records.DocumentClassCount = len(distinctClasses)
	return &records, nil
}

func (r *PcxPatientsRepository) GetPatientGenomics(ctx context.Context, patientKey string) (*types.PatientGenomics, error) {
	id, err := r.patientIdentifier(ctx, patientKey)
	if err != nil || id == nil {
		return nil, err
	}
	radiantPatientID, err := pcxRadiantPatientID(ctx, r.db.WithContext(ctx), *id)
	if err != nil {
		return nil, err
	}
	cases, err := r.patientCases(ctx, radiantPatientID)
	if err != nil {
		return nil, err
	}
	caseIDs := make([]int, len(cases))
	for i, c := range cases {
		caseIDs[i] = c.CaseID
	}
	interpretations, err := r.patientInterpretations(ctx, caseIDs)
	if err != nil {
		return nil, err
	}
	return &types.PatientGenomics{Cases: cases, Interpretations: interpretations}, nil
}

func pcxView(ctx context.Context, db *gorm.DB, table types.Table, id pcxPatientIdentifier) *gorm.DB {
	return db.Table(table.TenantQualifiedName(ctx)).
		Where("organization_code = ? AND patient_id_type = ? AND patient_id = ?", id.organizationCode, id.patientIDType, id.patientID)
}

// pcxPatientKeysByRadiantPatientID maps portal patient ids to the patient_key of the PCX patients the caller can see.
func pcxPatientKeysByRadiantPatientID(ctx context.Context, db *gorm.DB, radiantPatientIDs []int) (map[int]string, error) {
	var rows []struct {
		RadiantPatientID int
		PatientKey       string
	}
	tx := db.Table(types.PcxPatientKeyTable.TenantQualifiedName(ctx)).
		Select("radiant_patient_id, patient_key").
		Where("radiant_patient_id IN ?", radiantPatientIDs)
	if err := tx.Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("error fetching patient keys: %w", err)
	}
	keys := make(map[int]string, len(rows))
	for _, row := range rows {
		keys[row.RadiantPatientID] = row.PatientKey
	}
	return keys, nil
}

func pcxRadiantPatientID(ctx context.Context, db *gorm.DB, id pcxPatientIdentifier) (*int, error) {
	var rows []struct{ RadiantPatientID *int }
	if err := pcxView(ctx, db, types.PcxDemographicsTable, id).Select("radiant_patient_id").Limit(1).Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("error fetching patient radiant_patient_id: %w", err)
	}
	if len(rows) == 0 {
		return nil, nil
	}
	return rows[0].RadiantPatientID, nil
}

// fillPcxDemographics converts birth_year and gender as the list view does.
func fillPcxDemographics(ctx context.Context, db *gorm.DB, id pcxPatientIdentifier, p *types.PatientEntity) error {
	var rows []struct {
		OrganizationName    string
		RadiantPatientID    *int
		GivenName           string
		FamilyName          string
		CanReadPhi          bool
		BirthYear           *int
		Gender              string
		BirthDate           *types.DateISO8601
		Race                *string
		Ethnicity           *string
		AddressPostalCode   *string
		DiagnosisTypeCohort *string
		DataTypeCohort      *string
	}
	tx := pcxView(ctx, db, types.PcxDemographicsTable, id).
		Select("organization_name, radiant_patient_id, given_name, family_name, can_read_phi, CAST(birth_year AS INT) AS birth_year, " +
			"replace(lower(gender), ' ', '_') AS gender, CAST(birth_date AS DATE) AS birth_date, race, ethnicity, address_postal_code, " +
			"diagnosis_type_cohort, data_type_cohort").Limit(1)
	if err := tx.Find(&rows).Error; err != nil {
		return fmt.Errorf("error fetching patient demographics: %w", err)
	}
	if len(rows) == 1 {
		row := rows[0]
		p.OrganizationName, p.RadiantPatientID, p.GivenName, p.FamilyName = row.OrganizationName, row.RadiantPatientID, row.GivenName, row.FamilyName
		p.CanReadPhi, p.BirthYear, p.Gender = row.CanReadPhi, row.BirthYear, row.Gender
		p.BirthDate, p.Race, p.Ethnicity, p.PostalCode = row.BirthDate, row.Race, row.Ethnicity, row.AddressPostalCode
		p.DiagnosisTypeCohort, p.DataTypeCohort = row.DiagnosisTypeCohort, row.DataTypeCohort
	}
	return nil
}

func pcxVitalStatus(ctx context.Context, db *gorm.DB, id pcxPatientIdentifier) (string, types.PatientDayDate, error) {
	var rows []struct {
		VitalStatus string
		VitalDay    *string
		VitalDate   *types.DateISO8601
	}
	tx := pcxView(ctx, db, types.PcxPatientLevelTable, id).
		Select("lower(vital_status) AS vital_status, " + pcxDayDate("age_at_vital_status_days", "vital_status_date", "vital")).Limit(1)
	if err := tx.Find(&rows).Error; err != nil {
		return "", types.PatientDayDate{}, fmt.Errorf("error fetching patient vital status: %w", err)
	}
	if len(rows) == 0 {
		return "", types.PatientDayDate{}, nil
	}
	return rows[0].VitalStatus, dayDate(rows[0].VitalDay, rows[0].VitalDate), nil
}

// pcxInitialEvent picks the diagnosis the list view shows: the earliest initial CNS tumor event, an unknown day last,
// then by diagnosis, category and source, in the list view's order.
func pcxInitialEvent(events []types.PatientEvent) *types.PatientEvent {
	var initial *types.PatientEvent
	for i := range events {
		event := &events[i]
		if event.EventType != "initial_cns_tumor" {
			continue
		}
		if initial == nil || pcxEventBefore(event, initial) {
			initial = event
		}
	}
	return initial
}

func pcxEventBefore(a, b *types.PatientEvent) bool {
	if (a.Day == nil) != (b.Day == nil) {
		return a.Day != nil
	}
	if a.Day != nil && *a.Day != *b.Day {
		return *a.Day < *b.Day
	}
	if c := pcxCompareNullFirst(a.CnsIntegratedDiagnosis, b.CnsIntegratedDiagnosis); c != 0 {
		return c < 0
	}
	if c := pcxCompareNullFirst(a.CnsDiagnosisCategory, b.CnsDiagnosisCategory); c != 0 {
		return c < 0
	}
	return pcxCompareNullFirst(a.CnsIntegratedDiagnosisSource, b.CnsIntegratedDiagnosisSource) < 0
}

// pcxCompareNullFirst sorts NULL first, as StarRocks sorts NULL first in ascending order.
func pcxCompareNullFirst(a, b *string) int {
	switch {
	case a == nil && b == nil:
		return 0
	case a == nil:
		return -1
	case b == nil:
		return 1
	}
	return strings.Compare(*a, *b)
}

// pcxOrderByDay sorts on a day column of mixed INT/VARCHAR values: known days first, in order.
func pcxOrderByDay(column string) string {
	day := fmt.Sprintf("CASE WHEN CAST(%s AS VARCHAR) REGEXP '^[0-9]+$' THEN CAST(%s AS BIGINT) END", column, column)
	return fmt.Sprintf("%s IS NULL, %s", day, day)
}

func pcxEvents(ctx context.Context, db *gorm.DB, id pcxPatientIdentifier) ([]types.PatientEvent, error) {
	var rows []struct {
		EventType                    *string
		EventDay                     *string
		EventDate                    *types.DateISO8601
		CnsDiagnosisCategory         *string
		CnsIntegratedDiagnosis       *string
		CnsIntegratedDiagnosisSource *string
		TumorLocations               *string
		TumorLocationOther           *string
		Metastasis                   *string
		MetastasisLocation           *string
		MetastasisLocationOther      *string
	}
	tx := pcxView(ctx, db, types.PcxEventLevelTable, id).
		Select("event_type, " + pcxDayDate("age_at_event_days", "event_date", "event") + ", cns_diagnosis_category, " +
			"cns_integrated_diagnosis, cns_integrated_diagnosis_source, tumor_locations, tumor_location_other, metastasis, " +
			"metastasis_location, metastasis_location_other").
		// Careful: the patient page shows the first initial CNS tumor event of this list as the initial diagnosis, so this
		// order must elect the event pcxInitialEvent and the list view elect. Change all three together.
		Order(pcxOrderByDay("age_at_event_days") + ", event_type, cns_integrated_diagnosis, cns_diagnosis_category, cns_integrated_diagnosis_source")
	if err := tx.Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("error fetching patient events: %w", err)
	}
	events := make([]types.PatientEvent, len(rows))
	for i, row := range rows {
		eventType, err := pcxEventType(row.EventType)
		if err != nil {
			return nil, err
		}
		events[i] = types.PatientEvent{
			PatientDayDate: dayDate(row.EventDay, row.EventDate), EventType: eventType,
			CnsDiagnosisCategory: row.CnsDiagnosisCategory, CnsIntegratedDiagnosis: row.CnsIntegratedDiagnosis,
			CnsIntegratedDiagnosisSource: row.CnsIntegratedDiagnosisSource,
			TumorLocations:               pcxList(row.TumorLocations, ";"), TumorLocationOther: row.TumorLocationOther,
			Metastasis: row.Metastasis, MetastasisLocations: pcxList(row.MetastasisLocation, ";"),
			MetastasisLocationOther: row.MetastasisLocationOther,
		}
	}
	return events, nil
}

func pcxSurgeries(ctx context.Context, db *gorm.DB, id pcxPatientIdentifier) ([]types.PatientSurgery, error) {
	var rows []struct {
		SurgeryDay             *string
		SurgeryDate            *types.DateISO8601
		ExtentOfTumorResection *string
		IsInitialTreatment     *string
		BrimURL                *string `gorm:"column:brim_url"`
	}
	tx := pcxView(ctx, db, types.PcxSurgeryLevelTable, id).
		Select(pcxDayDate("age_at_surgery_days", "surgery_date", "surgery") + ", extent_of_tumor_resection, is_initial_treatment, brim_url").
		Order(pcxOrderByDay("age_at_surgery_days"))
	if err := tx.Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("error fetching patient surgeries: %w", err)
	}
	surgeries := make([]types.PatientSurgery, len(rows))
	for i, row := range rows {
		surgeries[i] = types.PatientSurgery{PatientDayDate: dayDate(row.SurgeryDay, row.SurgeryDate),
			ExtentOfTumorResection: row.ExtentOfTumorResection, IsInitialTreatment: pcxYesNo(row.IsInitialTreatment),
			EvidenceURL: row.BrimURL}
	}
	return surgeries, nil
}

func pcxInitialTumorResections(ctx context.Context, db *gorm.DB, id pcxPatientIdentifier) ([]string, error) {
	var rows []struct {
		ExtentOfTumorResection *string
		IsInitialTreatment     *string
	}
	tx := pcxView(ctx, db, types.PcxSurgeryLevelTable, id).
		Select("extent_of_tumor_resection, is_initial_treatment").
		Order(pcxOrderByDay("age_at_surgery_days"))
	if err := tx.Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("error fetching patient initial tumor resections: %w", err)
	}
	resections := []string{}
	for _, row := range rows {
		if initial := pcxYesNo(row.IsInitialTreatment); initial != nil && *initial && row.ExtentOfTumorResection != nil {
			resections = append(resections, *row.ExtentOfTumorResection)
		}
	}
	return resections, nil
}

func pcxRadiations(ctx context.Context, db *gorm.DB, id pcxPatientIdentifier) ([]types.PatientRadiation, error) {
	var rows []struct {
		StartDay                    *string
		StartDate                   *types.DateISO8601
		StopDay                     *string
		StopDate                    *types.DateISO8601
		RadiationSite               *string
		RadiationSiteOther          *string
		RadiationType               *string
		RadiationTypeOther          *string
		TotalRadiationDose          *string
		TotalRadiationDoseUnit      *string
		TotalRadiationDoseFocal     *string
		TotalRadiationDoseFocalUnit *string
		IsInitialTreatment          *string
	}
	tx := pcxView(ctx, db, types.PcxRadiationLevelTable, id).
		Select(pcxDayDate("age_at_radiation_start_days", "radiation_start_date", "start") + ", " +
			pcxDayDate("age_at_radiation_stop_days", "radiation_stop_date", "stop") + ", radiation_site, radiation_site_other, " +
			"radiation_type, radiation_type_other, CAST(total_radiation_dose AS VARCHAR) AS total_radiation_dose, " +
			"total_radiation_dose_unit, CAST(total_radiation_dose_focal AS VARCHAR) AS total_radiation_dose_focal, " +
			"total_radiation_dose_focal_unit, is_initial_treatment").
		Order(pcxOrderByDay("age_at_radiation_start_days"))
	if err := tx.Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("error fetching patient radiations: %w", err)
	}
	radiations := make([]types.PatientRadiation, len(rows))
	for i, row := range rows {
		craniospinal := types.PatientDose{Value: row.TotalRadiationDose, Unit: row.TotalRadiationDoseUnit}
		primary := types.PatientDose{Value: row.TotalRadiationDoseFocal, Unit: row.TotalRadiationDoseFocalUnit}
		radiations[i] = types.PatientRadiation{
			Start: dayDate(row.StartDay, row.StartDate), Stop: dayDate(row.StopDay, row.StopDate),
			Site: row.RadiationSite, SiteOther: row.RadiationSiteOther, Type: row.RadiationType, TypeOther: row.RadiationTypeOther,
			CraniospinalDose: craniospinal, TotalPrimaryDose: primary, FocalBoostDose: pcxFocalBoost(craniospinal, primary),
			IsInitialTreatment: pcxYesNo(row.IsInitialTreatment),
		}
	}
	return radiations, nil
}

func pcxTherapies(ctx context.Context, db *gorm.DB, id pcxPatientIdentifier) ([]types.PatientTherapy, error) {
	var rows []struct {
		StartDay           *string
		StartDate          *types.DateISO8601
		StopDay            *string
		StopDate           *types.DateISO8601
		ProtocolNameAndArm *string
		ProtocolName       *string
		ProtocolArm        *string
		ChemotherapyType   *string
		ChemotherapyAgents *string
		IsInitialTreatment *string
	}
	tx := pcxView(ctx, db, types.PcxMedicalTherapyTable, id).
		Select(pcxDayDate("age_at_regimen_start_days", "regimen_start_date", "start") + ", " +
			pcxDayDate("age_at_regimen_stop_days", "regimen_stop_date", "stop") + ", protocol_name_and_arm, protocol_name, " +
			"protocol_arm, chemotherapy_type, chemotherapy_agents, is_initial_treatment").
		Order(pcxOrderByDay("age_at_regimen_start_days"))
	if err := tx.Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("error fetching patient therapies: %w", err)
	}
	therapies := make([]types.PatientTherapy, len(rows))
	for i, row := range rows {
		therapies[i] = types.PatientTherapy{
			Start: dayDate(row.StartDay, row.StartDate), Stop: dayDate(row.StopDay, row.StopDate),
			ProtocolNameAndArm: row.ProtocolNameAndArm, ProtocolName: row.ProtocolName, ProtocolArm: row.ProtocolArm,
			ChemotherapyType: row.ChemotherapyType, ChemotherapyAgents: pcxList(row.ChemotherapyAgents, ","),
			IsInitialTreatment: pcxYesNo(row.IsInitialTreatment),
		}
	}
	return therapies, nil
}

func pcxImaging(ctx context.Context, db *gorm.DB, id pcxPatientIdentifier) ([]types.PatientImagingSession, error) {
	var rows []struct {
		SessionDay        *string
		SessionDate       *types.DateISO8601
		SessionID         string
		SessionName       string
		AnatomicalSite    *string
		ImagingModality   *string
		FlywheelURL       *string `gorm:"column:flywheel_url"`
		ClinicalReportURL *string `gorm:"column:clinical_report_url"`
	}
	tx := pcxView(ctx, db, types.PcxMriImagesTable, id).
		Select(pcxDayDate("age_at_session_days", "session_date", "session") + ", session_id, session_name, anatomical_site, " +
			"imaging_modality, flywheel_url, clinical_report_url").
		Order(pcxOrderByDay("age_at_session_days") + ", session_id")
	if err := tx.Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("error fetching patient imaging: %w", err)
	}
	sessions := make([]types.PatientImagingSession, len(rows))
	for i, row := range rows {
		sessions[i] = types.PatientImagingSession{PatientDayDate: dayDate(row.SessionDay, row.SessionDate),
			SessionID: row.SessionID, SessionName: row.SessionName, AnatomicalSite: row.AnatomicalSite,
			ImagingModality: row.ImagingModality, FlywheelURL: row.FlywheelURL,
			ClinicalReportURL: row.ClinicalReportURL}
	}
	return sessions, nil
}

func pcxTreatmentSummary(ctx context.Context, db *gorm.DB, id pcxPatientIdentifier) (*types.PatientTreatmentSummary, error) {
	var rows []struct {
		InitialDxDay              *string
		InitialDxDate             *types.DateISO8601
		FirstEventDay             *string
		FirstEventDate            *types.DateISO8601
		FirstRadiationEverDay     *string
		FirstRadiationEverDate    *types.DateISO8601
		InitialRadiationDay       *string
		InitialRadiationDate      *types.DateISO8601
		FirstChemoEverDay         *string
		FirstChemoEverDate        *types.DateISO8601
		InitialChemoDay           *string
		InitialChemoDate          *types.DateISO8601
		FirstMethotrexateEverDay  *string
		FirstMethotrexateEverDate *types.DateISO8601
		HadInitialRadiation       *string
		HadInitialChemo           *string
		HadInitialMethotrexate    *string
		InitialTreatmentOrder     *string
	}
	selects := []string{}
	for _, m := range []string{"initial_dx", "first_event", "first_radiation_ever", "initial_radiation", "first_chemo_ever",
		"initial_chemo", "first_methotrexate_ever"} {
		selects = append(selects, pcxDayDate("age_at_"+m+"_days", m+"_date", m))
	}
	tx := pcxView(ctx, db, types.PcxTreatmentSummaryTable, id).
		Select(strings.Join(selects, ", ") + ", had_initial_radiation, had_initial_chemo, had_initial_methotrexate, initial_treatment_order").
		Limit(1)
	if err := tx.Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("error fetching patient treatment summary: %w", err)
	}
	if len(rows) == 0 {
		return nil, nil
	}
	row := rows[0]
	yes := func(v *string) bool { b := pcxYesNo(v); return b != nil && *b }
	return &types.PatientTreatmentSummary{
		InitialDx:              dayDate(row.InitialDxDay, row.InitialDxDate),
		FirstEvent:             dayDate(row.FirstEventDay, row.FirstEventDate),
		FirstRadiationEver:     dayDate(row.FirstRadiationEverDay, row.FirstRadiationEverDate),
		InitialRadiation:       dayDate(row.InitialRadiationDay, row.InitialRadiationDate),
		FirstChemoEver:         dayDate(row.FirstChemoEverDay, row.FirstChemoEverDate),
		InitialChemo:           dayDate(row.InitialChemoDay, row.InitialChemoDate),
		FirstMethotrexateEver:  dayDate(row.FirstMethotrexateEverDay, row.FirstMethotrexateEverDate),
		HadInitialRadiation:    yes(row.HadInitialRadiation),
		HadInitialChemo:        yes(row.HadInitialChemo),
		HadInitialMethotrexate: yes(row.HadInitialMethotrexate),
		InitialTreatmentOrder:  row.InitialTreatmentOrder,
	}, nil
}

// pcxObserved selects the day and date of a component observed at <component>_observed_at.
func pcxObserved(component string) string {
	return pcxDayDate("age_at_"+component+"_days", component+"_observed_at", component)
}

func pcxCbc(ctx context.Context, db *gorm.DB, id pcxPatientIdentifier) (*types.PatientCbc, error) {
	var rows []struct {
		PanelDay                                            *string
		PanelDate                                           *types.DateISO8601
		WbcValue, HemoglobinValue, PlateletsValue, AncValue *float64
		WbcUnit, HemoglobinUnit, PlateletsUnit, AncUnit     *string
	}
	selects := []string{pcxDayDate("age_at_panel_days", "panel_observed_at", "panel")}
	for _, analyte := range []string{"wbc", "hemoglobin", "platelets", "anc"} {
		selects = append(selects, analyte+"_value", analyte+"_unit")
	}
	tx := pcxView(ctx, db, types.PcxCbcTable, id).Select(strings.Join(selects, ", ")).Limit(1)
	if err := tx.Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("error fetching patient cbc: %w", err)
	}
	if len(rows) == 0 {
		return nil, nil
	}
	row := rows[0]
	return &types.PatientCbc{
		PatientDayDate: dayDate(row.PanelDay, row.PanelDate),
		Wbc:            types.PatientLabResult{Value: row.WbcValue, Unit: row.WbcUnit},
		Hemoglobin:     types.PatientLabResult{Value: row.HemoglobinValue, Unit: row.HemoglobinUnit},
		Platelets:      types.PatientLabResult{Value: row.PlateletsValue, Unit: row.PlateletsUnit},
		Anc:            types.PatientLabResult{Value: row.AncValue, Unit: row.AncUnit},
	}, nil
}

// pcxPerformanceStatus: the view holds the latest score of either scale, a list so a score per scale fits later.
func pcxPerformanceStatus(ctx context.Context, db *gorm.DB, id pcxPatientIdentifier) ([]types.PatientPerformanceScore, error) {
	var rows []struct {
		Scale     *string
		Score     *int
		ScoreDay  *string
		ScoreDate *types.DateISO8601
		ScoreText *string
	}
	tx := pcxView(ctx, db, types.PcxPerformanceStatusTable, id).
		Select("scale, score, " + pcxDayDate("age_at_score_days", "scored_at", "score") + ", score_text").
		Where("score IS NOT NULL").
		Order(pcxOrderByDay("age_at_score_days") + ", scale")
	if err := tx.Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("error fetching patient performance status: %w", err)
	}
	scores := make([]types.PatientPerformanceScore, 0, len(rows))
	for _, row := range rows {
		scale, err := pcxPerformanceScale(row.Scale)
		if err != nil {
			slog.WarnContext(ctx, "skipping performance status score", slog.Any("error", err))
			continue
		}
		scores = append(scores, types.PatientPerformanceScore{PatientDayDate: dayDate(row.ScoreDay, row.ScoreDate),
			Scale: scale, Score: *row.Score, ScoreText: row.ScoreText})
	}
	return scores, nil
}

func pcxCsf(ctx context.Context, db *gorm.DB, id pcxPatientIdentifier) (*types.PatientCsf, error) {
	var rows []struct {
		ProteinDay, GlucoseDay, WbcDay, RbcDay                 *string
		ProteinDate, GlucoseDate, WbcDate, RbcDate             *types.DateISO8601
		ProteinDisplay, GlucoseDisplay, WbcDisplay, RbcDisplay *string
		ProteinValue, GlucoseValue, WbcValue, RbcValue         *float64
		ProteinComparator, GlucoseComparator                   *string
		ProteinUnit, GlucoseUnit, WbcUnit, RbcUnit             *string
		CytologyDay, CellFreeDnaDay                            *string
		CytologyDate, CellFreeDnaDate                          *types.DateISO8601
		CytologyTestName, MalignantCells                       *string
		CytologyEvidenceTier                                   *string
		MultiSpecimenReport                                    *bool
	}
	selects := []string{}
	for _, component := range []string{"protein", "glucose", "wbc", "rbc"} {
		selects = append(selects, pcxObserved(component), component+"_display", component+"_value", component+"_unit")
	}
	selects = append(selects, "protein_comparator", "glucose_comparator", pcxObserved("cytology"), pcxObserved("cell_free_dna"),
		"cytology_test_name", "malignant_cells", "cytology_evidence_tier", "multi_specimen_report")
	tx := pcxView(ctx, db, types.PcxCsfTable, id).Select(strings.Join(selects, ", ")).Limit(1)
	if err := tx.Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("error fetching patient csf: %w", err)
	}
	if len(rows) == 0 {
		return nil, nil
	}
	row := rows[0]
	return &types.PatientCsf{
		Protein: types.PatientCsfResult{PatientDayDate: dayDate(row.ProteinDay, row.ProteinDate), Display: row.ProteinDisplay,
			Value: row.ProteinValue, Comparator: row.ProteinComparator, Unit: row.ProteinUnit},
		Glucose: types.PatientCsfResult{PatientDayDate: dayDate(row.GlucoseDay, row.GlucoseDate), Display: row.GlucoseDisplay,
			Value: row.GlucoseValue, Comparator: row.GlucoseComparator, Unit: row.GlucoseUnit},
		Wbc: types.PatientCsfResult{PatientDayDate: dayDate(row.WbcDay, row.WbcDate), Display: row.WbcDisplay, Value: row.WbcValue,
			Unit: row.WbcUnit},
		Rbc: types.PatientCsfResult{PatientDayDate: dayDate(row.RbcDay, row.RbcDate), Display: row.RbcDisplay, Value: row.RbcValue,
			Unit: row.RbcUnit},
		Cytology: types.PatientCsfCytology{PatientDayDate: dayDate(row.CytologyDay, row.CytologyDate), TestName: row.CytologyTestName,
			MalignantCells: row.MalignantCells, EvidenceTier: row.CytologyEvidenceTier, MultiSpecimenReport: row.MultiSpecimenReport},
		CellFreeDna: dayDate(row.CellFreeDnaDay, row.CellFreeDnaDate),
	}, nil
}

// patientCases are the portal cases of the patient, as proband or as a family member. The family table also lists
// the proband of each case, hence the exclusion in the second part.
func (r *PcxPatientsRepository) patientCases(ctx context.Context, radiantPatientID *int) ([]types.PatientCase, error) {
	cases := []types.PatientCase{}
	if radiantPatientID == nil {
		return cases, nil
	}
	db := r.db.WithContext(ctx)
	caseTable := fmt.Sprintf("%s c", types.CaseTable.TenantQualifiedName(ctx))
	asProband := db.Table(caseTable).Select("c.id AS case_id, 'proband' AS relationship").Where("c.proband_id = ?", *radiantPatientID)
	asMember := db.Table(caseTable).
		Joins(fmt.Sprintf("JOIN %s f ON f.case_id = c.id", types.FamilyTable.TenantQualifiedName(ctx))).
		Select("c.id AS case_id, f.relationship_to_proband_code AS relationship").
		Where("f.family_member_id = ? AND f.family_member_id <> c.proband_id", *radiantPatientID)
	mondo := db.Table(types.MondoTable.TenantQualifiedName(ctx)).Select("id, max(name) AS name").Group("id")

	tx := db.Table("(? UNION ?) pc", asProband, asMember).
		Joins(fmt.Sprintf("JOIN %s ON c.id = pc.case_id", caseTable)).
		Joins(fmt.Sprintf("LEFT JOIN %s ca ON ca.id = c.analysis_catalog_id", types.AnalysisCatalogTable.TenantQualifiedName(ctx))).
		Joins("LEFT JOIN (?) mondo ON mondo.id = c.primary_condition", mondo).
		Joins(fmt.Sprintf("LEFT JOIN %s org ON org.code = c.ordering_organization_code AND org.tenant_code = c.tenant_code",
			types.OrganizationTable.TenantQualifiedName(ctx)))
	tx = withCaseSequencedMembersCount(ctx, db, tx).
		Select("pc.case_id, pc.relationship, c.status_code, c.priority_code, c.case_type_code, " + caseTypeColumn + ", " +
			"ca.code AS analysis_catalog_code, " + types.LocalizedName(ctx, "ca") + " AS analysis_catalog_name, c.primary_condition AS primary_condition_id, " +
			"mondo.name AS primary_condition_name, c.ordering_organization_code, org.name AS ordering_organization_name, " +
			"c.diagnosis_lab_code, c.updated_on").
		Order("c.updated_on desc, pc.case_id desc")
	if err := tx.Find(&cases).Error; err != nil {
		return nil, fmt.Errorf("error fetching patient cases: %w", err)
	}
	return cases, nil
}

// patientInterpretations are the germline and somatic interpretations of the given cases, latest first. Gene and
// amino acid change come from the interpreted transcript, not the picked consequence. The interpretation tables
// store case, sequencing and locus ids as text.
func (r *PcxPatientsRepository) patientInterpretations(ctx context.Context, caseIDs []int) ([]types.PatientInterpretation, error) {
	interpretations := []types.PatientInterpretation{}
	if len(caseIDs) == 0 {
		return interpretations, nil
	}
	db := r.db.WithContext(ctx)
	part := func(table types.Table, origin, classification string) *gorm.DB {
		return db.Table(fmt.Sprintf("%s i", table.TenantQualifiedName(ctx))).
			Joins(fmt.Sprintf("JOIN %s c ON c.id = CAST(i.case_id AS INT)", types.CaseTable.TenantQualifiedName(ctx))).
			Joins(fmt.Sprintf("LEFT JOIN %s ca ON ca.id = c.analysis_catalog_id", types.AnalysisCatalogTable.TenantQualifiedName(ctx))).
			Joins(fmt.Sprintf("LEFT JOIN %s v ON v.locus_id = CAST(i.locus_id AS BIGINT)", types.VariantTable.TenantQualifiedName(ctx))).
			Joins(fmt.Sprintf("LEFT JOIN %s csq ON csq.locus_id = CAST(i.locus_id AS BIGINT) AND csq.transcript_id = i.transcript_id",
				types.ConsequenceTable.TenantQualifiedName(ctx))).
			Select(fmt.Sprintf("'%s' AS origin, CAST(i.case_id AS INT) AS case_id, CAST(i.sequencing_id AS INT) AS sequencing_id, "+
				"i.locus_id, v.hgvsg, csq.symbol, csq.aa_change, %s AS classification, ca.code AS analysis_catalog_code, "+
				"%s AS analysis_catalog_name, i.updated_at", origin, classification, types.LocalizedName(ctx, "ca"))).
			Where("CAST(i.case_id AS INT) IN ?", caseIDs)
	}
	tx := db.Table("(? UNION ALL ?) interpretations",
		part(types.InterpretationGermlineTable, "germline", "i.classification"),
		part(types.InterpretationSomaticTable, "somatic", "i.oncogenicity")).
		Order("updated_at desc, case_id desc, locus_id, origin")
	if err := tx.Find(&interpretations).Error; err != nil {
		return nil, fmt.Errorf("error fetching patient interpretations: %w", err)
	}
	return interpretations, nil
}

// pcxKeyDates: the initial diagnosis follows the list's age_at_initial_dx_days, the treatment summary's initial
// diagnosis when known, else the first Initial CNS Tumor event with a known day. The latest encounter is the last
// known vital status, which the source records at an encounter.
func pcxKeyDates(summary *types.PatientTreatmentSummary, events []types.PatientEvent, vitalStatusAt types.PatientDayDate) types.PatientKeyDates {
	keyDates := types.PatientKeyDates{
		InitialDiagnosis: types.PatientKeyDate{Source: "clinical"},
		LatestEncounter:  types.PatientKeyDate{PatientDayDate: vitalStatusAt, Source: "registry"},
	}
	for _, event := range events {
		if event.Day != nil && event.EventType == "initial_cns_tumor" {
			keyDates.InitialDiagnosis.PatientDayDate = event.PatientDayDate
			break
		}
	}
	if summary != nil && summary.InitialDx.Day != nil {
		keyDates.InitialDiagnosis.PatientDayDate = summary.InitialDx
	}
	return keyDates
}

// filterValues turns a JSON array of keys into sorted filter values, without nulls or empty keys.
func filterValues(raw *string) ([]types.FiltersValue, error) {
	values := []types.FiltersValue{}
	if raw == nil {
		return values, nil
	}
	var keys []*string
	if err := json.Unmarshal([]byte(*raw), &keys); err != nil {
		return nil, err
	}
	for _, key := range keys {
		if key != nil && *key != "" {
			values = append(values, types.FiltersValue{Key: *key})
		}
	}
	sort.Slice(values, func(i, j int) bool { return values[i].Key < values[j].Key })
	return values, nil
}

// organizationFilterValues turns a JSON array of [code, name] pairs into values labelled by name, one per code.
func organizationFilterValues(raw *string) ([]types.FiltersValue, error) {
	values := []types.FiltersValue{}
	if raw == nil {
		return values, nil
	}
	var pairs [][]*string
	if err := json.Unmarshal([]byte(*raw), &pairs); err != nil {
		return nil, err
	}
	indexByCode := map[string]int{}
	for _, pair := range pairs {
		if len(pair) != 2 || pair[0] == nil {
			continue
		}
		name := ""
		if pair[1] != nil {
			name = *pair[1]
		}
		i, seen := indexByCode[*pair[0]]
		if !seen {
			indexByCode[*pair[0]] = len(values)
			values = append(values, types.FiltersValue{Key: *pair[0], Label: name})
		} else if name > values[i].Label {
			values[i].Label = name
		}
	}
	sort.Slice(values, func(i, j int) bool {
		if values[i].Label != values[j].Label {
			return values[i].Label < values[j].Label
		}
		return values[i].Key < values[j].Key
	})
	return values, nil
}
