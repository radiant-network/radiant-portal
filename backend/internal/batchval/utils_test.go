package batchval

import (
	"context"
	"errors"
	"fmt"
	"os"
	"testing"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/repository/postgres"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
)

func Test_Process_Unexpected_Errors(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ExclusivePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := postgres.NewBatchRepository(database.PostgresDB{DB: env.Postgres})

		var id string
		initErr := env.Postgres.Raw(`
    		INSERT INTO batch (payload, status, batch_type, dry_run, username, created_on, tenant_code)
    		VALUES ('{"unmarshalled_json":true}', 'RUNNING', 'create_patient', true, 'user999', '2025-10-09', 'radiant')
    		RETURNING id;
		`).Scan(&id).Error
		if initErr != nil {
			t.Fatal("failed to insert data:", initErr)
		}

		err := errors.New("some unexpected error")
		ProcessUnexpectedError(t.Context(), &types.Batch{ID: id}, err, repo)

		resultBatch := types.Batch{}
		env.Postgres.Table("batch").Where("id = ?", id).Scan(&resultBatch)
		assert.Equal(t, types.BatchStatusError, resultBatch.Status)
		assert.Equal(t, true, resultBatch.DryRun)
		assert.Equal(t, "create_patient", resultBatch.BatchType)
		assert.Equal(t, "user999", resultBatch.Username)
		assert.NotNil(t, resultBatch.FinishedOn)
		assert.Len(t, resultBatch.Report.Warnings, 0)
		assert.Len(t, resultBatch.Report.Infos, 0)
		if assert.Len(t, resultBatch.Report.Errors, 1) {
			assert.Equal(t, resultBatch.Report.Errors[0].Code, "GLOBAL-000")
			assert.Equal(t, resultBatch.Report.Errors[0].Message, "some unexpected error")
		}

	})
}

type countingBatchUpdater struct {
	calls int
}

func (u *countingBatchUpdater) UpdateBatch(context.Context, types.Batch) (int64, error) {
	u.calls++
	return 1, nil
}

func Test_ProcessUnexpectedError_CancelledContext_DoesNotMarkError(t *testing.T) {
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	updater := &countingBatchUpdater{}
	batch := &types.Batch{ID: "batch-1", Status: types.BatchStatusRunning}

	ProcessUnexpectedError(ctx, batch, errors.New("driver: bad connection"), updater)

	assert.Equal(t, 0, updater.calls)
	assert.Equal(t, types.BatchStatusRunning, batch.Status)
}

type mockValidationRecord struct {
	base         *BaseValidationRecord
	resourceType string
}

func (m *mockValidationRecord) GetBase() *BaseValidationRecord {
	return m.base
}

func (m *mockValidationRecord) GetResourceType() string {
	return m.resourceType
}

func Test_ValidateUniquenessInBatch(t *testing.T) {
	duplicateCode := "DUP-001"
	resourceType := "patient"

	t.Run("first occurrence should not add error", func(t *testing.T) {
		record := &mockValidationRecord{
			base:         &BaseValidationRecord{Index: 0},
			resourceType: resourceType,
		}
		seen := make(map[string]struct{})
		ids := []string{"ORG001", "PAT001"}

		ValidateUniquenessInBatch(record, "key1", seen, duplicateCode, ids)

		assert.Empty(t, record.base.Errors)
		assert.Contains(t, seen, "key1")
	})

	t.Run("second occurrence should add error", func(t *testing.T) {
		record := &mockValidationRecord{
			base:         &BaseValidationRecord{Index: 1},
			resourceType: resourceType,
		}
		seen := map[string]struct{}{"key1": {}}
		ids := []string{"ORG001", "PAT001"}

		ValidateUniquenessInBatch(record, "key1", seen, duplicateCode, ids)

		assert.Len(t, record.base.Errors, 1)
		assert.Equal(t, duplicateCode, record.base.Errors[0].Code)
		assert.Equal(t, "patient[1]", record.base.Errors[0].Path)
		assert.Contains(t, record.base.Errors[0].Message, "Patient (ORG001 / PAT001) appears multiple times in the batch.")
	})
}

func TestMain(m *testing.M) {
	testutils.StartPostgresContainer()
	testutils.StartObjectStoreContainer()
	code := m.Run()
	testutils.StopAllContainers()
	os.Exit(code)
}

type capturingBatchUpdater struct{ batch types.Batch }

func (c *capturingBatchUpdater) UpdateBatch(_ context.Context, batch types.Batch) (int64, error) {
	c.batch = batch
	return 1, nil
}

func Test_ProcessUnexpectedError_DuplicateRecord_ReportsItsMessage(t *testing.T) {
	message := types.BatchMessage{Code: "SAMPLE-001", Message: "Sample (CQGC / S1) was created by another batch.", Path: "sample[0]"}
	err := fmt.Errorf("error processing sample batch records: %w", &DuplicateRecordError{Message: message})
	repo := &capturingBatchUpdater{}

	ProcessUnexpectedError(t.Context(), &types.Batch{ID: "b1"}, err, repo)

	assert.Equal(t, types.BatchStatusError, repo.batch.Status)
	assert.Equal(t, []types.BatchMessage{message}, repo.batch.Report.Errors)
}
