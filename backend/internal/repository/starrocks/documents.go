package starrocks

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"strings"

	"github.com/Goldziher/go-utils/sliceutils"
	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/internal/utils"
	"github.com/radiant-network/radiant-api/internal/utils/joins"
	"gorm.io/gorm"
)

type DocumentResult = types.DocumentResult
type DocumentFilters = types.DocumentFilters
type Document = types.Document

var INDEX_FORMATS = "('crai', 'tbi')"

type DocumentsRepository struct {
	db     *gorm.DB
	joiner joins.Joiner
}

func NewDocumentsRepository(db database.StarrocksDB) *DocumentsRepository {
	return &DocumentsRepository{db: db.DB, joiner: joins.Starrocks()}
}

func (r *DocumentsRepository) SearchDocuments(ctx context.Context, userQuery types.ListQuery) (*[]DocumentResult, *int64, error) {
	var documents []DocumentResult
	var count int64

	tx := prepareDocumentsQuery(ctx, userQuery, r)
	var columns = sliceutils.Map(userQuery.SelectedFields(), func(field types.Field, index int, slice []types.Field) string {
		return fmt.Sprintf("%s.%s as %s", field.Table.Alias, field.Name, field.GetAlias())
	})

	if err := tx.Count(&count).Error; err != nil {
		return nil, nil, fmt.Errorf("error counting documents: %w", err)
	}

	tx = tx.Select(columns)
	utils.AddPaginationAndSort(tx, userQuery)

	if err := tx.Find(&documents).Error; err != nil {
		return nil, nil, fmt.Errorf("error fetching documents: %w", err)
	}

	return &documents, &count, nil
}

func (r *DocumentsRepository) SearchById(ctx context.Context, prefix string, limit int) (*[]AutocompleteResult, error) {
	autocompleteResult := []AutocompleteResult{} // Scan leaves it untouched when no row matches: nil would serialize as null
	searchInput := fmt.Sprintf("%s%%", prefix)

	// Each suggestion is read from the visible documents' rows, on the field its pick filters on, so it always returns a file.
	suggestions := []struct {
		field types.Field
		match string // %s is the column
	}{
		{types.DocumentIdField, "CAST(%s AS TEXT) LIKE @prefix"},
		{types.DocumentNameField, "%s LIKE @prefix"},
		{types.SequencingExperimentRunNameField, "LOWER(%s) LIKE LOWER(@prefix)"},
		{types.SampleIdField, "CAST(%s AS TEXT) LIKE @prefix"},
		{types.SamplePatientIdField, "CAST(%s AS TEXT) LIKE @prefix"},
		{types.CaseIdField, "CAST(%s AS TEXT) LIKE @prefix"},
		{types.SequencingExperimentIdField, "CAST(%s AS TEXT) LIKE @prefix"},
		{types.TaskHasDocumentTaskIdField, "CAST(%s AS TEXT) LIKE @prefix"},
	}
	var columns, anyMatch, branches []string
	for _, s := range suggestions {
		column := fmt.Sprintf("%s.%s", s.field.Table.Alias, s.field.Name)
		columns = append(columns, fmt.Sprintf("%s AS %s", column, s.field.GetAlias()))
		anyMatch = append(anyMatch, fmt.Sprintf(s.match, column))
		branches = append(branches, fmt.Sprintf("SELECT '%[1]s' AS type, %[1]s AS value FROM visible WHERE %[2]s", s.field.GetAlias(), fmt.Sprintf(s.match, s.field.GetAlias())))
	}
	prefixArg := sql.Named("prefix", searchInput)
	visible := r.visibleDocuments(ctx, false).Select(strings.Join(columns, ", ")).Where(strings.Join(anyMatch, " OR "), prefixArg)

	query := fmt.Sprintf("WITH visible AS (@visible) SELECT type, value FROM (%s) autocompleteByIds ORDER BY value asc, type asc LIMIT @limit", strings.Join(branches, " UNION "))
	if err := r.db.WithContext(ctx).Raw(query, sql.Named("visible", visible), prefixArg, sql.Named("limit", limit)).Scan(&autocompleteResult).Error; err != nil {
		return nil, fmt.Errorf("error searching for document autocomplete: %w", err)
	}
	return &autocompleteResult, nil
}

func (r *DocumentsRepository) GetDocumentsFilters(ctx context.Context, withStudyAndLab bool) (*DocumentFilters, error) {

	db := r.db.WithContext(ctx)
	var study []types.FiltersValue
	var diagnosisLab []types.FiltersValue
	var relationship []types.FiltersValue
	var format []types.FiltersValue
	var dataType []types.FiltersValue
	var err error

	if withStudyAndLab {
		study, err = utils.GetFilter(db, types.StudyTable, "name", nil)
		if err != nil {
			return nil, err
		}

		isDiagnosisLabCondition := fmt.Sprintf("%s.category_code = 'diagnostic_laboratory'", types.OrganizationTable.Alias)
		diagnosisLab, err = utils.GetFilter(db, types.OrganizationTable, "name", &isDiagnosisLabCondition)
		if err != nil {
			return nil, err
		}
	}

	relationship, err = utils.GetFilter(db, types.FamilyRelationshipTable, "name_en", nil)
	if err != nil {
		return nil, err
	}

	isNotIndexFormatCodeCondition := fmt.Sprintf("%s.code not in %s", types.FileFormatTable.Alias, INDEX_FORMATS)
	format, err = utils.GetFilter(db, types.FileFormatTable, "name_en", &isNotIndexFormatCodeCondition)
	if err != nil {
		return nil, err
	}

	dataType, err = utils.GetFilter(db, types.DataTypeTable, "name_en", nil)
	if err != nil {
		return nil, err
	}

	return &DocumentFilters{
		Study:                 study,
		DiagnosisLab:          diagnosisLab,
		RelationshipToProband: relationship,
		Format:                format,
		DataType:              dataType,
	}, nil
}

func prepareDocumentsQuery(ctx context.Context, userQuery types.Query, r *DocumentsRepository) *gorm.DB {
	tx := r.visibleDocuments(ctx, userQuery.HasFieldFromTables(types.StudyTable))
	if userQuery.Filters() != nil {
		utils.AddWhere(userQuery, tx)
	}
	return tx
}

func (r *DocumentsRepository) visibleDocuments(ctx context.Context, withStudy bool) *gorm.DB {
	tx := r.db.WithContext(ctx).Table(fmt.Sprintf("%s %s", types.DocumentTable.TenantQualifiedName(ctx), types.DocumentTable.Alias))
	tx = r.joiner.DocumentWithTaskHasDocument(tx)
	tx = r.joiner.TaskHasDocWithTaskContext(tx)
	tx = r.joiner.TaskHasDocWithTask(tx)
	tx = r.joiner.TaskWithTaskType(tx)
	tx = r.joiner.TaskContextWithCaseHasSeqExp(tx)
	tx = r.joiner.CaseHasSeqExpWithSequencingExperiment(tx)
	tx = r.joiner.CaseHasSeqExpWithCase(tx)
	tx = r.joiner.CaseWithDiagnosisLab(tx)
	tx = r.joiner.SeqExpWithSample(tx)

	if withStudy {
		tx = r.joiner.CaseWithStudy(tx)
	}

	tx = r.joiner.SampleAndCaseHasSeqExpWithFamily(tx)
	return tx.Where(fmt.Sprintf("%s.format_code not in %s", types.DocumentTable.Alias, INDEX_FORMATS)).Where(types.NotQCMetricsJSON)
}

func (r *DocumentsRepository) GetById(ctx context.Context, id int) (*Document, error) {
	var document Document
	// Keep Take (not First): First can build invalid SQL when the table name carries a database prefix.
	// Index files (crai, tbi) and the QC metrics.json are hidden from listings but stay downloadable by id.
	err := r.db.WithContext(ctx).Table(types.DocumentTable.TenantQualifiedName(ctx)).
		Where("id = ?", id).
		Take(&document).Error

	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, fmt.Errorf("error while fetching document: %w", err)
	}
	return &document, nil
}
