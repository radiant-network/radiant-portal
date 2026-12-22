package testutils

import (
	"testing"

	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
)

// UseFixtureAsSharedDatabase points types.SharedDatabase at the flat fixture database of the connection, for the
// DDL and the tenant reads that name it. Safe only in a serial test (ExclusivePostgres): Go starts the paused
// parallel tests after every sequential test has returned.
func UseFixtureAsSharedDatabase(t *testing.T, sr *gorm.DB) {
	t.Helper()
	var name string
	require.NoError(t, sr.Raw("SELECT DATABASE()").Scan(&name).Error)
	shared := types.SharedDatabase
	types.SharedDatabase = name
	t.Cleanup(func() { types.SharedDatabase = shared })
}
