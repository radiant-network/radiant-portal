package starrocks

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"slices"
	"strings"

	"github.com/Goldziher/go-utils/sliceutils"
	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/internal/utils"
	"github.com/radiant-network/radiant-api/internal/utils/joins"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type CaseResult = types.CaseResult
type AutocompleteResult = types.AutocompleteResult
type CaseFilters = types.CaseFilters
type CaseEntity = types.CaseEntity
type CaseSequencingExperiment = types.CaseSequencingExperiment
type CasePatientClinicalInformation = types.CasePatientClinicalInformation
type CaseTask = types.CaseTask

type CasesRepository struct {
	db             *gorm.DB
	joiner         joins.Joiner
	pcxPatientKeys bool
}

func NewCasesRepository(db database.StarrocksDB) *CasesRepository {
	return &CasesRepository{db: db.DB, joiner: joins.Starrocks()}
}

// WithPcxPatientKeys makes the case entity carry each member's patient_key, read from the PCX views.
func (r *CasesRepository) WithPcxPatientKeys(enabled bool) *CasesRepository {
	r.pcxPatientKeys = enabled
	return r
}

// GetCaseType returns the case_type_code (e.g., "germline" or "somatic") for a
// case. Used by handlers that need to dispatch to type-specific logic without
// duplicating the lookup.
func (r *CasesRepository) GetCaseType(ctx context.Context, caseID int) (string, error) {
	var caseType string
	tx := r.db.WithContext(ctx).Table(types.CaseTable.TenantQualifiedName(ctx))
	tx = tx.Select("case_type_code").Where("id = ?", caseID)
	err := tx.Scan(&caseType).Error
	return caseType, err
}

func (r *CasesRepository) SearchCases(ctx context.Context, userQuery types.ListQuery) (*[]CaseResult, *int64, error) {
	var cases []CaseResult
	var count int64

	db := r.db.WithContext(ctx)
	tx, err := prepareQuery(ctx, userQuery, r)
	if err != nil {
		return nil, nil, fmt.Errorf("error during query preparation %w", err)
	}
	var columns = sliceutils.Map(userQuery.SelectedFields(), func(field types.Field, index int, slice []types.Field) string {
		return field.SelectSQL(ctx)
	})

	columns = append(columns, caseTypeColumn)
	columns = append(columns, "stg.case_id IS NOT NULL AS has_variants")
	// Group membership is many-to-many: a case in two of the requested groups would come back twice.
	if userQuery.HasFieldFromTables(types.CaseGroupTable) {
		tx = tx.Distinct(fmt.Sprintf("%s.id", types.CaseTable.Alias))
	}
	if err = tx.Count(&count).Error; err != nil {
		return nil, nil, fmt.Errorf("error counting cases: %w", err)
	}

	txStg := db.Table(fmt.Sprintf("%s chse", types.CaseHasSequencingExperimentTable.TenantQualifiedName(ctx)))
	txStg = txStg.Select("DISTINCT(chse.case_id)")
	txStg = txStg.Where("se.ingested_at IS NOT NULL AND (se.task_type = 'radiant_germline_annotation' OR se.task_type = 'radiant_germline_cnv_annotation' OR (se.task_type = 'alignment_germline_variant_calling' AND se.cnv_vcf_filepath IS NOT NULL) OR (se.task_type = 'radiant_somatic_annotation' AND se.histology_type = 'tumoral'))")
	txStg = txStg.Joins(fmt.Sprintf("JOIN %s se ON se.seq_id = chse.sequencing_experiment_id", types.SequencingTable.TenantQualifiedName(ctx)))

	tx = tx.Joins(fmt.Sprintf("LEFT JOIN (?) stg ON stg.case_id=%s.id", types.CaseTable.Alias), txStg)
	// Joined before the count by prepareQuery when the case type is filtered or sorted: the column reads the same join.
	if !userQuery.HasFieldFromTables(types.CaseMembersCountTable) {
		tx = withCaseSequencedMembersCount(ctx, db, tx)
	}
	// Selected only, never filtered or sorted on: joined after the count so it does not pay it, and only when
	// the Run column asks for it in additional_fields.
	if userQuery.HasFieldFromTables(types.CaseRunTable) {
		tx = r.joiner.CaseWithRuns(tx)
	}
	tx = tx.Select(columns)
	utils.AddPagination(tx, userQuery.Pagination())
	// Sorted on the select alias: under the DISTINCT of a case group filter, ORDER BY must name a selected column.
	utils.AddSortWithCaseSearchSQL(tx, userQuery, types.CaseComputedColumns{types.CaseTypeField.GetAlias(): types.CaseTypeField.GetAlias()})

	if err = tx.Find(&cases).Error; err != nil {
		return nil, nil, fmt.Errorf("error fetching cases: %w", err)
	}
	return &cases, &count, nil
}

func (r *CasesRepository) SearchById(ctx context.Context, prefix string, limit int) (*[]AutocompleteResult, error) {
	var autocompleteResult []AutocompleteResult
	db := r.db.WithContext(ctx)
	searchInput := fmt.Sprintf("%s%%", prefix)
	subQueryCaseId := db.Table(fmt.Sprintf("%s %s", types.CaseTable.TenantQualifiedName(ctx), types.CaseTable.Alias))
	subQueryCaseId = subQueryCaseId.Select("\"case_id\" as type, id as value")
	subQueryCaseId = subQueryCaseId.Where("CAST(id AS TEXT) LIKE ?", searchInput)

	subQueryProbandId := db.Table(fmt.Sprintf("%s %s", types.PatientTable.TenantQualifiedName(ctx), types.PatientTable.Alias))
	subQueryProbandId = subQueryProbandId.Select("\"patient_id\" as type, id as value")
	subQueryProbandId = subQueryProbandId.Where("CAST(id AS TEXT) LIKE ?", searchInput)

	subQueryOrgPatID := db.Table(fmt.Sprintf("%s %s", types.PatientTable.TenantQualifiedName(ctx), types.PatientTable.Alias))
	// A fixed type, as the other branches: the type is the case search field the suggestion filters on, and
	// the patient's identifier type ("1KGP", "JHN"...) is not one.
	subQueryOrgPatID = subQueryOrgPatID.Select(fmt.Sprintf("\"%s\" as type, submitter_patient_id as value", types.SubmitterPatientIdField.GetAlias()))
	subQueryOrgPatID = subQueryOrgPatID.Where("LOWER(submitter_patient_id) LIKE ?", strings.ToLower(searchInput))

	subQueryProbandSampleId := db.Table(fmt.Sprintf("(%s) %s", r.joiner.ProbandSamples(db), types.CaseProbandSampleTable.Alias))
	subQueryProbandSampleId = subQueryProbandSampleId.Select(fmt.Sprintf("\"%s\" as type, submitter_sample_id as value", types.CaseProbandSubmitterSampleIdsField.GetAlias()))
	subQueryProbandSampleId = subQueryProbandSampleId.Where("LOWER(submitter_sample_id) LIKE ?", strings.ToLower(searchInput))

	// A run with no case is not suggested. The UNION suggests a run shared by many cases once.
	subQueryRunName := db.Table(fmt.Sprintf("%s %s", types.SequencingExperimentTable.TenantQualifiedName(ctx), types.SequencingExperimentTable.Alias))
	subQueryRunName = subQueryRunName.Joins(fmt.Sprintf("INNER JOIN %s %s ON %s.sequencing_experiment_id = %s.id", types.CaseHasSequencingExperimentTable.TenantQualifiedName(ctx), types.CaseHasSequencingExperimentTable.Alias, types.CaseHasSequencingExperimentTable.Alias, types.SequencingExperimentTable.Alias))
	subQueryRunName = subQueryRunName.Select(fmt.Sprintf("\"%s\" as type, %s.run_name as value", types.CaseMemberRunNameField.GetAlias(), types.SequencingExperimentTable.Alias))
	subQueryRunName = subQueryRunName.Where(fmt.Sprintf("LOWER(%[1]s.run_name) LIKE ? AND %[1]s.run_name <> ''", types.SequencingExperimentTable.Alias), strings.ToLower(searchInput))

	// Exact matches first, then the types interleaved by the rank of the value within its type: a run sharing
	// its prefix with many case or patient ids still gets a place within the limit.
	union := db.Table("(? UNION ? UNION ? UNION ? UNION ?) autocompleteByIds", subQueryCaseId, subQueryProbandId, subQueryOrgPatID, subQueryProbandSampleId, subQueryRunName)
	union = union.Select("type, value, ROW_NUMBER() OVER (PARTITION BY type ORDER BY value) AS type_rank")
	tx := db.Table("(?) rankedAutocomplete", union).Select("type, value")
	tx = tx.Clauses(clause.OrderBy{Expression: clause.Expr{SQL: "CASE WHEN LOWER(value) = ? THEN 0 ELSE 1 END, type_rank, value, type", Vars: []interface{}{strings.ToLower(prefix)}}})
	tx = tx.Limit(limit)
	if err := tx.Find(&autocompleteResult).Error; err != nil {
		return nil, fmt.Errorf("error searching for case autocomplete: %w", err)
	}
	return &autocompleteResult, nil
}

func (r *CasesRepository) GetCasesFilters(ctx context.Context) (*CaseFilters, error) {
	db := r.db.WithContext(ctx)
	status, err := utils.GetFilter(db, types.StatusTable, "name_en", nil)
	if err != nil {
		return nil, err
	}

	priority, err := utils.GetFilter(db, types.PriorityTable, "name_en", nil)
	if err != nil {
		return nil, err
	}

	analysisCatalog, err := utils.GetLocalizedFilter(db, types.AnalysisCatalogTable, nil)
	if err != nil {
		return nil, err
	}

	study, err := utils.GetFilter(db, types.StudyTable, "name", nil)
	if err != nil {
		return nil, err
	}

	caseCategory, err := utils.GetFilter(db, types.CaseCategoryTable, "name_en", nil)
	if err != nil {
		return nil, err
	}

	caseTypeCodes, err := utils.GetFilter(db, types.CaseTypeTable, "name_en", nil)
	if err != nil {
		return nil, err
	}

	isDiagnosisLabCondition := fmt.Sprintf("%s.category_code = 'diagnostic_laboratory'", types.SequencingLabTable.Alias)
	diagnosisLab, err := utils.GetFilter(db, types.SequencingLabTable, "name", &isDiagnosisLabCondition)
	if err != nil {
		return nil, err
	}

	isOrderingOrg := fmt.Sprintf("%s.category_code IN ('healthcare_provider', 'research_institute')", types.OrderingOrganizationTable.Alias)
	orderingOrg, err := utils.GetFilter(db, types.OrderingOrganizationTable, "name", &isOrderingOrg)
	if err != nil {
		return nil, err
	}

	lifeStatus, err := utils.GetFilter(db, types.LifeStatusTable, "name_en", nil)
	if err != nil {
		return nil, err
	}

	// Uploaded panels are gene lists for the variant filter, not prescriptions: no case uses them.
	isPrescriptionPanel := fmt.Sprintf("%s.type_code <> '%s'", types.PanelTable.Alias, types.PanelTypeUploaded)
	panel, err := utils.GetLocalizedFilter(db, types.PanelTable, &isPrescriptionPanel)
	if err != nil {
		return nil, err
	}

	return &CaseFilters{
		Status:               status,
		Priority:             priority,
		AnalysisCatalog:      analysisCatalog,
		Study:                study,
		DiagnosisLab:         diagnosisLab,
		OrderingOrganization: orderingOrg,
		CaseCategory:         caseCategory,
		CaseType:             computedCaseTypes(caseTypeCodes),
		LifeStatus:           lifeStatus,
		Panel:                panel,
	}, nil
}

func (r *CasesRepository) GetCaseEntity(ctx context.Context, caseId int) (*CaseEntity, error) {
	caseEntity, err := r.retrieveCaseLevelData(ctx, caseId)
	if err != nil {
		return nil, fmt.Errorf("error fetching case level data: %w", err)
	}
	if caseEntity == nil {
		return nil, nil
	}

	sequencingExperiments, err := r.retrieveCaseSequencingExperiments(ctx, caseId)
	if err != nil {
		return nil, fmt.Errorf("error fetching sequencing experiments data: %w", err)
	}
	caseEntity.SequencingExperiments = *sequencingExperiments

	members, err := r.retrieveCasePatients(ctx, caseId)
	if err != nil {
		return nil, fmt.Errorf("error fetching members data: %w", err)
	}
	caseEntity.Members = *members

	tasks, err := r.retrieveCaseTasks(ctx, caseId)
	if err != nil {
		return nil, fmt.Errorf("error fetching tasks: %w", err)
	}
	caseEntity.Tasks = *tasks

	caseType := calculateCaseType(*caseEntity)
	caseEntity.CaseType = caseType

	return caseEntity, nil
}

func prepareQuery(ctx context.Context, userQuery types.Query, r *CasesRepository) (*gorm.DB, error) {
	tx := r.db.WithContext(ctx).Table(fmt.Sprintf("%s %s", types.CaseTable.TenantQualifiedName(ctx), types.CaseTable.Alias))
	tx = r.joiner.CaseWithProband(tx, userQuery)
	tx = r.joiner.CaseWithAnalysisCatalog(tx)
	tx = r.joiner.CaseWithStudy(tx)
	tx = r.joiner.CaseWithProbandSample(tx)
	if userQuery != nil {
		utils.AddWhereWithCaseSearchSQL(userQuery, tx, types.CaseSemiJoinRows{types.CaseMemberRunTable.Alias: r.joiner.CaseMemberRuns(tx), types.CaseAssigneeTable.Alias: r.joiner.CaseAssignees(tx)}, types.CaseComputedColumns{types.CaseTypeField.GetAlias(): caseTypeExpression})

		if userQuery.HasFieldFromTables(types.PanelTable) {
			tx = r.joiner.AnalysisCatalogWithPanel(tx)
		}

		if userQuery.HasFieldFromTables(types.OrderingOrganizationTable) {
			tx = r.joiner.CaseWithOrderingOrganization(tx)
		}

		if userQuery.HasFieldFromTables(types.SequencingLabTable) {
			tx = r.joiner.CaseWithDiagnosisLab(tx)
		}

		if userQuery.HasFieldFromTables(types.MondoTable) {
			tx = r.joiner.CaseWithMondoTerm(tx)
		}

		if userQuery.HasFieldFromTables(types.PatientTable) {
			tx = r.joiner.CaseWithPatients(tx)
		}

		if userQuery.HasFieldFromTables(types.CaseHasSequencingExperimentTable) {
			tx = r.joiner.CaseWithCaseHasSeqExp(tx)
		}

		if userQuery.HasFieldFromTables(types.CaseGroupTable) {
			tx = r.joiner.CaseWithCaseGroup(tx)
		}

		if userQuery.HasFieldFromTables(types.CaseMembersCountTable) {
			tx = withCaseSequencedMembersCount(ctx, r.db.WithContext(ctx), tx)
		}
	}
	return tx, nil
}

func (r *CasesRepository) retrieveCaseLevelData(ctx context.Context, caseId int) (*CaseEntity, error) {
	var caseEntity CaseEntity

	txCase := r.db.WithContext(ctx).Table(fmt.Sprintf("%s %s", types.CaseTable.TenantQualifiedName(ctx), types.CaseTable.Alias))
	txCase = r.joiner.CaseWithAnalysisCatalog(txCase)
	txCase = r.joiner.CaseWithCaseCategory(txCase)
	txCase = r.joiner.AnalysisCatalogWithPanel(txCase)
	txCase = r.joiner.CaseWithMondoTerm(txCase)
	txCase = r.joiner.CaseWithDiagnosisLab(txCase)
	txCase = r.joiner.CaseWithOrderingOrganization(txCase)
	txCase = r.joiner.CaseWithStudy(txCase)
	txCase = txCase.Select("c.id as case_id, c.proband_id, c.case_type_code as case_type_code, ca.code as analysis_catalog_code, " + types.LocalizedName(ctx, types.AnalysisCatalogTable.Alias) + " as analysis_catalog_name, c.created_on, c.updated_on, c.note, c.diagnosis_hypothesis, c.case_category_code, case_cat.name_en as case_category_name, mondo.id as primary_condition_id, mondo.name as primary_condition_name, lab.code as diagnosis_lab_code, lab.name as diagnosis_lab_name, c.status_code, order_org.code as ordering_organization_code, order_org.name as ordering_organization_name, c.priority_code, c.ordering_physician as prescriber, study.code as study_code, study.name as study_name, panel.code as panel_code, " + types.LocalizedName(ctx, types.PanelTable.Alias) + " as panel_name")
	txCase = txCase.Where("c.id = ?", caseId)
	if err := txCase.Take(&caseEntity).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, fmt.Errorf("error fetching case entity: %w", err)
	}

	return &caseEntity, nil
}

func (r *CasesRepository) retrieveCaseSequencingExperiments(ctx context.Context, caseId int) (*[]CaseSequencingExperiment, error) {
	var sequencingExperiments []CaseSequencingExperiment

	db := r.db.WithContext(ctx)

	txSeqExp := db.Table(fmt.Sprintf("%s %s", types.CaseHasSequencingExperimentTable.TenantQualifiedName(ctx), types.CaseHasSequencingExperimentTable.Alias))
	txSeqExp = r.joiner.CaseHasSeqExpWithSequencingExperiment(txSeqExp)
	txSeqExp = r.joiner.SeqExpWithSample(txSeqExp)
	txSeqExp = r.joiner.SampleAndCaseHasSeqExpWithFamily(txSeqExp)
	// GROUP BY seq_id collapses the (case_id, seq_id, task_id) staging rows so a tumor sequencing
	// carried by both a tumor-normal and a tumor-only task matches once, and so SNV and CNV
	// annotation tasks on the same seq both surface in the MAX(...) flags.
	// The ETL also loads a member's DRAGEN CNVs, with or without a CNV annotation.
	txIngested := db.Table(types.SequencingTable.TenantQualifiedName(ctx)).
		Select("seq_id, "+
			"MAX(CASE WHEN task_type = 'radiant_germline_annotation' OR (task_type = 'radiant_somatic_annotation' AND histology_type = 'tumoral') THEN 1 ELSE 0 END) as has_snv_flag, "+
			"MAX(CASE WHEN task_type = 'radiant_germline_cnv_annotation' OR (task_type = 'alignment_germline_variant_calling' AND cnv_vcf_filepath IS NOT NULL) THEN 1 ELSE 0 END) as has_cnv_flag").
		Where("ingested_at is not null AND case_id = ?", caseId).
		Group("seq_id")
	txSeqExp = txSeqExp.Joins("LEFT JOIN (?) se ON se.seq_id = s.id", txIngested)
	// patient_id and fetus_id both appear: a fetal sample is drawn from the mother, so patient_id
	// is hers while fetus_id names whose genome was sequenced.
	txSeqExp = txSeqExp.Select("s.id as seq_id, spl.patient_id, spl.fetus_id, f.relationship_to_proband_code as relationship_to_proband, f.affected_status_code, s.sample_id, spl.submitter_sample_id as sample_submitter_id, spl.type_code as sample_type_code, spl.histology_code, s.status_code, s.updated_on, s.experimental_strategy_code, " +
		"COALESCE(se.has_snv_flag, 0) = 1 as has_snv, " +
		"COALESCE(se.has_cnv_flag, 0) = 1 as has_cnv, " +
		"COALESCE(se.has_snv_flag, 0) = 1 OR COALESCE(se.has_cnv_flag, 0) = 1 as has_variants")
	txSeqExp = txSeqExp.Where("chseq.case_id = ?", caseId)
	txSeqExp = txSeqExp.Order("affected_status_code asc, s.run_date desc, relationship_to_proband desc, seq_id desc")
	if err := txSeqExp.Find(&sequencingExperiments).Error; err != nil {
		return nil, fmt.Errorf("error fetching sequencing experiments: %w", err)
	}
	return &sequencingExperiments, nil
}

func (r *CasesRepository) retrieveCasePatients(ctx context.Context, caseId int) (*[]CasePatientClinicalInformation, error) {
	var members []CasePatientClinicalInformation
	var phenotypeObsCategoricals []types.PhenotypeObsCategorical

	db := r.db.WithContext(ctx)
	txMembers := db.Table(fmt.Sprintf("%s %s", types.FamilyTable.TenantQualifiedName(ctx), types.FamilyTable.Alias))
	txMembers = r.joiner.FamilyWithPatient(txMembers)
	txMembers = r.joiner.FamilyWithFetus(txMembers)
	txMembers = r.joiner.PatientWithManagingOrg(txMembers)
	txMembers = txMembers.Where("f.case_id = ?", caseId)
	txMembers = txMembers.Order("affected_status_code asc, relationship_to_proband_code desc")
	txMembers = txMembers.Select("p.id as patient_id, fetus.id as fetus_id, " +
		"COALESCE(p.last_name, '') as last_name, COALESCE(p.first_name, '') as first_name, " +
		"f.affected_status_code, f.relationship_to_proband_code as relationship_to_proband, f.is_sequenced, " +
		"p.date_of_birth, fetus.last_menstrual_period, fetus.estimated_due_date, " +
		"COALESCE(p.life_status_code, fetus.life_status_code) as life_status_code, " +
		"COALESCE(p.sex_code, fetus.sex_code) as sex_code, " +
		"COALESCE(p.submitter_patient_id, '') as submitter_patient_id, COALESCE(p.jhn, '') as jhn, " +
		"COALESCE(mgmt_org.code, '') as organization_code, COALESCE(mgmt_org.name, '') as organization_name")
	if err := txMembers.Find(&members).Error; err != nil {
		return nil, fmt.Errorf("error retrieving case members: %w", err)
	}

	txObservations := db.Table(fmt.Sprintf("%s %s", types.ObsCategoricalTable.TenantQualifiedName(ctx), types.ObsCategoricalTable.Alias))
	txObservations = txObservations.Joins(fmt.Sprintf("LEFT JOIN %s hpo ON obs.observation_code = ? AND hpo.id = obs.code_value", types.HPOTable.TenantQualifiedName(ctx)), types.ObsCodePhenotype)
	txObservations = txObservations.Where("obs.observation_code = ? AND obs.case_id = ?", types.ObsCodePhenotype, caseId)
	txObservations = txObservations.Order("phenotype_name asc")
	txObservations = txObservations.Select("obs.patient_id, obs.fetus_id, COALESCE(hpo.id, obs.code_value) as phenotype_id, " + types.LocalizedName(ctx, types.HPOTable.Alias) + " as phenotype_name, obs.onset_code, obs.interpretation_code")
	if err := txObservations.Find(&phenotypeObsCategoricals).Error; err != nil {
		return nil, fmt.Errorf("error retrieving case phenotypes: %w", err)
	}

	phenotypesPerPatient := utils.GroupByProperty(phenotypeObsCategoricals, func(p types.PhenotypeObsCategorical) string {
		return subjectKey(p.PatientID, p.FetusID)
	})

	for i, m := range members {
		members[i].ObservedPhenotypes = make(types.JsonArray[types.Term], 0)
		members[i].NonObservedPhenotypes = make(types.JsonArray[types.Term], 0)

		phenotypes, ok := phenotypesPerPatient[subjectKey(m.PatientID, m.FetusID)]

		if ok {
			for _, phenotype := range phenotypes {
				term := types.Term{
					ID:        phenotype.PhenotypeID,
					Name:      phenotype.PhenotypeName,
					OnsetCode: phenotype.OnsetCode,
				}

				if phenotype.InterpretationCode == "positive" {
					members[i].ObservedPhenotypes = append(members[i].ObservedPhenotypes, term)
				} else {
					members[i].NonObservedPhenotypes = append(members[i].NonObservedPhenotypes, term)
				}
			}
		}
	}

	exams, err := r.retrieveCaseExams(ctx, caseId)
	if err != nil {
		return nil, err
	}
	examsPerPatient := utils.GroupByProperty(*exams, func(e types.ExamObservation) string {
		return subjectKey(e.PatientID, e.FetusID)
	})

	valueSets, err := r.retrieveCaseValueSetObservations(ctx, caseId)
	if err != nil {
		return nil, err
	}
	valueSetsPerPatient := utils.GroupByProperty(*valueSets, func(v types.ValueSetObsCategorical) string {
		return subjectKey(v.PatientID, v.FetusID)
	})

	notes, err := r.retrieveCaseNotes(ctx, caseId)
	if err != nil {
		return nil, err
	}
	notesPerPatient := utils.GroupByProperty(*notes, func(n types.SubjectNote) string {
		return subjectKey(n.PatientID, n.FetusID)
	})

	familyHistory, err := r.retrieveCaseFamilyHistory(ctx, caseId)
	if err != nil {
		return nil, err
	}
	familyHistoryPerPatient := utils.GroupByProperty(*familyHistory, func(f types.SubjectFamilyHistory) string {
		return subjectKey(&f.PatientID, nil)
	})

	patientKeys := r.retrievePcxPatientKeys(ctx, members)

	for i, m := range members {
		if m.PatientID != nil {
			if patientKey, ok := patientKeys[*m.PatientID]; ok {
				members[i].PatientKey = &patientKey
			}
		}

		key := subjectKey(m.PatientID, m.FetusID)

		members[i].Exams = make(types.JsonArray[types.CaseExam], 0)
		for _, exam := range examsPerPatient[key] {
			members[i].Exams = append(members[i].Exams, exam.CaseExam)
		}

		members[i].Ethnicities = make(types.JsonArray[types.ValueSetItem], 0)
		for _, valueSet := range valueSetsPerPatient[key] {
			switch valueSet.ObservationCode {
			case types.ObsCodeAncestry:
				members[i].Ethnicities = append(members[i].Ethnicities, valueSet.ValueSetItem)
			case types.ObsCodeConsanguinity:
				// gorm:"-" on the field: GORM reads a pointer-to-struct as a relation.
				coded := valueSet.ValueSetItem
				members[i].Consanguinity = &coded
			}
		}

		members[i].Notes = make(types.JsonArray[string], 0)
		for _, note := range notesPerPatient[key] {
			members[i].Notes = append(members[i].Notes, note.Value)
		}

		members[i].FamilyHistory = make(types.JsonArray[types.CaseFamilyHistory], 0)
		for _, entry := range familyHistoryPerPatient[key] {
			members[i].FamilyHistory = append(members[i].FamilyHistory, entry.CaseFamilyHistory)
		}
	}

	return &members, nil
}

// retrievePcxPatientKeys never fails the case: most tenants have no PCX views, and the key only adds a link.
func (r *CasesRepository) retrievePcxPatientKeys(ctx context.Context, members []CasePatientClinicalInformation) map[int]string {
	if !r.pcxPatientKeys {
		return nil
	}
	var patientIDs []int
	for _, m := range members {
		if m.PatientID != nil {
			patientIDs = append(patientIDs, *m.PatientID)
		}
	}
	if len(patientIDs) == 0 {
		return nil
	}
	keys, err := pcxPatientKeysByRadiantPatientID(ctx, r.db.WithContext(ctx), patientIDs)
	if err != nil {
		slog.WarnContext(ctx, "skipping case members patient_key", slog.Any("error", err))
		return nil
	}
	return keys
}

func (r *CasesRepository) retrieveCaseValueSetObservations(ctx context.Context, caseId int) (*[]types.ValueSetObsCategorical, error) {
	var observations []types.ValueSetObsCategorical

	tx := r.db.WithContext(ctx).Table(fmt.Sprintf("%s %s", types.ObsCategoricalTable.TenantQualifiedName(ctx), types.ObsCategoricalTable.Alias))
	tx = tx.Joins(fmt.Sprintf("LEFT JOIN %s anc ON obs.observation_code = ? AND anc.code = obs.code_value", types.AncestryTable.TenantQualifiedName(ctx)), types.ObsCodeAncestry)
	tx = tx.Joins(fmt.Sprintf("LEFT JOIN %s cons ON obs.observation_code = ? AND cons.code = obs.code_value", types.ConsanguinityTable.TenantQualifiedName(ctx)), types.ObsCodeConsanguinity)
	tx = tx.Where("obs.observation_code IN ? AND obs.case_id = ?", []string{types.ObsCodeAncestry, types.ObsCodeConsanguinity}, caseId)
	tx = tx.Order("obs.observation_code asc, obs.code_value asc")
	tx = tx.Select("obs.patient_id, obs.fetus_id, obs.observation_code, " +
		"obs.code_value as code, " +
		fmt.Sprintf("COALESCE(%s, cons.name_en) as name", types.LocalizedName(ctx, types.AncestryTable.Alias)))
	if err := tx.Find(&observations).Error; err != nil {
		return nil, fmt.Errorf("error retrieving case value set observations: %w", err)
	}

	return &observations, nil
}

func (r *CasesRepository) retrieveCaseNotes(ctx context.Context, caseId int) (*[]types.SubjectNote, error) {
	var notes []types.SubjectNote

	tx := r.db.WithContext(ctx).Table(fmt.Sprintf("%s %s", types.ObsStringTable.TenantQualifiedName(ctx), types.ObsStringTable.Alias))
	tx = tx.Where("obs_string.observation_code = ? AND obs_string.case_id = ?", types.ObsCodeNote, caseId)
	tx = tx.Order("obs_string.id asc")
	tx = tx.Select("obs_string.patient_id, obs_string.fetus_id, obs_string.value as value")
	if err := tx.Find(&notes).Error; err != nil {
		return nil, fmt.Errorf("error retrieving case notes: %w", err)
	}

	return &notes, nil
}

func (r *CasesRepository) retrieveCaseFamilyHistory(ctx context.Context, caseId int) (*[]types.SubjectFamilyHistory, error) {
	var familyHistory []types.SubjectFamilyHistory

	tx := r.db.WithContext(ctx).Table(fmt.Sprintf("%s %s", types.FamilyHistoryTable.TenantQualifiedName(ctx), types.FamilyHistoryTable.Alias))
	tx = tx.Where("family_history.case_id = ?", caseId)
	tx = tx.Order("family_history.family_member_code asc, family_history.condition asc")
	tx = tx.Select("family_history.patient_id, family_history.family_member_code, family_history.condition")
	if err := tx.Find(&familyHistory).Error; err != nil {
		return nil, fmt.Errorf("error retrieving case family history: %w", err)
	}

	return &familyHistory, nil
}

func (r *CasesRepository) retrieveCaseExams(ctx context.Context, caseId int) (*[]types.ExamObservation, error) {
	var exams []types.ExamObservation

	db := r.db.WithContext(ctx)
	examTable := types.ExamTable.TenantQualifiedName(ctx)
	examName := types.LocalizedName(ctx, types.ExamTable.Alias)
	examJoin := fmt.Sprintf("LEFT JOIN %s %s ON %s.code = %%s.exam_code AND %s.tenant_code = %%s.tenant_code",
		examTable, types.ExamTable.Alias, types.ExamTable.Alias, types.ExamTable.Alias)

	// obs_categorical holds an abnormal exam's coded values, one row per value; obs_string the exams
	// with nothing to code — normal, abnormal without a value, and the free-text "other".
	subQueryCategorical := db.Table(fmt.Sprintf("%s %s", types.ObsCategoricalTable.TenantQualifiedName(ctx), types.ObsCategoricalTable.Alias))
	subQueryCategorical = subQueryCategorical.Joins(fmt.Sprintf(examJoin, "obs", "obs"))
	subQueryCategorical = subQueryCategorical.Joins(fmt.Sprintf("LEFT JOIN %s hpo ON hpo.id = obs.code_value", types.HPOTable.TenantQualifiedName(ctx)))
	subQueryCategorical = subQueryCategorical.Where("obs.observation_code = ? AND obs.case_id = ?", types.ObsCodeExam, caseId)
	subQueryCategorical = subQueryCategorical.Select("obs.patient_id, obs.fetus_id, obs.exam_code, " +
		examName + " as name, obs.interpretation_code, " +
		"obs.code_value as value, " + types.LocalizedName(ctx, types.HPOTable.Alias) + " as value_name, obs.coding_system")

	subQueryText := db.Table(fmt.Sprintf("%s %s", types.ObsStringTable.TenantQualifiedName(ctx), types.ObsStringTable.Alias))
	subQueryText = subQueryText.Joins(fmt.Sprintf(examJoin, "obs_string", "obs_string"))
	subQueryText = subQueryText.Where("obs_string.observation_code = ? AND obs_string.case_id = ?", types.ObsCodeExam, caseId)
	subQueryText = subQueryText.Select("obs_string.patient_id, obs_string.fetus_id, obs_string.exam_code, " +
		examName + " as name, obs_string.interpretation_code, " +
		"obs_string.value as value, CAST(NULL AS STRING) as value_name, CAST(NULL AS STRING) as coding_system")

	tx := db.Table("(? UNION ALL ?) exams", subQueryCategorical, subQueryText)
	tx = tx.Order("exam_code asc, value asc")
	if err := tx.Find(&exams).Error; err != nil {
		return nil, fmt.Errorf("error retrieving case exams: %w", err)
	}

	return &exams, nil
}

// patient.id and fetus.id are independent sequences that can produce the same number, so tag
// which subject owns the row rather than keying on the bare id. Neither set means a data
// anomaly — key it apart instead of dereferencing nil.
func subjectKey(patientID *int, fetusID *int) string {
	switch {
	case fetusID != nil:
		return fmt.Sprintf("f:%d", *fetusID)
	case patientID != nil:
		return fmt.Sprintf("p:%d", *patientID)
	default:
		return "unresolved"
	}
}

func (r *CasesRepository) retrieveCaseTasks(ctx context.Context, caseId int) (*[]CaseTask, error) {
	var tasks []CaseTask
	tx := r.db.WithContext(ctx).Table(fmt.Sprintf("%s %s", types.TaskContextTable.TenantQualifiedName(ctx), types.TaskContextTable.Alias))
	tx = r.joiner.TaskContextWithCaseHasSeqExp(tx)
	tx = r.joiner.TaskContextWithTask(tx)
	tx = r.joiner.TaskWithTaskType(tx)
	tx = r.joiner.TaskContextWithSeqExp(tx)
	tx = r.joiner.SeqExpWithSample(tx)
	tx = r.joiner.SampleAndCaseHasSeqExpWithFamily(tx)
	tx = tx.Where("chseq.case_id = ?", caseId)
	// spl.patient_id (the mother) is shared by her own sample and her fetus's — counting it alone
	// would collapse a task covering both into a single individual.
	tx = tx.Select("task.id, task.task_type_code as type_code, task.created_on, task_type.name_en as type_name, group_concat(f.relationship_to_proband_code) as patients_unparsed, count(distinct CASE WHEN spl.fetus_id IS NOT NULL THEN CONCAT(spl.patient_id, '-', spl.fetus_id) ELSE CAST(spl.patient_id AS TEXT) END) as patient_count")
	tx = tx.Group("task.id, task.task_type_code, task.created_on, task_type.name_en")
	tx = tx.Order("task.id asc")

	if err := tx.Find(&tasks).Error; err != nil {
		return nil, fmt.Errorf("error retrieving case tasks: %w", err)
	}

	for i, task := range tasks {
		patients := utils.SplitRemoveEmptyString(task.PatientsUnparsed, ",")
		patients = utils.RemoveDuplicates(patients)
		slices.Sort(patients)
		tasks[i].Patients = patients
	}

	return &tasks, nil
}

func calculateCaseType(caseEntity CaseEntity) string {
	sequencedMembers := 0
	for _, m := range caseEntity.Members {
		if m.IsSequenced {
			sequencedMembers++
		}
	}
	if caseEntity.CaseTypeCode == "somatic" || sequencedMembers == 1 {
		return caseEntity.CaseTypeCode
	}
	return fmt.Sprintf("%s_family", caseEntity.CaseTypeCode)
}

// caseTypeExpression is the case type of the case list, with the same rule as calculateCaseType: germline_family for
// a germline case with more than one sequenced member, and for one with none too. It needs caseSequencedMembersCount
// joined as members_count.
const caseTypeExpression = "CASE WHEN c.case_type_code = 'somatic' OR members_count.sequenced_members_count = 1 THEN c.case_type_code ELSE CONCAT(c.case_type_code, '_family') END"
const caseTypeColumn = caseTypeExpression + " AS case_type"

// computedCaseTypes gives the values of types.CaseTypeField from the case type codes: every code but somatic
// also has its _family variant. Never nil: the filters response sends [] for a tenant with no case type.
func computedCaseTypes(caseTypeCodes []types.FiltersValue) []types.FiltersValue {
	values := make([]types.FiltersValue, 0, 2*len(caseTypeCodes))
	for _, code := range caseTypeCodes {
		values = append(values, types.FiltersValue{Key: code.Key})
		if code.Key != "somatic" {
			values = append(values, types.FiltersValue{Key: code.Key + "_family"})
		}
	}
	return values
}

func withCaseSequencedMembersCount(ctx context.Context, db *gorm.DB, tx *gorm.DB) *gorm.DB {
	alias := types.CaseMembersCountTable.Alias
	return tx.Joins(fmt.Sprintf("LEFT JOIN (?) %[1]s ON %[1]s.case_id = %[2]s.id", alias, types.CaseTable.Alias), caseSequencedMembersCount(ctx, db))
}

// caseSequencedMembersCount counts the sequenced members of each case. COUNT DISTINCT ignores NULL, so counting
// family_member_id alone would drop every fetus row.
func caseSequencedMembersCount(ctx context.Context, db *gorm.DB) *gorm.DB {
	return db.Table(types.FamilyTable.TenantQualifiedName(ctx)).
		Select("case_id, count(distinct CASE WHEN fetus_id IS NOT NULL THEN CONCAT('f:', fetus_id) ELSE CONCAT('p:', family_member_id) END) as sequenced_members_count").
		Where("is_sequenced = true").
		Group("case_id")
}
