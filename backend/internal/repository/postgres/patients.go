package postgres

import (
	"context"
	"errors"
	"fmt"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"gorm.io/gorm"
)

type Patient = types.Patient

type PatientsRepository struct {
	db *gorm.DB
}

func NewPatientsRepository(db database.PostgresDB) *PatientsRepository {
	return &PatientsRepository{db: db.DB}
}

const patientKeyCondition = "organization_code = ? AND submitter_patient_id = ? AND tenant_code = ?"

func (r *PatientsRepository) GetPatientByOrgCodeAndSubmitterPatientId(ctx context.Context, organizationCode string, submitterPatientId string, tenantCode string) (*Patient, error) {
	var patient Patient
	tx := r.db.WithContext(ctx).
		Table("patient").
		Select("patient.*, person.jhn, person.first_name, person.last_name, person.sex_code, person.date_of_birth").
		Joins("JOIN person ON person.id = patient.person_id").
		Where("patient.submitter_patient_id = ? AND patient.organization_code = ? AND patient.tenant_code = ?", submitterPatientId, organizationCode, tenantCode)
	if err := tx.Take(&patient).Error; err != nil {
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, fmt.Errorf("error retrieve patient its ID: %w", err)
		}
		return nil, nil
	}
	return &patient, nil
}

// CreatePatient links the new patient to the person of its tenant with the same JHN and date of
// birth, whose stored identity wins, or to a new person built from the patient's identity. Nothing
// returned tells the two apart.
func (r *PatientsRepository) CreatePatient(ctx context.Context, newPatient *Patient) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		personID, err := matchOrCreatePerson(tx, newPatient)
		if err != nil {
			return err
		}
		newPatient.PersonID = personID
		if err := tx.Create(newPatient).Error; err != nil {
			return fmt.Errorf("error creating patient: %w", err)
		}
		return nil
	})
}

func matchOrCreatePerson(tx *gorm.DB, patient *Patient) (int, error) {
	if patient.Jhn != "" {
		var ids []int
		err := tx.Table("person").
			Where("tenant_code = ? AND jhn = ? AND date_of_birth = ?", patient.TenantCode, patient.Jhn, patient.DateOfBirth).
			Order("id").Limit(1).
			Pluck("id", &ids).Error
		if err != nil {
			return 0, fmt.Errorf("error matching person: %w", err)
		}
		if len(ids) > 0 {
			return ids[0], nil
		}
	}
	person := types.Person{
		TenantCode:  patient.TenantCode,
		Jhn:         patient.Jhn,
		FirstName:   patient.FirstName,
		LastName:    patient.LastName,
		SexCode:     patient.SexCode,
		DateOfBirth: patient.DateOfBirth,
	}
	if err := tx.Create(&person).Error; err != nil {
		return 0, fmt.Errorf("error creating person: %w", err)
	}
	return person.ID, nil
}

// UpdatePatient updates the fields of the patient only. The identity sent is ignored: it belongs to
// the person, which the patients of other organizations may share.
func (r *PatientsRepository) UpdatePatient(ctx context.Context, patient *Patient) error {
	err := r.db.WithContext(ctx).
		Table("patient").
		Where(patientKeyCondition, patient.OrganizationCode, patient.SubmitterPatientId, patient.TenantCode).
		Updates(map[string]any{
			"submitter_patient_id_type": patient.SubmitterPatientIdType,
			"life_status_code":          patient.LifeStatusCode,
		}).Error
	if err != nil {
		return fmt.Errorf("error updating patient: %w", err)
	}
	return nil
}
