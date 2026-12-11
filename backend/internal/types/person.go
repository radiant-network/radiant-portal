package types

import "time"

type Person struct {
	ID          int `gorm:"primaryKey;autoIncrement"`
	TenantCode  string
	Jhn         string
	FirstName   string
	LastName    string
	SexCode     string
	DateOfBirth time.Time `gorm:"type:DATE"`
}

func (Person) TableName() string {
	return "person"
}
