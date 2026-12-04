package starrocks

import (
	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"slices"
	"testing"
)

func Test_GetVariantGenePanelConditions_Omim(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGenePanelsRepository(database.StarrocksDB{DB: env.Starrocks})
		result, err := repo.GetVariantGenePanelConditions(t.Context(), "omim", 1000, "")
		assert.NoError(t, err)
		value, ok := ((*result).Conditions)["BRAF"]
		assert.True(t, ok)
		assert.Len(t, value, 2)
		assert.Equal(t, int64(2), result.CountOmim)
		assert.Equal(t, int64(2), result.CountOrphanet)
		assert.Equal(t, int64(3), result.CountHpo)
	})
}

func Test_GetVariantGenePanelConditions_Omim_WithFilter(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGenePanelsRepository(database.StarrocksDB{DB: env.Starrocks})
		result, err := repo.GetVariantGenePanelConditions(t.Context(), "omim", 1000, "2")
		assert.NoError(t, err)
		value, ok := ((*result).Conditions)["BRAF"]
		assert.True(t, ok)
		assert.Len(t, value, 1)
		assert.Equal(t, int64(1), result.CountOmim)
		assert.Equal(t, int64(1), result.CountOrphanet)
		assert.Equal(t, int64(0), result.CountHpo)
	})
}

func Test_GetVariantGenePanelConditions_Hpo(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGenePanelsRepository(database.StarrocksDB{DB: env.Starrocks})
		result, err := repo.GetVariantGenePanelConditions(t.Context(), "hpo", 1000, "")
		assert.NoError(t, err)
		value, ok := ((*result).Conditions)["BRAF"]
		assert.True(t, ok)
		assert.Len(t, value, 3)
		assert.Equal(t, int64(2), result.CountOmim)
		assert.Equal(t, int64(2), result.CountOrphanet)
		assert.Equal(t, int64(3), result.CountHpo)
	})
}

func Test_GetVariantGenePanelConditions_Hpo_WithFilter(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGenePanelsRepository(database.StarrocksDB{DB: env.Starrocks})
		result, err := repo.GetVariantGenePanelConditions(t.Context(), "hpo", 1000, "Canthus")
		assert.NoError(t, err)
		value, ok := ((*result).Conditions)["BRAF"]
		assert.True(t, ok)
		assert.Len(t, value, 1)
		assert.Equal(t, int64(0), result.CountOmim)
		assert.Equal(t, int64(0), result.CountOrphanet)
		assert.Equal(t, int64(1), result.CountHpo)
	})
}

func Test_GetVariantGenePanelConditions_Orphanet(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGenePanelsRepository(database.StarrocksDB{DB: env.Starrocks})
		result, err := repo.GetVariantGenePanelConditions(t.Context(), "orphanet", 1000, "")
		assert.NoError(t, err)
		value, ok := ((*result).Conditions)["BRAF"]
		assert.True(t, ok)
		assert.Len(t, value, 2)
		assert.Equal(t, int64(2), result.CountOmim)
		assert.Equal(t, int64(2), result.CountOrphanet)
		assert.Equal(t, int64(3), result.CountHpo)
	})
}

func Test_GetVariantGenePanelConditions_Orphanet_WithFilter(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGenePanelsRepository(database.StarrocksDB{DB: env.Starrocks})
		result, err := repo.GetVariantGenePanelConditions(t.Context(), "orphanet", 1000, "1")
		assert.NoError(t, err)
		value, ok := ((*result).Conditions)["BRAF"]
		assert.True(t, ok)
		assert.Len(t, value, 1)
		assert.Equal(t, int64(1), result.CountOmim)
		assert.Equal(t, int64(1), result.CountOrphanet)
		assert.Equal(t, int64(0), result.CountHpo)
	})
}

func Test_GetVariantGenePanelConditions_InvalidTable(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "gene_panels"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGenePanelsRepository(database.StarrocksDB{DB: env.Starrocks})
		result, err := repo.GetVariantGenePanelConditions(t.Context(), "invalid_table", 1000, "")
		assert.Error(t, err)
		assert.Nil(t, result)
	})
}

func Test_ListTenantGenePanels_ListsEveryPanelUploadedOnesIncludedByCode(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewGenePanelsRepository(database.StarrocksDB{DB: env.Starrocks})

		panels, err := repo.ListTenantGenePanels(t.Context())

		require.NoError(t, err)
		// With no tenant bound, the list holds the panels that tests of other packages write meanwhile.
		fixturePanels := slices.DeleteFunc(panels, func(p types.FiltersValue) bool {
			return !slices.Contains([]string{"EPILEP", "HEART", "ONCO"}, p.Key)
		})
		assert.Equal(t, []types.FiltersValue{
			{Key: "EPILEP", Label: "Epilepsy"},
			{Key: "HEART", Label: "Heart diseases"},
			{Key: "ONCO", Label: "Oncology"},
		}, fixturePanels)
	})
}
