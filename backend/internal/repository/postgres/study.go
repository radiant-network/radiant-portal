package postgres

import (
	"context"
	"errors"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"gorm.io/gorm"
)

type Study = types.Study

type StudyRepository struct {
	db *gorm.DB
}

func NewStudyRepository(db database.PostgresDB) *StudyRepository {
	return &StudyRepository{db: db.DB}
}

func (r *StudyRepository) GetStudyByCode(ctx context.Context, code string, tenantCode string) (*Study, error) {
	var study Study
	tx := r.db.WithContext(ctx).Table(types.StudyTable.Name).Where("code = ? AND tenant_code = ?", code, tenantCode)
	if err := tx.First(&study).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &study, nil
}
