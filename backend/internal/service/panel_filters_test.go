package service

import (
	"context"
	"encoding/json"
	"testing"

	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func strPtr(s string) *string { return &s }

var testPanels = []types.UserPanel{
	{UserID: "u1", Code: "EPILEP", NameEn: "Epilepsy", NameFr: strPtr("Épilepsie")},
	{UserID: "u1", Code: "HEART", NameEn: "Heart diseases"},
	{UserID: "u1", Code: "HEART2", NameEn: "Heart diseases"},
}

func panelQueries(values string) json.RawMessage {
	return json.RawMessage(`[{"id":"q1","op":"and","content":[` +
		`{"op":"in","content":{"field":"tenant_gene_panel","value":[` + values + `]}},` +
		`{"op":"in","content":{"field":"omim_gene_panel","value":["Epilepsy"]}}]}]`)
}

func Test_ConvertPanelFilterValues_ReplacesAPanelNameByItsCode(t *testing.T) {
	t.Parallel()
	queries, conversion, err := ConvertPanelFilterValues(panelQueries(`"Epilepsy","Épilepsie"`), testPanels)

	require.NoError(t, err)
	assert.JSONEq(t, string(panelQueries(`"EPILEP"`)), string(queries), "only the tenant_gene_panel values change, each code once")
	assert.Equal(t, map[string]string{"Epilepsy": "EPILEP", "Épilepsie": "EPILEP"}, conversion.Converted)
	assert.Empty(t, conversion.Unmapped)
}

func Test_ConvertPanelFilterValues_ReplacesALegacyNameChangedSinceByTheCode(t *testing.T) {
	t.Parallel()
	legacy := "Épilepsies"
	panels := []types.UserPanel{{UserID: "u1", Code: "EPILEP", Name: &legacy, NameEn: "Epilepsy"}}

	queries, conversion, err := ConvertPanelFilterValues(panelQueries(`"Épilepsies"`), panels)

	require.NoError(t, err)
	assert.JSONEq(t, string(panelQueries(`"EPILEP"`)), string(queries))
	assert.Equal(t, map[string]string{"Épilepsies": "EPILEP"}, conversion.Converted)
}

func Test_ConvertPanelFilterValues_KeepsACode(t *testing.T) {
	t.Parallel()
	original := panelQueries(`"EPILEP"`)

	queries, conversion, err := ConvertPanelFilterValues(original, testPanels)

	require.NoError(t, err)
	assert.Equal(t, string(original), string(queries))
	assert.Empty(t, conversion.Converted)
	assert.Empty(t, conversion.Unmapped)
}

func Test_ConvertPanelFilterValues_KeepsAndReportsOnceANameOfNoPanelOrOfSeveral(t *testing.T) {
	t.Parallel()
	original := panelQueries(`"Heart diseases","Unknown","Unknown"`)

	queries, conversion, err := ConvertPanelFilterValues(original, testPanels)

	require.NoError(t, err)
	assert.Equal(t, string(original), string(queries))
	assert.Equal(t, []string{"Heart diseases", "Unknown"}, conversion.Unmapped)
}

func Test_ConvertPanelFilterValues_ReplacesACodeInAnotherCaseByTheCode(t *testing.T) {
	t.Parallel()
	queries, conversion, err := ConvertPanelFilterValues(panelQueries(`"epilep"`), testPanels)

	require.NoError(t, err)
	assert.JSONEq(t, string(panelQueries(`"EPILEP"`)), string(queries))
	assert.Equal(t, map[string]string{"epilep": "EPILEP"}, conversion.Converted)
}

func Test_ConvertPanelFilterValues_KeepsAndReportsANameThatIsAlsoAnotherPanelsCode(t *testing.T) {
	t.Parallel()
	panels := []types.UserPanel{
		{UserID: "u1", Code: "EPILEP", NameEn: "Epilepsy"},
		{UserID: "u1", Code: "Epilepsy", NameEn: "Epilepsy"},
	}
	original := panelQueries(`"Epilepsy"`)

	queries, conversion, err := ConvertPanelFilterValues(original, panels)

	require.NoError(t, err)
	assert.Equal(t, string(original), string(queries))
	assert.Equal(t, []string{"Epilepsy"}, conversion.Unmapped)
}

func Test_ConvertPanelFilterValues_InvalidJSON_Error(t *testing.T) {
	t.Parallel()
	_, _, err := ConvertPanelFilterValues(json.RawMessage(`[{`), testPanels)

	assert.ErrorContains(t, err, "parse queries")
}

type fakePanelFilterStore struct {
	filters            []types.SavedFilterQueries
	preferences        []types.UserPreferenceContent
	panels             []types.UserPanel
	updatedFilters     []types.SavedFilterQueries
	updatedPreferences []types.UserPreferenceContent
	changedSinceRead   bool
}

func (f *fakePanelFilterStore) ListSavedFilterQueriesWithField(_ context.Context, _ string) ([]types.SavedFilterQueries, error) {
	return f.filters, nil
}

func (f *fakePanelFilterStore) ListUserPreferencesWithField(_ context.Context, _ string) ([]types.UserPreferenceContent, error) {
	return f.preferences, nil
}

func (f *fakePanelFilterStore) ListUserPanels(_ context.Context) ([]types.UserPanel, error) {
	return f.panels, nil
}

func (f *fakePanelFilterStore) UpdateSavedFilterQueries(_ context.Context, filters []types.SavedFilterQueries) ([]types.SavedFilterQueries, error) {
	if f.changedSinceRead {
		return filters, nil
	}
	f.updatedFilters = filters
	return nil, nil
}

func (f *fakePanelFilterStore) UpdateUserPreferenceContents(_ context.Context, preferences []types.UserPreferenceContent) ([]types.UserPreferenceContent, error) {
	if f.changedSinceRead {
		return preferences, nil
	}
	f.updatedPreferences = preferences
	return nil, nil
}

func Test_ConvertSavedPanelFilters_ConvertsFiltersAndPreferencesAgainstTheOwnersPanelsOnly(t *testing.T) {
	t.Parallel()
	store := &fakePanelFilterStore{
		filters: []types.SavedFilterQueries{
			{ID: "f1", UserID: "u1", Queries: panelQueries(`"Epilepsy"`)},
			{ID: "f2", UserID: "u2", Queries: panelQueries(`"Epilepsy"`)},
		},
		preferences: []types.UserPreferenceContent{{UserID: "u1", Key: "query-builder-snv", Content: panelQueries(`"Épilepsie"`)}},
		panels:      testPanels,
	}

	report, err := ConvertSavedPanelFilters(context.Background(), store, false)

	require.NoError(t, err)
	require.Len(t, store.updatedFilters, 1)
	assert.Equal(t, "f1", store.updatedFilters[0].ID)
	assert.JSONEq(t, string(panelQueries(`"EPILEP"`)), string(store.updatedFilters[0].Queries))
	assert.JSONEq(t, string(panelQueries(`"Epilepsy"`)), string(store.updatedFilters[0].Previous), "the update applies only to the queries as read")
	require.Len(t, store.updatedPreferences, 1)
	assert.Equal(t, "query-builder-snv", store.updatedPreferences[0].Key)
	assert.JSONEq(t, string(panelQueries(`"EPILEP"`)), string(store.updatedPreferences[0].Content))
	assert.JSONEq(t, string(panelQueries(`"Épilepsie"`)), string(store.updatedPreferences[0].Previous))
	assert.Equal(t, []PanelFilterConversion{
		{Table: "saved_filter", ID: "f1", UserID: "u1", Converted: map[string]string{"Epilepsy": "EPILEP"}},
		{Table: "saved_filter", ID: "f2", UserID: "u2", Converted: map[string]string{}, Unmapped: []string{"Epilepsy"}},
		{Table: "user_preference", ID: "query-builder-snv", UserID: "u1", Converted: map[string]string{"Épilepsie": "EPILEP"}},
	}, report)
}

func Test_ConvertSavedPanelFilters_DryRun_WritesNothing(t *testing.T) {
	t.Parallel()
	store := &fakePanelFilterStore{
		filters:     []types.SavedFilterQueries{{ID: "f1", UserID: "u1", Queries: panelQueries(`"Epilepsy"`)}},
		preferences: []types.UserPreferenceContent{{UserID: "u1", Key: "query-builder-snv", Content: panelQueries(`"Epilepsy"`)}},
		panels:      testPanels,
	}

	report, err := ConvertSavedPanelFilters(context.Background(), store, true)

	require.NoError(t, err)
	assert.Nil(t, store.updatedFilters)
	assert.Nil(t, store.updatedPreferences)
	assert.Len(t, report, 2)
}

func Test_ConvertSavedPanelFilters_ReportsAsSkippedWhatChangedSinceTheRead(t *testing.T) {
	t.Parallel()
	store := &fakePanelFilterStore{
		filters:          []types.SavedFilterQueries{{ID: "f1", UserID: "u1", Queries: panelQueries(`"Epilepsy"`)}},
		preferences:      []types.UserPreferenceContent{{UserID: "u1", Key: "query-builder-snv", Content: panelQueries(`"Epilepsy"`)}},
		panels:           testPanels,
		changedSinceRead: true,
	}

	report, err := ConvertSavedPanelFilters(context.Background(), store, false)

	require.NoError(t, err)
	require.Len(t, report, 2)
	assert.True(t, report[0].Skipped)
	assert.True(t, report[1].Skipped)
}
