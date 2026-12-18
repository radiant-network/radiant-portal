package postgres

import (
	"context"
	"fmt"
	"slices"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"gorm.io/gorm"
)

type AnalysisCatalogRepository struct {
	db *gorm.DB
}

func NewAnalysisCatalogRepository(db database.PostgresDB) *AnalysisCatalogRepository {
	return &AnalysisCatalogRepository{db: db.DB}
}

const (
	analysisCatalogCodeKey   = "case_analysis_code_key"
	analysisCatalogCodeCIKey = "analysis_catalog_code_ci_key"
)

// CreateAnalysis inserts an analysis with its diagnosis labs and suggested phenotypes in one
// transaction. The MONDO and HPO ids are not checked here: they live in StarRocks.
func (r *AnalysisCatalogRepository) CreateAnalysis(ctx context.Context, tenantCode string, req types.CreateAnalysisCatalogRequest) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := checkDiagnosisLabs(tx, tenantCode, req.DiagnosisLabCodes); err != nil {
			return err
		}
		var id int
		if err := tx.Raw(`
			INSERT INTO analysis_catalog (code, name_en, name_fr, case_type_code, priority_code, primary_condition, tenant_code)
			VALUES (?, ?, ?, ?, ?, NULLIF(?, ''), ?)
			RETURNING id`,
			req.Code.String(), req.NameEn.String(), req.NameFr.String(), req.CaseTypeCode, req.Priority(),
			req.PrimaryCondition.String(), tenantCode).Scan(&id).Error; err != nil {
			if uniqueViolationOn(err, analysisCatalogCodeKey) || uniqueViolationOn(err, analysisCatalogCodeCIKey) {
				return types.ErrAnalysisCatalogCodeExists
			}
			return fmt.Errorf("error creating analysis %q in tenant %q: %w", req.Code, tenantCode, err)
		}
		return insertLabsAndPhenotypes(tx, id, tenantCode, req.UpdateAnalysisCatalogRequest)
	})
}

// UpdateAnalysis replaces the editable fields, the diagnosis labs and the suggested phenotypes of
// the analysis with this code (case-insensitive). The code, the panel and the description stay.
func (r *AnalysisCatalogRepository) UpdateAnalysis(ctx context.Context, tenantCode, code string, req types.UpdateAnalysisCatalogRequest) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var ids []int
		if err := tx.Raw(`
			UPDATE analysis_catalog
			SET name_en = ?, name_fr = ?, case_type_code = ?, priority_code = ?, primary_condition = NULLIF(?, '')
			WHERE tenant_code = ? AND lower(code) = lower(?)
			RETURNING id`,
			req.NameEn.String(), req.NameFr.String(), req.CaseTypeCode, req.Priority(), req.PrimaryCondition.String(),
			tenantCode, code).Scan(&ids).Error; err != nil {
			return fmt.Errorf("error updating analysis %q in tenant %q: %w", code, tenantCode, err)
		}
		if len(ids) == 0 {
			return types.ErrAnalysisCatalogNotFound
		}
		if err := checkDiagnosisLabs(tx, tenantCode, req.DiagnosisLabCodes); err != nil {
			return err
		}
		if err := tx.Exec(`DELETE FROM analysis_catalog_diagnosis_lab WHERE analysis_catalog_id = ?`, ids[0]).Error; err != nil {
			return fmt.Errorf("error removing the laboratories of analysis %q in tenant %q: %w", code, tenantCode, err)
		}
		if err := tx.Exec(`DELETE FROM analysis_catalog_phenotype WHERE analysis_catalog_id = ?`, ids[0]).Error; err != nil {
			return fmt.Errorf("error removing the phenotypes of analysis %q in tenant %q: %w", code, tenantCode, err)
		}
		return insertLabsAndPhenotypes(tx, ids[0], tenantCode, req)
	})
}

// DeleteAnalysis removes the analysis with this code (case-insensitive); its labs and phenotypes go
// with it. cases.analysis_catalog_id has no ON DELETE, so an analysis a case uses is refused.
func (r *AnalysisCatalogRepository) DeleteAnalysis(ctx context.Context, tenantCode, code string) error {
	res := r.db.WithContext(ctx).Exec(`DELETE FROM analysis_catalog WHERE tenant_code = ? AND lower(code) = lower(?)`, tenantCode, code)
	switch {
	case isForeignKeyViolation(res.Error):
		return types.ErrAnalysisCatalogInUse
	case res.Error != nil:
		return fmt.Errorf("error deleting analysis %q in tenant %q: %w", code, tenantCode, res.Error)
	case res.RowsAffected == 0:
		return types.ErrAnalysisCatalogNotFound
	}
	return nil
}

// checkDiagnosisLabs refuses the codes that are not a diagnostic laboratory of the tenant.
func checkDiagnosisLabs(tx *gorm.DB, tenantCode string, codes []string) error {
	var labs []string
	if err := tx.Raw(
		`SELECT code FROM organization WHERE tenant_code = ? AND category_code = 'diagnostic_laboratory' AND code IN ?`,
		tenantCode, codes).Scan(&labs).Error; err != nil {
		return fmt.Errorf("error checking laboratories %v in tenant %q: %w", codes, tenantCode, err)
	}
	unknown := slices.DeleteFunc(slices.Clone(codes), func(code string) bool { return slices.Contains(labs, code) })
	if len(unknown) > 0 {
		return &types.AnalysisCatalogReferenceError{Field: types.AnalysisCatalogFieldDiagnosisLabs, IDs: unknown}
	}
	return nil
}

func insertLabsAndPhenotypes(tx *gorm.DB, id int, tenantCode string, req types.UpdateAnalysisCatalogRequest) error {
	labs := make([]map[string]any, len(req.DiagnosisLabCodes))
	for i, code := range req.DiagnosisLabCodes {
		labs[i] = map[string]any{"analysis_catalog_id": id, "tenant_code": tenantCode, "organization_code": code}
	}
	if err := tx.Table("analysis_catalog_diagnosis_lab").Create(labs).Error; err != nil {
		return fmt.Errorf("error adding the laboratories of analysis %d: %w", id, err)
	}
	if len(req.PhenotypeIDs) == 0 {
		return nil
	}
	phenotypes := make([]map[string]any, len(req.PhenotypeIDs))
	for i, hpoID := range req.PhenotypeIDs {
		phenotypes[i] = map[string]any{"analysis_catalog_id": id, "tenant_code": tenantCode, "hpo_id": hpoID, "position": i}
	}
	if err := tx.Table("analysis_catalog_phenotype").Create(phenotypes).Error; err != nil {
		return fmt.Errorf("error adding the phenotypes of analysis %d: %w", id, err)
	}
	return nil
}
