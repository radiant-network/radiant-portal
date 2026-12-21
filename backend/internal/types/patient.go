package types

import "time"

// Patient is a patient record of an organization. Its identity fields are read from its person:
// writing them goes through PatientsRepository.
type Patient struct {
	ID                     int `gorm:"unique;primaryKey;autoIncrement"`
	SubmitterPatientId     string
	SubmitterPatientIdType string
	OrganizationCode       string
	TenantCode             string
	Organization           Organization `gorm:"foreignKey:OrganizationCode,TenantCode;references:Code,TenantCode"`
	PersonID               int          `json:"-"`
	SexCode                string       `gorm:"->"`
	LifeStatusCode         string
	FirstName              string    `json:"first_name,omitempty" gorm:"->"`
	LastName               string    `json:"last_name,omitempty" gorm:"->"`
	Jhn                    string    `json:"jhn,omitempty" gorm:"->"`
	DateOfBirth            time.Time `gorm:"type:DATE;->"`
}

// PatientLookup - Patient found by organization and identifier
// @Description A patient of the tenant, with the identity the case creation form confirms before reusing it
// @Name PatientLookup
type PatientLookup struct {
	ID                 int          `json:"id" validate:"required"`
	OrganizationCode   string       `json:"organization_code" validate:"required"`
	SubmitterPatientId string       `json:"submitter_patient_id" validate:"required"`
	FirstName          string       `json:"first_name,omitempty"`
	LastName           string       `json:"last_name,omitempty"`
	SexCode            string       `json:"sex_code" validate:"required"`
	DateOfBirth        *DateISO8601 `json:"date_of_birth,omitempty" swaggertype:"string" format:"date" example:"2020-01-31"`
	Jhn                string       `json:"jhn,omitempty"`
	LifeStatusCode     string       `json:"life_status_code" validate:"required"`
}

// patientWithPerson has the columns of the tenant view patient, for the reads that bind no tenant.
const patientWithPerson = "(SELECT patient.*, person.jhn, person.first_name, person.last_name, person.sex_code, person.date_of_birth " +
	"FROM radiant_jdbc.public.patient patient JOIN radiant_jdbc.public.person person ON person.id = patient.person_id)"

var PatientTable = Table{
	Name:             "patient",
	FederationName:   "radiant_jdbc.public.patient",
	FederationSource: patientWithPerson,
	Alias:            "p",
}

var ProbandTable = Table{
	Name:             "patient",
	FederationName:   "radiant_jdbc.public.patient",
	FederationSource: patientWithPerson,
	Alias:            "pro",
}

func (Patient) TableName() string {
	return "patient"
}

var SubmitterProbandIdField = Field{
	Name:          "submitter_patient_id",
	Alias:         "submitter_proband_id",
	CanBeSelected: true,
	CanBeSorted:   true,
	Table:         ProbandTable,
}

var ProbandJhnField = Field{
	Name:          "jhn",
	Alias:         "proband_jhn",
	CanBeSelected: true,
	CanBeSorted:   true,
	Table:         ProbandTable,
}

var ProbandLifeStatusCodeField = Field{
	Name:          "life_status_code",
	Alias:         "proband_life_status_code",
	CanBeSelected: true,
	CanBeSorted:   true,
	CanBeFiltered: true,
	Table:         ProbandTable,
}

var ProbandFirstNameField = Field{
	Name:          "first_name",
	Alias:         "proband_first_name",
	CanBeSelected: true,
	CanBeSorted:   true,
	Table:         ProbandTable,
}

var ProbandLastNameField = Field{
	Name:          "last_name",
	Alias:         "proband_last_name",
	CanBeSelected: true,
	CanBeSorted:   true,
	Table:         ProbandTable,
}

var PatientIdField = Field{
	Name:          "id",
	Alias:         "patient_id",
	CanBeFiltered: true,
	Table:         PatientTable,
}

var SubmitterPatientIdField = Field{
	Name:          "submitter_patient_id",
	CanBeFiltered: true,
	Table:         PatientTable,
}

var PatientMrnField = Field{
	Name:          "submitter_patient_id",
	Alias:         "mrn",
	CanBeFiltered: true,
	Table:         PatientTable,
}

var PatientOrganizationCodeField = Field{
	Name:          "code",
	Alias:         "organization_code",
	CanBeSelected: true,
	CanBeFiltered: true,
	CanBeSorted:   true,
	Table:         ManagingOrganizationTable,
}

var PatientOrganizationNameField = Field{
	Name:          "name",
	Alias:         "organization_name",
	CanBeSelected: true,
	Table:         ManagingOrganizationTable,
}

var PatientSexCodeField = Field{
	Name:          "sex_code",
	CanBeSelected: true,
	CanBeFiltered: true,
	CanBeSorted:   true,
	Table:         PatientTable,
}
