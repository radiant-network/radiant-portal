package batchval

import (
	"context"
	"errors"
	"log/slog"
	"slices"
	"time"

	"github.com/radiant-network/radiant-api/internal/repository/postgres"
	"github.com/radiant-network/radiant-api/internal/types"
)

func CopyRecordIntoBatch[T interface{ GetBase() *BaseValidationRecord }](batch *types.Batch, records []T) {
	skipped := 0
	created := 0
	errors := 0

	for _, record := range records {
		base := record.GetBase()
		batch.Report.Infos = slices.Concat(batch.Report.Infos, base.Infos)
		batch.Report.Errors = slices.Concat(batch.Report.Errors, base.Errors)
		batch.Report.Warnings = slices.Concat(batch.Report.Warnings, base.Warnings)

		if len(base.Errors) > 0 {
			errors += 1
			continue
		}
		if base.Skipped {
			skipped += 1
		} else if !batch.DryRun {
			created += 1
		}
	}
	if errors > 0 {
		skipped = len(records) - errors
		created = 0
	}
	summary := types.BatchSummary{Created: created, Skipped: skipped, Errors: errors}
	batch.Summary = summary
	if errors > 0 {
		batch.Status = types.BatchStatusError
	} else {
		batch.Status = types.BatchStatusSuccess
	}
}

type batchUpdater interface {
	UpdateBatch(ctx context.Context, batch types.Batch) (int64, error)
}

// DuplicateRecordError is a record that another batch inserted between this batch's validation and
// its insert. Its message replaces GLOBAL-000 in the report.
type DuplicateRecordError struct {
	Message types.BatchMessage
}

func (e *DuplicateRecordError) Error() string { return e.Message.Message }

func ProcessUnexpectedError(ctx context.Context, batch *types.Batch, unexpectedErr error, repoBatch batchUpdater) {
	// A shutdown is not a batch failure: the batch stays RUNNING so that the worker can release it to PENDING.
	if ctx.Err() != nil {
		slog.InfoContext(ctx, "shutdown during batch; not marking it ERROR", slog.String("batch_id", batch.ID), slog.Any("error", unexpectedErr))
		return
	}
	errorMessage := types.BatchMessage{
		Code:    "GLOBAL-000",
		Message: unexpectedErr.Error(),
	}
	var duplicate *DuplicateRecordError
	if errors.As(unexpectedErr, &duplicate) {
		slog.Warn("batch record inserted by another batch", slog.String("batch_id", batch.ID), slog.String("code", duplicate.Message.Code))
		errorMessage = duplicate.Message
	} else {
		slog.Error("unexpected error processing batch", slog.String("batch_id", batch.ID), slog.Any("error", unexpectedErr))
	}
	now := time.Now()
	batch.FinishedOn = &now
	batch.Status = types.BatchStatusError
	report := types.BatchReport{Errors: []types.BatchMessage{errorMessage}}
	batch.Report = report
	rowsUpdated, updateErr := repoBatch.UpdateBatch(ctx, *batch)
	if updateErr != nil {
		slog.Error("failed to update batch status to ERROR", slog.String("batch_id", batch.ID), slog.Any("error", updateErr))
		return
	}
	if rowsUpdated == 0 {
		slog.Warn("no rows updated when setting batch status to ERROR", slog.String("batch_id", batch.ID))
	}
}

func UpdateBatch[T interface{ GetBase() *BaseValidationRecord }](ctx context.Context, batch *types.Batch, records []T, r *postgres.BatchRepository) (int64, error) {
	CopyRecordIntoBatch(batch, records)
	now := time.Now()
	batch.FinishedOn = &now
	return r.UpdateBatch(ctx, *batch)
}

func ValidateUniquenessInBatch[K comparable](
	record ValidationRecord,
	key K,
	seenBatchMap map[K]struct{},
	duplicateCode string,
	ids []string,
) {
	if _, exists := seenBatchMap[key]; exists {
		message := FormatDuplicateInBatch(record.GetResourceType(), ids)
		path := FormatPath(record, "")
		record.GetBase().AddErrors(message, duplicateCode, path)
	} else {
		seenBatchMap[key] = struct{}{}
	}
}
