package postgres

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"gorm.io/gorm"
)

type UserPreference = types.UserPreference

type UserPreferencesRepository struct {
	db *gorm.DB
}

func NewUserPreferencesRepository(db database.PostgresDB) *UserPreferencesRepository {
	return &UserPreferencesRepository{db: db.DB}
}

func (r *UserPreferencesRepository) GetUserPreferences(ctx context.Context, userId string, key string) (*types.JsonMap[string, interface{}], error) {
	var userPreference UserPreference

	if err := r.db.WithContext(ctx).First(&userPreference, "user_id = ? AND key = ?", userId, key).Error; err != nil {
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, fmt.Errorf("error retrieve user preference: %w", err)
		} else {
			return nil, nil
		}
	}

	return &userPreference.Content, nil
}

func (r *UserPreferencesRepository) UpdateUserPreferences(ctx context.Context, userId string, key string, content types.JsonMap[string, interface{}]) (*types.JsonMap[string, interface{}], error) {
	userPreference := UserPreference{
		UserID:  userId,
		Key:     key,
		Content: content,
	}
	tx := r.db.WithContext(ctx).Save(&userPreference)
	if err := tx.Error; err != nil {
		return nil, fmt.Errorf("error while updating user preferences: %w", err)
	}

	return &userPreference.Content, nil
}

// ListUserPreferencesWithField returns, as stored, the content of every preference that mentions field.
func (r *UserPreferencesRepository) ListUserPreferencesWithField(ctx context.Context, field string) ([]types.UserPreferenceContent, error) {
	var rows []struct {
		UserID  string
		Key     string
		Content string // json.RawMessage cannot be scanned
	}
	if err := r.db.WithContext(ctx).
		Table(types.UserPreferenceTable.Name).
		Select("user_id, key, content::text AS content").
		Where("content::text LIKE ?", "%\""+field+"\"%").
		Order("user_id, key").
		Scan(&rows).Error; err != nil {
		return nil, fmt.Errorf("list user preferences with field %q: %w", field, err)
	}
	preferences := make([]types.UserPreferenceContent, 0, len(rows))
	for _, row := range rows {
		preferences = append(preferences, types.UserPreferenceContent{UserID: row.UserID, Key: row.Key, Content: json.RawMessage(row.Content)})
	}
	return preferences, nil
}

// UpdateUserPreferenceContents replaces, in one transaction, the content of the given preferences that still hold
// their Previous content, and returns the others, left as is.
func (r *UserPreferencesRepository) UpdateUserPreferenceContents(ctx context.Context, preferences []types.UserPreferenceContent) ([]types.UserPreferenceContent, error) {
	var skipped []types.UserPreferenceContent
	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		for _, p := range preferences {
			result := tx.Exec("UPDATE user_preference SET content = ?::jsonb WHERE user_id = ? AND key = ? AND content = ?::jsonb",
				string(p.Content), p.UserID, p.Key, string(p.Previous))
			if result.Error != nil {
				return fmt.Errorf("update content of user preference %s of user %s: %w", p.Key, p.UserID, result.Error)
			}
			if result.RowsAffected == 0 {
				skipped = append(skipped, p)
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return skipped, nil
}
