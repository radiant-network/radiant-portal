package postgres

import (
	"context"
	"fmt"
	"testing"
	"time"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func Test_RangerRoleLocker_SameRole_WaitsForUnlockUpToTheWaitLimit(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		locker := NewRangerRoleLocker(database.PostgresDB{DB: env.Postgres})
		locker.wait = 300 * time.Millisecond
		role := fmt.Sprintf("locktest_%d", time.Now().UnixNano())
		unlock, err := locker.LockRole(t.Context(), role)
		require.NoError(t, err)

		_, err = locker.LockRole(t.Context(), role)
		assert.ErrorIs(t, err, context.DeadlineExceeded, "the second lock must wait for the first one, then give up")

		unlock()
		unlockAgain, err := locker.LockRole(t.Context(), role)
		require.NoError(t, err)
		unlockAgain()
	})
}

func Test_RangerRoleLocker_OtherRole_DoesNotWait(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		locker := NewRangerRoleLocker(database.PostgresDB{DB: env.Postgres})
		suffix := time.Now().UnixNano()
		unlock, err := locker.LockRole(t.Context(), fmt.Sprintf("locktest_a_%d", suffix))
		require.NoError(t, err)
		defer unlock()

		ctx, cancel := context.WithTimeout(t.Context(), 300*time.Millisecond)
		defer cancel()
		unlockOther, err := locker.LockRole(ctx, fmt.Sprintf("locktest_b_%d", suffix))
		require.NoError(t, err)
		unlockOther()
	})
}
