package starrocks

import (
	"context"
	"fmt"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/internal/utils/joins"
	"gorm.io/gorm"
)

type AnalysisCatalogRepository struct {
	db     *gorm.DB
	joiner joins.Joiner
}

func NewAnalysisCatalogRepository(db database.StarrocksDB) *AnalysisCatalogRepository {
	return &AnalysisCatalogRepository{db: db.DB, joiner: joins.Starrocks()}
}

type analysisCatalogRow struct {
	ID                   int
	Code                 string
	NameEn               string
	NameFr               string
	CaseTypeCode         string
	PriorityCode         string
	PrimaryConditionID   string
	PrimaryConditionName string
	PanelCode            string
	PanelName            string
	Description          string
}

type analysisCatalogLabRow struct {
	AnalysisCatalogID int
	Code              string
	Name              string
}

type analysisCatalogPhenotypeRow struct {
	AnalysisCatalogID int
	ID                string
	Name              string
}

// ListAnalyses returns the active tenant's analysis catalog, sorted by code. Like the other
// federated reads, the tenant views scope it: there is no tenant_code filter.
func (r *AnalysisCatalogRepository) ListAnalyses(ctx context.Context) ([]types.AnalysisCatalogResult, error) {
	return r.analyses(ctx, "")
}

// GetAnalysis returns the analysis with this code (case-insensitive), or nil when the tenant has none.
func (r *AnalysisCatalogRepository) GetAnalysis(ctx context.Context, code string) (*types.AnalysisCatalogResult, error) {
	analyses, err := r.analyses(ctx, code)
	if err != nil || len(analyses) == 0 {
		return nil, err
	}
	return &analyses[0], nil
}

// analyses reads the catalog, then the labs and the phenotypes of the analyses it found: three
// statements, whatever the number of analyses. An empty code reads the whole catalog.
func (r *AnalysisCatalogRepository) analyses(ctx context.Context, code string) ([]types.AnalysisCatalogResult, error) {
	var rows []analysisCatalogRow
	tx := r.db.WithContext(ctx).
		Table(fmt.Sprintf("%s %s", types.AnalysisCatalogTable.TenantQualifiedName(ctx), types.AnalysisCatalogTable.Alias)).
		Select("ca.id, ca.code, ca.name_en, COALESCE(ca.name_fr, '') AS name_fr, COALESCE(ca.case_type_code, '') AS case_type_code, " +
			"ca.priority_code, COALESCE(ca.primary_condition, '') AS primary_condition_id, COALESCE(mondo.name, '') AS primary_condition_name, " +
			"COALESCE(panel.code, '') AS panel_code, COALESCE(" + types.LocalizedName(ctx, types.PanelTable.Alias) + ", '') AS panel_name, " +
			"COALESCE(ca.description, '') AS description")
	tx = r.joiner.AnalysisCatalogWithPanel(tx)
	tx = tx.Joins(fmt.Sprintf("LEFT JOIN %s mondo ON mondo.id = ca.primary_condition", types.MondoTable.TenantQualifiedName(ctx)))
	if code != "" {
		tx = tx.Where("lower(ca.code) = lower(?)", code)
	}
	if err := tx.Order("lower(ca.code)").Scan(&rows).Error; err != nil {
		return nil, fmt.Errorf("error reading the analysis catalog: %w", err)
	}
	analyses := []types.AnalysisCatalogResult{}
	if len(rows) == 0 {
		return analyses, nil
	}

	ids := make([]int, len(rows))
	for i, row := range rows {
		ids[i] = row.ID
	}
	var labs []analysisCatalogLabRow
	if err := r.db.WithContext(ctx).Raw(fmt.Sprintf(`
		SELECT ca_lab.analysis_catalog_id, org.code, org.name
		FROM %s ca_lab
		JOIN %s org ON org.code = ca_lab.organization_code AND org.tenant_code = ca_lab.tenant_code
		WHERE ca_lab.analysis_catalog_id IN ?
		ORDER BY org.code`,
		types.AnalysisCatalogDiagnosisLabTable.TenantQualifiedName(ctx), types.OrganizationTable.TenantQualifiedName(ctx)),
		ids).Scan(&labs).Error; err != nil {
		return nil, fmt.Errorf("error reading the analysis catalog laboratories: %w", err)
	}
	var phenotypes []analysisCatalogPhenotypeRow
	if err := r.db.WithContext(ctx).Raw(fmt.Sprintf(`
		SELECT ca_pheno.analysis_catalog_id, ca_pheno.hpo_id AS id, COALESCE(hpo.name, '') AS name
		FROM %s ca_pheno
		LEFT JOIN %s hpo ON hpo.id = ca_pheno.hpo_id
		WHERE ca_pheno.analysis_catalog_id IN ?
		ORDER BY ca_pheno.analysis_catalog_id, ca_pheno.position`,
		types.AnalysisCatalogPhenotypeTable.TenantQualifiedName(ctx), types.HPOTable.TenantQualifiedName(ctx)),
		ids).Scan(&phenotypes).Error; err != nil {
		return nil, fmt.Errorf("error reading the analysis catalog phenotypes: %w", err)
	}

	labsByID := map[int][]types.ValueSetItem{}
	for _, lab := range labs {
		labsByID[lab.AnalysisCatalogID] = append(labsByID[lab.AnalysisCatalogID], types.ValueSetItem{Code: lab.Code, Name: lab.Name})
	}
	phenotypesByID := map[int][]types.Term{}
	for _, p := range phenotypes {
		phenotypesByID[p.AnalysisCatalogID] = append(phenotypesByID[p.AnalysisCatalogID], types.Term{ID: p.ID, Name: p.Name})
	}
	for _, row := range rows {
		analysis := types.AnalysisCatalogResult{
			Code:          row.Code,
			NameEn:        row.NameEn,
			NameFr:        row.NameFr,
			CaseTypeCode:  row.CaseTypeCode,
			PriorityCode:  row.PriorityCode,
			DiagnosisLabs: append([]types.ValueSetItem{}, labsByID[row.ID]...),
			Phenotypes:    append([]types.Term{}, phenotypesByID[row.ID]...),
			Description:   row.Description,
		}
		if row.PrimaryConditionID != "" {
			analysis.PrimaryCondition = &types.Term{ID: row.PrimaryConditionID, Name: row.PrimaryConditionName}
		}
		if row.PanelCode != "" {
			analysis.Panel = &types.ValueSetItem{Code: row.PanelCode, Name: row.PanelName}
		}
		analyses = append(analyses, analysis)
	}
	return analyses, nil
}
