package service

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"slices"
	"strings"

	"github.com/radiant-network/radiant-api/internal/types"
)

type PanelFilterStore interface {
	ListSavedFilterQueriesWithField(ctx context.Context, field string) ([]types.SavedFilterQueries, error)
	ListUserPreferencesWithField(ctx context.Context, field string) ([]types.UserPreferenceContent, error)
	ListUserPanels(ctx context.Context) ([]types.UserPanel, error)
	UpdateSavedFilterQueries(ctx context.Context, filters []types.SavedFilterQueries) ([]types.SavedFilterQueries, error)
	UpdateUserPreferenceContents(ctx context.Context, preferences []types.UserPreferenceContent) ([]types.UserPreferenceContent, error)
}

type PanelFilterConversion struct {
	Table     string // saved_filter (ID is the filter id) or user_preference (ID is the preference key)
	ID        string
	UserID    string
	Converted map[string]string // panel name -> code
	Unmapped  []string
	Skipped   bool // changed since it was read, so not written: run the command again
}

// ConvertSavedPanelFilters rewrites the tenant_gene_panel values of the saved filters and of the user
// preferences (the active query, the selected saved filter) from panel names to codes, and reports each one it
// changes or cannot fully map. A filter or preference changed between the read and the write is left as is and
// reported as skipped. A dry run writes nothing.
func ConvertSavedPanelFilters(ctx context.Context, store PanelFilterStore, dryRun bool) ([]PanelFilterConversion, error) {
	field := types.TenantGenePanelField.GetAlias()
	filters, err := store.ListSavedFilterQueriesWithField(ctx, field)
	if err != nil {
		return nil, fmt.Errorf("list saved filters: %w", err)
	}
	preferences, err := store.ListUserPreferencesWithField(ctx, field)
	if err != nil {
		return nil, fmt.Errorf("list user preferences: %w", err)
	}
	panels, err := store.ListUserPanels(ctx)
	if err != nil {
		return nil, fmt.Errorf("list user panels: %w", err)
	}
	panelsByUser := map[string][]types.UserPanel{}
	for _, p := range panels {
		panelsByUser[p.UserID] = append(panelsByUser[p.UserID], p)
	}

	var report []PanelFilterConversion
	reportIndex := map[[3]string]int{}
	convert := func(table, id, userID string, stored json.RawMessage) (json.RawMessage, bool, error) {
		rewritten, conversion, err := ConvertPanelFilterValues(stored, panelsByUser[userID])
		if err != nil {
			return nil, false, fmt.Errorf("convert %s %s: %w", table, id, err)
		}
		if len(conversion.Converted) == 0 && len(conversion.Unmapped) == 0 {
			return nil, false, nil
		}
		conversion.Table, conversion.ID, conversion.UserID = table, id, userID
		reportIndex[[3]string{table, id, userID}] = len(report)
		report = append(report, conversion)
		return rewritten, len(conversion.Converted) > 0, nil
	}

	var changedFilters []types.SavedFilterQueries
	for _, f := range filters {
		queries, changed, err := convert(types.SavedFilterTable.Name, f.ID, f.UserID, f.Queries)
		if err != nil {
			return nil, err
		}
		if changed {
			changedFilters = append(changedFilters, types.SavedFilterQueries{ID: f.ID, UserID: f.UserID, Queries: queries, Previous: f.Queries})
		}
	}
	var changedPreferences []types.UserPreferenceContent
	for _, p := range preferences {
		content, changed, err := convert(types.UserPreferenceTable.Name, p.Key, p.UserID, p.Content)
		if err != nil {
			return nil, err
		}
		if changed {
			changedPreferences = append(changedPreferences, types.UserPreferenceContent{UserID: p.UserID, Key: p.Key, Content: content, Previous: p.Content})
		}
	}
	if dryRun {
		return report, nil
	}
	if len(changedFilters) > 0 {
		skipped, err := store.UpdateSavedFilterQueries(ctx, changedFilters)
		if err != nil {
			return nil, fmt.Errorf("update saved filters: %w", err)
		}
		for _, f := range skipped {
			report[reportIndex[[3]string{types.SavedFilterTable.Name, f.ID, f.UserID}]].Skipped = true
		}
	}
	if len(changedPreferences) > 0 {
		skipped, err := store.UpdateUserPreferenceContents(ctx, changedPreferences)
		if err != nil {
			return nil, fmt.Errorf("update user preferences: %w", err)
		}
		for _, p := range skipped {
			report[reportIndex[[3]string{types.UserPreferenceTable.Name, p.Key, p.UserID}]].Skipped = true
		}
	}
	return report, nil
}

// ConvertPanelFilterValues replaces, in each tenant_gene_panel leaf of queries, a value designating exactly
// one of panels, by its code (any case) or one of its names (legacy, English, French), by that panel's code. A value that
// designates no panel or several (such as a name equal to another panel's code) is kept and returned as
// unmapped.
func ConvertPanelFilterValues(queries json.RawMessage, panels []types.UserPanel) (json.RawMessage, PanelFilterConversion, error) {
	conversion := PanelFilterConversion{Converted: map[string]string{}}
	codesByCode := map[string]map[string]bool{}
	codesByName := map[string]map[string]bool{}
	add := func(index map[string]map[string]bool, key, code string) {
		if key == "" {
			return
		}
		if index[key] == nil {
			index[key] = map[string]bool{}
		}
		index[key][code] = true
	}
	for _, p := range panels {
		add(codesByCode, strings.ToLower(p.Code), p.Code)
		add(codesByName, p.NameEn, p.Code)
		for _, name := range []*string{p.Name, p.NameFr} {
			if name != nil {
				add(codesByName, *name, p.Code)
			}
		}
	}

	decoder := json.NewDecoder(bytes.NewReader(queries))
	decoder.UseNumber()
	var root any
	if err := decoder.Decode(&root); err != nil {
		return nil, conversion, fmt.Errorf("parse queries: %w", err)
	}
	convert := func(value string) string {
		candidates := map[string]bool{}
		for code := range codesByCode[strings.ToLower(value)] {
			candidates[code] = true
		}
		for code := range codesByName[value] {
			candidates[code] = true
		}
		if len(candidates) == 1 {
			for code := range candidates {
				if code != value {
					conversion.Converted[value] = code
				}
				return code
			}
		}
		if !slices.Contains(conversion.Unmapped, value) {
			conversion.Unmapped = append(conversion.Unmapped, value)
		}
		return value
	}
	walkPanelLeaves(root, convert)
	if len(conversion.Converted) == 0 {
		return queries, conversion, nil
	}
	rewritten, err := json.Marshal(root)
	if err != nil {
		return nil, conversion, fmt.Errorf("write queries: %w", err)
	}
	return rewritten, conversion, nil
}

func walkPanelLeaves(node any, convert func(string) string) {
	switch n := node.(type) {
	case map[string]any:
		if n["field"] == types.TenantGenePanelField.GetAlias() {
			if values, ok := n["value"].([]any); ok {
				converted := make([]any, 0, len(values))
				seen := map[string]bool{}
				for _, v := range values {
					s, ok := v.(string)
					if !ok {
						converted = append(converted, v)
						continue
					}
					// Two names of one panel become the same code: keep it once.
					if code := convert(s); !seen[code] {
						seen[code] = true
						converted = append(converted, code)
					}
				}
				n["value"] = converted
			}
		}
		for _, child := range n {
			walkPanelLeaves(child, convert)
		}
	case []any:
		for _, child := range n {
			walkPanelLeaves(child, convert)
		}
	}
}
