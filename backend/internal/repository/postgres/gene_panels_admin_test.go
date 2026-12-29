package postgres

import (
	"testing"
	"time"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
)

var (
	kcnq2 = types.GenePanelGene{EnsemblID: "ENSG00000075043", Symbol: "KCNQ2", HgncID: "HGNC:6296"}
	scn1a = types.GenePanelGene{EnsemblID: "ENSG00000144285", Symbol: "SCN1A", HgncID: "HGNC:10585"}
	myh7  = types.GenePanelGene{EnsemblID: "ENSG00000092054", Symbol: "MYH7"}
)

// runGenePanels runs a test with a scratch tenant of its own.
func runGenePanels(t *testing.T, test func(t *testing.T, pg *gorm.DB, repo *GenePanelsRepository, tenant string)) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		test(t, env.Postgres, NewGenePanelsRepository(database.PostgresDB{DB: env.Postgres}), genePanelScratchTenant(t, env.Postgres))
	})
}

// uploadPanel gives a panel these genes, as a new version, and returns its id.
func uploadPanel(t *testing.T, pg *gorm.DB, repo *GenePanelsRepository, tenant, userID, code string, genes ...types.GenePanelGene) int {
	t.Helper()
	require.NoError(t, repo.PublishGenePanels(t.Context(), tenant, userID, "Upload.", []types.GenePanel{{Code: code, Name: code + " name", Genes: genes}}))
	var id int
	require.NoError(t, pg.Raw("SELECT id FROM panel WHERE tenant_code = ? AND code = ?", tenant, code).Scan(&id).Error)
	return id
}

func Test_GetPanel_GivesTheCurrentVersionWithItsAuthor(t *testing.T) {
	runGenePanels(t, func(t *testing.T, pg *gorm.DB, repo *GenePanelsRepository, tenant string) {
		userID := tenant + "-user"
		require.NoError(t, pg.Exec("INSERT INTO users (user_id, email, first_name, last_name) VALUES (?, ?, 'Test', 'Author')", userID, userID+"@lab.invalid").Error)
		t.Cleanup(func() { pg.Exec("DELETE FROM users WHERE user_id = ?", userID) })
		id := uploadPanel(t, pg, repo, tenant, userID, "GPEPI", scn1a, kcnq2)

		panel, err := repo.GetPanel(t.Context(), tenant, id)

		require.NoError(t, err)
		assert.WithinDuration(t, time.Now(), *panel.CreatedOn, time.Minute)
		assert.Equal(t, types.GenePanelSummary{ID: id, Code: "GPEPI", NameEn: "GPEPI name",
			CreatedOn: panel.CreatedOn, Version: 1, VersionDate: panel.VersionDate, VersionAuthor: "Test Author", GeneCount: 2}, panel.GenePanelSummary)
		require.Len(t, panel.Versions, 1)
		assert.Equal(t, "Test Author", panel.Versions[0].Author)
	})
}

func Test_GetPanel_GivesTheHistoryWithItsChangesNewestFirst(t *testing.T) {
	runGenePanels(t, func(t *testing.T, pg *gorm.DB, repo *GenePanelsRepository, tenant string) {
		uploadPanel(t, pg, repo, tenant, "", "GPEPI", scn1a, kcnq2)
		id := uploadPanel(t, pg, repo, tenant, "", "GPEPI", scn1a, myh7)

		panel, err := repo.GetPanel(t.Context(), tenant, id)

		require.NoError(t, err)
		require.Len(t, panel.Versions, 2)
		assert.Equal(t, 2, panel.Versions[0].Version)
		assert.Equal(t, []types.GenePanelGene{myh7}, panel.Versions[0].Added)
		assert.Equal(t, []types.GenePanelGene{kcnq2}, panel.Versions[0].Removed)
		assert.Equal(t, []types.GenePanelGene{kcnq2, scn1a}, panel.Versions[1].Genes)
	})
}

func Test_GenePanelReads_DoNotReachAnotherTenant(t *testing.T) {
	runGenePanels(t, func(t *testing.T, pg *gorm.DB, repo *GenePanelsRepository, tenant string) {
		id := uploadPanel(t, pg, repo, tenant, "", "GPEPI", scn1a)
		other := genePanelScratchTenant(t, pg)

		_, readErr := repo.GetPanel(t.Context(), other, id)
		_, genesErr := repo.GetVersionGenes(t.Context(), other, id, 1)
		_, exportErr := repo.ExportPanel(t.Context(), other, id, nil)
		panels, listErr := repo.ListPanels(t.Context(), other, "")
		filters, filterErr := repo.ListFilterPanels(t.Context(), other)
		genes, usedErr := repo.ListCurrentGenes(t.Context(), other)

		assert.ErrorIs(t, readErr, types.ErrGenePanelNotFound)
		assert.ErrorIs(t, genesErr, types.ErrGenePanelNotFound)
		assert.ErrorIs(t, exportErr, types.ErrGenePanelNotFound)
		require.NoError(t, listErr)
		assert.Empty(t, panels)
		require.NoError(t, filterErr)
		assert.Empty(t, filters)
		require.NoError(t, usedErr)
		assert.Empty(t, genes)
	})
}

func Test_ListPanels_GivesTheCurrentVersionSortedByCode(t *testing.T) {
	runGenePanels(t, func(t *testing.T, pg *gorm.DB, repo *GenePanelsRepository, tenant string) {
		uploadPanel(t, pg, repo, tenant, "", "GPEPI", scn1a, kcnq2)
		uploadPanel(t, pg, repo, tenant, "", "GPEPI", scn1a)
		require.NoError(t, pg.Exec("INSERT INTO panel (code, name_en, type_code, tenant_code) VALUES ('AAA', 'No gene', 'physical', ?)", tenant).Error)

		panels, err := repo.ListPanels(t.Context(), tenant, "")

		require.NoError(t, err)
		require.Len(t, panels, 2)
		assert.Equal(t, "AAA", panels[0].Code)
		assert.Zero(t, panels[0].Version)
		assert.Nil(t, panels[0].VersionDate)
		assert.Equal(t, "GPEPI", panels[1].Code)
		assert.Equal(t, 2, panels[1].Version)
		assert.Equal(t, 1, panels[1].GeneCount)
	})
}

func Test_ListPanels_ByGeneReadsTheCurrentVersionOnly(t *testing.T) {
	runGenePanels(t, func(t *testing.T, pg *gorm.DB, repo *GenePanelsRepository, tenant string) {
		uploadPanel(t, pg, repo, tenant, "", "GPEPI", scn1a, kcnq2)
		uploadPanel(t, pg, repo, tenant, "", "GPEPI", scn1a)
		uploadPanel(t, pg, repo, tenant, "", "GPONC", kcnq2)

		panels, err := repo.ListPanels(t.Context(), tenant, "kcnq2")

		require.NoError(t, err)
		require.Len(t, panels, 1)
		assert.Equal(t, "GPONC", panels[0].Code)
		assert.Equal(t, "KCNQ2", panels[0].MatchedGene)
	})
}

func Test_ListFilterPanels_NamesThePanelsInTheRequestLanguageWithTheirVersion(t *testing.T) {
	runGenePanels(t, func(t *testing.T, pg *gorm.DB, repo *GenePanelsRepository, tenant string) {
		uploadPanel(t, pg, repo, tenant, "", "GPEPI", scn1a)
		require.NoError(t, pg.Exec("UPDATE panel SET name_en = 'Epilepsy', name_fr = 'Épilepsie' WHERE tenant_code = ?", tenant).Error)
		require.NoError(t, pg.Exec("INSERT INTO panel (code, name_en, type_code, tenant_code) VALUES ('PRESC', 'No gene', 'physical', ?)", tenant).Error)

		panels, err := repo.ListFilterPanels(types.ContextWithLocale(t.Context(), types.LocaleFr), tenant)

		require.NoError(t, err)
		require.Len(t, panels, 2)
		assert.Equal(t, "Épilepsie", panels[0].Label)
		assert.Equal(t, 1, *panels[0].Version)
		assert.NotNil(t, panels[0].VersionDate)
		assert.Equal(t, types.GenePanelFilterValue{Key: "PRESC", Label: "No gene"}, panels[1])
	})
}

func Test_GetVersionGenes_TellsSinceWhichVersionEachGeneIsPresent(t *testing.T) {
	runGenePanels(t, func(t *testing.T, pg *gorm.DB, repo *GenePanelsRepository, tenant string) {
		uploadPanel(t, pg, repo, tenant, "", "GPEPI", scn1a)
		id := uploadPanel(t, pg, repo, tenant, "", "GPEPI", scn1a, kcnq2)

		genes, err := repo.GetVersionGenes(t.Context(), tenant, id, 2)

		require.NoError(t, err)
		assert.Equal(t, []types.GenePanelVersionGene{{GenePanelGene: kcnq2, SinceVersion: 2}, {GenePanelGene: scn1a, SinceVersion: 1}}, genes)
	})
}

func Test_GetVersionGenes_AnUnknownVersionIsNotFound(t *testing.T) {
	runGenePanels(t, func(t *testing.T, pg *gorm.DB, repo *GenePanelsRepository, tenant string) {
		id := uploadPanel(t, pg, repo, tenant, "", "GPEPI", scn1a)

		_, err := repo.GetVersionGenes(t.Context(), tenant, id, 2)

		assert.ErrorIs(t, err, types.ErrGenePanelVersionNotFound)
	})
}

func exportedVersionNumbers(exports []types.GenePanelExport) []int {
	numbers := make([]int, len(exports))
	for i, e := range exports {
		numbers[i] = e.Version.Version
	}
	return numbers
}

func Test_ExportPanel_GivesTheVersionsAskedForElseTheCurrentOne(t *testing.T) {
	runGenePanels(t, func(t *testing.T, pg *gorm.DB, repo *GenePanelsRepository, tenant string) {
		uploadPanel(t, pg, repo, tenant, "", "GPEPI", scn1a)
		uploadPanel(t, pg, repo, tenant, "", "GPEPI", scn1a, kcnq2)
		id := uploadPanel(t, pg, repo, tenant, "", "GPEPI", myh7)

		current, err := repo.ExportPanel(t.Context(), tenant, id, nil)
		require.NoError(t, err)
		asked, err := repo.ExportPanel(t.Context(), tenant, id, []int{2, 1})
		require.NoError(t, err)

		assert.Equal(t, []int{3}, exportedVersionNumbers(current))
		assert.Equal(t, []int{2, 1}, exportedVersionNumbers(asked))
		assert.Equal(t, []types.GenePanelGene{kcnq2, scn1a}, asked[0].Version.Genes)
		assert.Equal(t, "GPEPI", asked[0].Panel.Code)
	})
}

func Test_ExportPanel_AnUnknownVersionIsNotFound(t *testing.T) {
	runGenePanels(t, func(t *testing.T, pg *gorm.DB, repo *GenePanelsRepository, tenant string) {
		id := uploadPanel(t, pg, repo, tenant, "", "GPEPI", scn1a)

		_, err := repo.ExportPanel(t.Context(), tenant, id, []int{1, 2})

		assert.ErrorIs(t, err, types.ErrGenePanelVersionNotFound)
	})
}

func Test_ExportPanel_APanelWithoutGenesHasTheVersionZero(t *testing.T) {
	runGenePanels(t, func(t *testing.T, pg *gorm.DB, repo *GenePanelsRepository, tenant string) {
		var id int
		require.NoError(t, pg.Raw("INSERT INTO panel (code, name_en, type_code, tenant_code) VALUES ('PRESC', 'No gene', 'physical', ?) RETURNING id", tenant).Scan(&id).Error)

		exports, err := repo.ExportPanel(t.Context(), tenant, id, nil)

		require.NoError(t, err)
		assert.Equal(t, []int{0}, exportedVersionNumbers(exports))
	})
}

func Test_ListCurrentGenes_GroupsThePanelsOfAGene(t *testing.T) {
	runGenePanels(t, func(t *testing.T, pg *gorm.DB, repo *GenePanelsRepository, tenant string) {
		uploadPanel(t, pg, repo, tenant, "", "GPEPI", scn1a, kcnq2)
		epilepsy := uploadPanel(t, pg, repo, tenant, "", "GPEPI", scn1a)
		other := uploadPanel(t, pg, repo, tenant, "", "GPOTHER", scn1a)

		genes, err := repo.ListCurrentGenes(t.Context(), tenant)

		require.NoError(t, err)
		assert.Equal(t, []types.GenePanelUsedGene{{GenePanelGene: scn1a, PanelIDs: []int{epilepsy, other}}}, genes)
	})
}

func createPanel(t *testing.T, repo *GenePanelsRepository, tenant, code string, genes ...types.GenePanelGene) int {
	t.Helper()
	req := types.CreateGenePanelRequest{Code: types.TrimmedString(code), Note: "Initial version."}
	req.NameEn = types.TrimmedString(code + " name")
	id, err := repo.CreatePanel(t.Context(), tenant, "", req, genes)
	require.NoError(t, err)
	return id
}

func Test_CreatePanel_SavesTheFieldsAndAVersionOneWithItsAuthor(t *testing.T) {
	runGenePanels(t, func(t *testing.T, pg *gorm.DB, repo *GenePanelsRepository, tenant string) {
		userID := tenant + "-user"
		require.NoError(t, pg.Exec("INSERT INTO users (user_id, email, first_name, last_name) VALUES (?, ?, 'Test', 'Author')", userID, userID+"@lab.invalid").Error)
		t.Cleanup(func() { pg.Exec("DELETE FROM users WHERE user_id = ?", userID) })
		req := types.CreateGenePanelRequest{Code: "GPNEW", Note: "Initial version."}
		req.NameEn, req.NameFr, req.Description = "New", "Nouveau", "For tests"

		id, err := repo.CreatePanel(t.Context(), tenant, userID, req, []types.GenePanelGene{scn1a, kcnq2})
		require.NoError(t, err)

		panel, err := repo.GetPanel(t.Context(), tenant, id)
		require.NoError(t, err)
		assert.WithinDuration(t, time.Now(), *panel.CreatedOn, time.Minute)
		assert.Equal(t, types.GenePanelSummary{ID: id, Code: "GPNEW", NameEn: "New", NameFr: "Nouveau", Description: "For tests",
			CreatedOn: panel.CreatedOn, Version: 1, VersionDate: panel.VersionDate, VersionAuthor: "Test Author", GeneCount: 2}, panel.GenePanelSummary)
		require.Len(t, panel.Versions, 1)
		assert.Equal(t, "Test Author", panel.Versions[0].Author)
		assert.Equal(t, []types.GenePanelGene{kcnq2, scn1a}, panel.Versions[0].Genes)
	})
}

func Test_CreatePanel_ACodeTakenInAnotherCaseIsRefused(t *testing.T) {
	runGenePanels(t, func(t *testing.T, _ *gorm.DB, repo *GenePanelsRepository, tenant string) {
		require.NoError(t, repo.PublishGenePanels(t.Context(), tenant, "", "Upload.", []types.GenePanel{{Code: "gpepi", Name: "gpepi", Genes: epilepsyPanel.Genes}}))

		_, err := repo.CreatePanel(t.Context(), tenant, "", types.CreateGenePanelRequest{Code: "GPEPI", Note: "x"}, []types.GenePanelGene{scn1a})

		assert.ErrorIs(t, err, types.ErrGenePanelCodeExists)
	})
}

func Test_PublishVersion_KeepsTheHistoryWithItsChangesNewestFirst(t *testing.T) {
	runGenePanels(t, func(t *testing.T, _ *gorm.DB, repo *GenePanelsRepository, tenant string) {
		id := createPanel(t, repo, tenant, "GPEPI", scn1a, kcnq2)

		version, err := repo.PublishVersion(t.Context(), tenant, "", id, 1, "MYH7 in, KCNQ2 out.", []types.GenePanelGene{scn1a, myh7})
		require.NoError(t, err)
		assert.Equal(t, 2, version)

		panel, err := repo.GetPanel(t.Context(), tenant, id)
		require.NoError(t, err)
		assert.Equal(t, 2, panel.Version)
		require.Len(t, panel.Versions, 2)
		assert.Equal(t, 2, panel.Versions[0].Version)
		assert.Equal(t, "MYH7 in, KCNQ2 out.", panel.Versions[0].Note)
		assert.Equal(t, []types.GenePanelGene{myh7}, panel.Versions[0].Added)
		assert.Equal(t, []types.GenePanelGene{kcnq2}, panel.Versions[0].Removed)
		assert.Equal(t, []types.GenePanelGene{kcnq2, scn1a}, panel.Versions[1].Genes, "a published version does not change")
	})
}

func Test_PublishVersion_AnOutdatedBaseVersionIsRefused(t *testing.T) {
	runGenePanels(t, func(t *testing.T, pg *gorm.DB, repo *GenePanelsRepository, tenant string) {
		id := createPanel(t, repo, tenant, "GPEPI", scn1a)
		_, err := repo.PublishVersion(t.Context(), tenant, "", id, 1, "First.", []types.GenePanelGene{scn1a, kcnq2})
		require.NoError(t, err)

		_, err = repo.PublishVersion(t.Context(), tenant, "", id, 1, "Second.", []types.GenePanelGene{scn1a, myh7})

		assert.ErrorIs(t, err, types.ErrGenePanelVersionConflict)
		assert.Equal(t, []int{1, 2}, panelVersionNumbers(t, pg, tenant, "GPEPI"))
	})
}

func Test_PublishVersion_TheGenesOfTheCurrentVersionAreRefused(t *testing.T) {
	runGenePanels(t, func(t *testing.T, _ *gorm.DB, repo *GenePanelsRepository, tenant string) {
		id := createPanel(t, repo, tenant, "GPEPI", scn1a, kcnq2)

		_, err := repo.PublishVersion(t.Context(), tenant, "", id, 1, "Nothing.", []types.GenePanelGene{kcnq2, scn1a})

		assert.ErrorIs(t, err, types.ErrGenePanelUnchanged)
	})
}

func Test_PublishVersion_APanelWithoutGenesStartsAtVersionOne(t *testing.T) {
	runGenePanels(t, func(t *testing.T, pg *gorm.DB, repo *GenePanelsRepository, tenant string) {
		var id int
		require.NoError(t, pg.Raw("INSERT INTO panel (code, name_en, type_code, tenant_code) VALUES ('PRESC', 'Prescription', 'physical', ?) RETURNING id", tenant).Scan(&id).Error)

		version, err := repo.PublishVersion(t.Context(), tenant, "", id, 0, "First genes.", []types.GenePanelGene{scn1a})

		require.NoError(t, err)
		assert.Equal(t, 1, version)
	})
}

func Test_GenePanelWrites_DoNotReachAnotherTenant(t *testing.T) {
	runGenePanels(t, func(t *testing.T, pg *gorm.DB, repo *GenePanelsRepository, tenant string) {
		id := createPanel(t, repo, tenant, "GPEPI", scn1a)
		other := genePanelScratchTenant(t, pg)

		_, publishErr := repo.PublishVersion(t.Context(), other, "", id, 1, "x", []types.GenePanelGene{kcnq2})
		_, readErr := repo.GetPanel(t.Context(), other, id)
		_, genesErr := repo.GetVersionGenes(t.Context(), other, id, 1)
		_, currentErr := repo.CurrentPanelGenes(t.Context(), other, id)

		assert.ErrorIs(t, publishErr, types.ErrGenePanelNotFound)
		assert.ErrorIs(t, readErr, types.ErrGenePanelNotFound)
		assert.ErrorIs(t, genesErr, types.ErrGenePanelNotFound)
		assert.ErrorIs(t, currentErr, types.ErrGenePanelNotFound)
		assert.ErrorIs(t, repo.UpdatePanel(t.Context(), other, id, types.UpdateGenePanelRequest{NameEn: "x"}), types.ErrGenePanelNotFound)
		assert.ErrorIs(t, repo.DeletePanel(t.Context(), other, id), types.ErrGenePanelNotFound)
		assert.Len(t, readTenantPanels(t, pg, tenant), 1)
	})
}

func Test_UpdatePanel_ChangesTheLabelsWithoutANewVersion(t *testing.T) {
	runGenePanels(t, func(t *testing.T, pg *gorm.DB, repo *GenePanelsRepository, tenant string) {
		id := createPanel(t, repo, tenant, "GPEPI", scn1a)

		require.NoError(t, repo.UpdatePanel(t.Context(), tenant, id, types.UpdateGenePanelRequest{NameEn: "Renamed", Description: "Now described"}))

		panel, err := repo.GetPanel(t.Context(), tenant, id)
		require.NoError(t, err)
		assert.Equal(t, "Renamed", panel.NameEn)
		assert.Equal(t, "Now described", panel.Description)
		assert.Equal(t, "GPEPI", panel.Code)
		assert.Equal(t, []int{1}, panelVersionNumbers(t, pg, tenant, "GPEPI"))
	})
}

func Test_DeletePanel_RemovesThePanelWithItsVersions(t *testing.T) {
	runGenePanels(t, func(t *testing.T, pg *gorm.DB, repo *GenePanelsRepository, tenant string) {
		id := createPanel(t, repo, tenant, "GPEPI", scn1a)

		require.NoError(t, repo.DeletePanel(t.Context(), tenant, id))

		assert.Empty(t, readTenantPanels(t, pg, tenant))
		var versions int
		require.NoError(t, pg.Raw("SELECT count(*) FROM panel_version WHERE panel_id = ?", id).Scan(&versions).Error)
		assert.Zero(t, versions)
	})
}

func Test_DeletePanel_APanelThatAnAnalysisUsesIsRefusedAndTheAnalysisNamed(t *testing.T) {
	runGenePanels(t, func(t *testing.T, pg *gorm.DB, repo *GenePanelsRepository, tenant string) {
		id := createPanel(t, repo, tenant, "GPEPI", scn1a)
		insertCatalogUsingPanel(t, pg, 9040, tenant, "GPEPI")

		err := repo.DeletePanel(t.Context(), tenant, id)

		var inUse *types.GenePanelInUseError
		require.ErrorAs(t, err, &inUse)
		assert.Equal(t, []string{"GPTEST"}, inUse.Analyses)
		assert.Len(t, readTenantPanels(t, pg, tenant), 1)
	})
}
