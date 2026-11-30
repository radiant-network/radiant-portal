package starrocks

import (
	"errors"
	"fmt"
	"testing"

	"github.com/go-sql-driver/mysql"
	"github.com/stretchr/testify/assert"
)

func unknownTableError(name string) error {
	return &mysql.MySQLError{Number: 5502, Message: "Getting analyzing error. Detail message: Unknown table '" + name + "'."}
}

func Test_IsUnknownTable_QualifiedOrBareNameEvenWrapped(t *testing.T) {
	assert.True(t, isUnknownTable(fmt.Errorf("error searching patients: %w", unknownTableError("cbtn_tenant.v_pcx_30_patient_list")), "v_pcx_30_patient_list"))
	assert.True(t, isUnknownTable(unknownTableError("v_pcx_30_patient_list"), "v_pcx_30_patient_list"))
}

func Test_IsUnknownTable_AnotherTableIsNot(t *testing.T) {
	assert.False(t, isUnknownTable(unknownTableError("cbtn_tenant.v_pcx_30_demographics_combined"), "v_pcx_30_patient_list"))
	assert.False(t, isUnknownTable(unknownTableError("cbtn_tenant.v_pcx_30_patient_list_old"), "v_pcx_30_patient_list"))
	viewOverMissingTable := &mysql.MySQLError{Number: 5502, Message: "Getting analyzing error. Detail message: View cbtn_tenant.v_pcx_30_patient_list " +
		"references invalid table(s) or column(s) or function(s) or definer/invoker of view lack rights to use them: Getting analyzing error. " +
		"Detail message: Unknown table 'cbtn_tenant.pcx_source_table'.."}
	assert.False(t, isUnknownTable(viewOverMissingTable, "v_pcx_30_patient_list"))
}

func Test_IsUnknownTable_OtherErrorsAreNot(t *testing.T) {
	assert.False(t, isUnknownTable(&mysql.MySQLError{Number: 1064, Message: "Unknown table 'v_pcx_30_patient_list'"}, "v_pcx_30_patient_list"))
	assert.False(t, isUnknownTable(&mysql.MySQLError{Number: 5501, Message: "Unknown database 'v_pcx_30_patient_list'"}, "v_pcx_30_patient_list"))
	assert.False(t, isUnknownTable(errors.New("Unknown table 'v_pcx_30_patient_list'"), "v_pcx_30_patient_list"))
	assert.False(t, isUnknownTable(nil, "v_pcx_30_patient_list"))
}
