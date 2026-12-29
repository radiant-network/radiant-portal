package starrocks

import (
	"testing"

	_ "github.com/go-sql-driver/mysql"
	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
)

func Test_GetTermAutoComplete(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewTermsRepository(database.StarrocksDB{DB: env.Starrocks})
		terms, err := repo.GetTermAutoComplete(t.Context(), types.MondoTable.Name, "blood", 20)
		assert.NoError(t, err)
		assert.Equal(t, 2, len(*terms))
		assert.Equal(t, "MONDO:0000001", (*terms)[0].Source.ID)
		assert.Equal(t, "blood group incompatibility", (*terms)[0].Source.Name)
		assert.Equal(t, "MONDO:0000001", (*terms)[0].HighLight.ID)
		assert.Equal(t, "<strong>blood</strong> group incompatibility", (*terms)[0].HighLight.Name)
		assert.Equal(t, "MONDO:0000002", (*terms)[1].Source.ID)
	})
}

func Test_GetTermAutoCompleteWithLimit(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewTermsRepository(database.StarrocksDB{DB: env.Starrocks})
		terms, err := repo.GetTermAutoComplete(t.Context(), types.MondoTable.Name, "blood", 1)
		assert.NoError(t, err)
		assert.Equal(t, 1, len(*terms))
		assert.Equal(t, "MONDO:0000001", (*terms)[0].Source.ID)
		assert.Equal(t, "blood group incompatibility", (*terms)[0].Source.Name)
		assert.Equal(t, "MONDO:0000001", (*terms)[0].HighLight.ID)
		assert.Equal(t, "<strong>blood</strong> group incompatibility", (*terms)[0].HighLight.Name)
	})
}

func Test_GetTermAutoCompleteNoResult(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewTermsRepository(database.StarrocksDB{DB: env.Starrocks})
		terms, err := repo.GetTermAutoComplete(t.Context(), types.MondoTable.Name, "not_here", 20)
		assert.NoError(t, err)
		assert.Equal(t, 0, len(*terms))
	})
}

func Test_GetTermNameById(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewTermsRepository(database.StarrocksDB{DB: env.Starrocks})
		term, err := repo.GetTermNameById(t.Context(), types.MondoTable.Name, "MONDO:0000003")
		assert.NoError(t, err)
		assert.Equal(t, "colorblindness, partial", *term)
	})
}

func Test_GetTermNameByIdNoResult(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewTermsRepository(database.StarrocksDB{DB: env.Starrocks})
		term, err := repo.GetTermNameById(t.Context(), types.MondoTable.Name, "MONDO:not_existing")
		assert.NoError(t, err)
		assert.Nil(t, term)
	})
}

func treeByID(tree []types.TreeTerm) map[string]types.TreeTerm {
	byID := map[string]types.TreeTerm{}
	for _, term := range tree {
		byID[term.ID] = term
	}
	return byID
}

func Test_GetHPOTree_ListsEachTermOfTheSubTreeOnceWithItsParentsInside(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewTermsRepository(database.StarrocksDB{DB: env.Starrocks})
		tree, err := repo.GetHPOTree(t.Context())
		assert.NoError(t, err)

		byID := treeByID(tree)
		assert.Len(t, tree, 20)
		assert.Len(t, byID, len(tree), "a term with several parents is listed once")

		root := byID[types.HPORootID]
		assert.Equal(t, "Phenotypic abnormality", root.Name)
		assert.Equal(t, types.JsonArray[string]{}, root.Parents)
		assert.Equal(t, types.JsonArray[string]{"HP:0000118"}, byID["HP:0000002"].Parents)
		assert.ElementsMatch(t, types.JsonArray[string]{"HP:0012443", "HP:0000002"}, byID["HP:0007068"].Parents)
		// HP:0010519 also has a parent in the mode of inheritance branch
		assert.Equal(t, types.JsonArray[string]{"HP:0000118"}, byID["HP:0010519"].Parents)
		// Above the root, in another branch, and without parents (obsolete)
		for _, excluded := range []string{"HP:0000001", "HP:0000005", "HP:0000006", "HP:0040000"} {
			assert.NotContains(t, byID, excluded)
		}
	})
}

func Test_GetHPOTree_NamesInFrenchWithEnglishFallback(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewTermsRepository(database.StarrocksDB{DB: env.Starrocks})
		tree, err := repo.GetHPOTree(types.ContextWithLocale(t.Context(), types.LocaleFr))
		assert.NoError(t, err)

		byID := treeByID(tree)
		assert.Equal(t, "Anomalie phénotypique", byID[types.HPORootID].Name)
		assert.Equal(t, "Abnormality of body height", byID["HP:0000002"].Name)
	})
}

func Test_GetMondoTree_ListsTheHumanDiseaseSubTreeInEnglish(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		repo := NewTermsRepository(database.StarrocksDB{DB: env.Starrocks})
		tree, err := repo.GetMondoTree(types.ContextWithLocale(t.Context(), types.LocaleFr))
		assert.NoError(t, err)

		// MONDO:0000001 is above the root and has no parents, MONDO:0005583 is in another branch
		assert.Equal(t, []types.TreeTerm{
			{ID: "MONDO:0000002", Name: "blood vessel neoplasm", Parents: types.JsonArray[string]{"MONDO:0700096", "MONDO:0700092"}},
			{ID: "MONDO:0000003", Name: "colorblindness, partial", Parents: types.JsonArray[string]{"MONDO:0700096"}},
			{ID: "MONDO:0700092", Name: "neurodevelopmental disorder", Parents: types.JsonArray[string]{"MONDO:0700096"}},
			{ID: types.MondoRootID, Name: "human disease", Parents: types.JsonArray[string]{}},
		}, tree)
	})
}
