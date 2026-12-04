package postgres

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"gorm.io/gorm"
)

type SavedFilter = types.SavedFilter
type SavedFilterCreationInput = types.SavedFilterCreationInput
type SavedFilterUpdateInput = types.SavedFilterUpdateInput

type SavedFiltersRepository struct {
	db *gorm.DB
}

func NewSavedFiltersRepository(db database.PostgresDB) *SavedFiltersRepository {
	return &SavedFiltersRepository{db: db.DB}
}

func (r *SavedFiltersRepository) GetSavedFilterByID(ctx context.Context, savedFilterId string) (*SavedFilter, error) {
	var savedFilter SavedFilter

	tx := r.db.WithContext(ctx).
		Table(types.SavedFilterTable.Name).Where("id = ?", savedFilterId)

	if err := tx.First(&savedFilter).Error; err != nil {
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, fmt.Errorf("error retrieve saved filter its ID: %w", err)
		} else {
			return nil, nil
		}
	}

	return &savedFilter, nil
}

func (r *SavedFiltersRepository) GetSavedFiltersByUserID(ctx context.Context, userId string, savedFilterType string) (*[]SavedFilter, error) {
	var savedFilters []SavedFilter
	var tx *gorm.DB
	db := r.db.WithContext(ctx)

	if savedFilterType != "" {
		tx = db.
			Table(types.SavedFilterTable.Name).Where("user_id = ? and type = ?", userId, savedFilterType)
	} else {
		tx = db.
			Table(types.SavedFilterTable.Name).Where("user_id = ?", userId)
	}

	if err := tx.Find(&savedFilters).Error; err != nil {
		return nil, fmt.Errorf("error retrieve saved filter by user ID and type: %w", err)
	}

	return &savedFilters, nil
}

func (r *SavedFiltersRepository) CreateSavedFilter(ctx context.Context, savedFilterInput SavedFilterCreationInput, userId string) (*SavedFilter, error) {
	savedFilter := SavedFilter{
		Name:      savedFilterInput.Name,
		Type:      savedFilterInput.Type,
		UserID:    userId,
		Queries:   savedFilterInput.Queries,
		CreatedOn: time.Now(),
		UpdatedOn: time.Now(),
	}
	if err := r.db.WithContext(ctx).Create(&savedFilter).Error; err != nil {
		return nil, fmt.Errorf("error creating saved filter: %w", err)
	}

	return r.GetSavedFilterByID(ctx, savedFilter.ID)
}

func (r *SavedFiltersRepository) UpdateSavedFilter(ctx context.Context, savedFilterInput SavedFilterUpdateInput, savedFilterId string, userId string) (*SavedFilter, error) {
	savedFilter := SavedFilter{
		Favorite:  savedFilterInput.Favorite,
		Name:      savedFilterInput.Name,
		Queries:   savedFilterInput.Queries,
		UpdatedOn: time.Now(),
	}
	if err := r.db.WithContext(ctx).Where("id = ? and user_id = ?", savedFilterId, userId).Updates(&savedFilter).Error; err != nil {
		return nil, fmt.Errorf("error updating saved filter: %w", err)
	}

	return r.GetSavedFilterByID(ctx, savedFilterId)
}

func (r *SavedFiltersRepository) DeleteSavedFilter(ctx context.Context, savedFilterId string, userId string) error {
	if err := r.db.WithContext(ctx).Where("id = ? and user_id = ?", savedFilterId, userId).Delete(&SavedFilter{}).Error; err != nil {
		return fmt.Errorf("error deleting saved filter: %w", err)
	}
	return nil
}

// ListSavedFilterQueriesWithField returns, as stored, the queries of every saved filter that mentions field.
func (r *SavedFiltersRepository) ListSavedFilterQueriesWithField(ctx context.Context, field string) ([]types.SavedFilterQueries, error) {
	var rows []struct {
		ID      string
		UserID  string
		Queries string // json.RawMessage cannot be scanned
	}
	if err := r.db.WithContext(ctx).
		Table(types.SavedFilterTable.Name).
		Select("id, user_id, queries::text AS queries").
		Where("queries::text LIKE ?", "%\""+field+"\"%").
		Order("id").
		Scan(&rows).Error; err != nil {
		return nil, fmt.Errorf("list saved filters with field %q: %w", field, err)
	}
	filters := make([]types.SavedFilterQueries, 0, len(rows))
	for _, row := range rows {
		filters = append(filters, types.SavedFilterQueries{ID: row.ID, UserID: row.UserID, Queries: json.RawMessage(row.Queries)})
	}
	return filters, nil
}

// UpdateSavedFilterQueries replaces, in one transaction, the queries of the given saved filters that still hold
// their Previous queries, and returns the others, left as is.
func (r *SavedFiltersRepository) UpdateSavedFilterQueries(ctx context.Context, filters []types.SavedFilterQueries) ([]types.SavedFilterQueries, error) {
	var skipped []types.SavedFilterQueries
	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		for _, f := range filters {
			result := tx.Exec("UPDATE saved_filter SET queries = ?::jsonb WHERE id = ? AND queries = ?::jsonb", string(f.Queries), f.ID, string(f.Previous))
			if result.Error != nil {
				return fmt.Errorf("update queries of saved filter %s: %w", f.ID, result.Error)
			}
			if result.RowsAffected == 0 {
				skipped = append(skipped, f)
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return skipped, nil
}
