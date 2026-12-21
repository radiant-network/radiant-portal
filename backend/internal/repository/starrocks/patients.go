package starrocks

import (
	"context"
	"fmt"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"gorm.io/gorm"
)

type PatientsRepository struct {
	db *gorm.DB
}

func NewPatientsRepository(db database.StarrocksDB) *PatientsRepository {
	return &PatientsRepository{db: db.DB}
}

func (r *PatientsRepository) LookupPatient(ctx context.Context, organizationCode, submitterPatientId string) (*types.PatientLookup, error) {
	var patient types.PatientLookup
	tx := r.db.WithContext(ctx).
		Table(types.PatientTable.TenantQualifiedName(ctx)+" p").
		Select("p.id, p.organization_code, p.submitter_patient_id, p.first_name, p.last_name, p.sex_code, p.date_of_birth, p.jhn, p.life_status_code").
		Where("p.organization_code = ? AND p.submitter_patient_id = ?", organizationCode, submitterPatientId).
		Scan(&patient)
	if tx.Error != nil {
		return nil, fmt.Errorf("lookup patient: %w", tx.Error)
	}
	if tx.RowsAffected == 0 {
		return nil, nil
	}
	return &patient, nil
}
