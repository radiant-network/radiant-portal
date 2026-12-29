package service

import (
	"context"
	"errors"
	"testing"

	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

type fakeAdminGenes struct {
	fakeGeneResolver
	lookup        *types.HgncLookup
	gotHgncIDs    []string
	gotEnsemblIDs []string
}

func (f *fakeAdminGenes) LookupHgncSymbols(_ context.Context, hgncIDs, ensemblIDs []string) (*types.HgncLookup, error) {
	f.gotHgncIDs, f.gotEnsemblIDs = hgncIDs, ensemblIDs
	return f.lookup, nil
}

type fakeAdminStore struct {
	current  []types.GenePanelGene
	used     []types.GenePanelUsedGene
	err      error
	written  bool
	gotGenes []types.GenePanelGene
	gotBase  int
}

func (f *fakeAdminStore) ListCurrentGenes(context.Context, string) ([]types.GenePanelUsedGene, error) {
	return f.used, nil
}

func (f *fakeAdminStore) CurrentPanelGenes(context.Context, string, int) ([]types.GenePanelGene, error) {
	return f.current, nil
}

func (f *fakeAdminStore) CreatePanel(_ context.Context, _, _ string, _ types.CreateGenePanelRequest, genes []types.GenePanelGene) (int, error) {
	f.written, f.gotGenes = true, genes
	return 7, f.err
}

func (f *fakeAdminStore) PublishVersion(_ context.Context, _, _ string, _, baseVersion int, _ string, genes []types.GenePanelGene) (int, error) {
	f.written, f.gotBase, f.gotGenes = true, baseVersion, genes
	return baseVersion + 1, f.err
}

func (f *fakeAdminStore) DeletePanel(context.Context, string, int) error {
	f.written = true
	return f.err
}

func newTestAdmin(genes ...types.GeneResult) (*GenePanelAdmin, *fakeAdminGenes, *fakeAdminStore, *fakeGenePanelMV) {
	resolver := &fakeAdminGenes{fakeGeneResolver: fakeGeneResolver{genes: genes}}
	store, mv := &fakeAdminStore{}, &fakeGenePanelMV{}
	return NewGenePanelAdmin(resolver, store, mv), resolver, store, mv
}

func publishRequest(base int, ids ...string) types.PublishGenePanelVersionRequest {
	return types.PublishGenePanelVersionRequest{BaseVersion: &base, GeneIDs: ids, Note: "x"}
}

func Test_GenePanelAdmin_Match_SplitsTheEntriesKeptOnce(t *testing.T) {
	admin, resolver, _, _ := newTestAdmin(scn1a, types.GeneResult{GeneID: "ENSG00000000460", Name: "FIRRM", HgncSymbol: "C1orf112", HgncID: "HGNC:25565"})

	match, err := admin.Match(t.Context(), []string{" scn1a ", "SCN1A", "", "C1ORF112", "NOTAGENE"})

	require.NoError(t, err)
	assert.Equal(t, []string{"SCN1A", "C1ORF112", "NOTAGENE"}, resolver.gotInputs)
	assert.Equal(t, &types.GenePanelMatch{
		Matched: []types.GenePanelMatchedEntry{
			{Entry: "scn1a", Genes: []types.GenePanelGene{{EnsemblID: "ENSG00000144285", Symbol: "SCN1A"}}},
			{Entry: "C1ORF112", Genes: []types.GenePanelGene{{EnsemblID: "ENSG00000000460", Symbol: "FIRRM", HgncID: "HGNC:25565"}}},
		},
		Unmatched: []string{"NOTAGENE"},
	}, match)
}

func Test_GenePanelAdmin_Create_SavesTheEnsemblNamesThenRefreshesTheMV(t *testing.T) {
	admin, _, store, mv := newTestAdmin(scn1a)

	result, err := admin.Create(t.Context(), "radiant", "user-1", types.CreateGenePanelRequest{GeneIDs: []string{scn1a.GeneID}})

	require.NoError(t, err)
	assert.Equal(t, &types.GenePanelWriteResult{ID: 7, Version: 1, FiltersRefreshed: true}, result)
	assert.Equal(t, []types.GenePanelGene{{EnsemblID: scn1a.GeneID, Symbol: "SCN1A"}}, store.gotGenes)
	assert.Equal(t, "radiant", mv.gotTenant)
}

func Test_GenePanelAdmin_Create_AnUnknownGeneWritesNothing(t *testing.T) {
	admin, _, store, _ := newTestAdmin(scn1a)

	_, err := admin.Create(t.Context(), "radiant", "user-1", types.CreateGenePanelRequest{GeneIDs: []string{scn1a.GeneID, "ENSG99"}})

	var unknown *types.UnknownGenesError
	require.ErrorAs(t, err, &unknown)
	assert.Equal(t, []string{"ENSG99"}, unknown.IDs)
	assert.False(t, store.written)
}

func Test_GenePanelAdmin_Create_ADuplicateKeepsTheGenesThatEnsemblLostAsSaved(t *testing.T) {
	admin, _, store, _ := newTestAdmin(scn1a)
	lost := types.GenePanelGene{EnsemblID: "ENSG99", Symbol: "LOST1", HgncID: "HGNC:1"}
	store.current = []types.GenePanelGene{lost}

	_, err := admin.Create(t.Context(), "radiant", "user-1", types.CreateGenePanelRequest{GeneIDs: []string{scn1a.GeneID, "ENSG99"}, SourcePanelID: 3})

	require.NoError(t, err)
	assert.Contains(t, store.gotGenes, lost)
}

func Test_GenePanelAdmin_Publish_KeepsAGeneThatEnsemblLostAndRenamesTheOthers(t *testing.T) {
	admin, _, store, _ := newTestAdmin(scn1a)
	lost := types.GenePanelGene{EnsemblID: "ENSG99", Symbol: "LOST1"}
	store.current = []types.GenePanelGene{lost, {EnsemblID: scn1a.GeneID, Symbol: "OLDNAME"}}

	result, err := admin.Publish(t.Context(), "radiant", "user-1", 7, publishRequest(2, "ENSG99", scn1a.GeneID))

	require.NoError(t, err)
	assert.Equal(t, 3, result.Version)
	assert.Equal(t, 2, store.gotBase)
	assert.Equal(t, []types.GenePanelGene{lost, {EnsemblID: scn1a.GeneID, Symbol: "SCN1A"}}, store.gotGenes)
}

func Test_GenePanelAdmin_Publish_AStoreErrorDoesNotRefreshTheMV(t *testing.T) {
	admin, _, store, mv := newTestAdmin(scn1a)
	store.err = types.ErrGenePanelVersionConflict

	_, err := admin.Publish(t.Context(), "radiant", "user-1", 7, publishRequest(2, scn1a.GeneID))

	assert.ErrorIs(t, err, types.ErrGenePanelVersionConflict)
	assert.Empty(t, mv.gotTenant)
}

func Test_GenePanelAdmin_Delete_AFailedRefreshIsInTheResultNotAnError(t *testing.T) {
	admin, _, store, mv := newTestAdmin()
	mv.err = errors.New("jdbc timeout")

	result, err := admin.Delete(t.Context(), "radiant", 7)

	require.NoError(t, err)
	assert.True(t, store.written)
	assert.False(t, result.FiltersRefreshed)
}

func Test_GenePanelAdmin_HgncChanges_LooksUpAGeneWithoutHgncIDByItsEnsemblID(t *testing.T) {
	admin, genes, store, _ := newTestAdmin()
	store.used = []types.GenePanelUsedGene{
		{GenePanelGene: types.GenePanelGene{EnsemblID: "E1", Symbol: "A", HgncID: "HGNC:1"}, PanelIDs: []int{1}},
		{GenePanelGene: types.GenePanelGene{EnsemblID: "E2", Symbol: "B"}, PanelIDs: []int{1}},
	}
	genes.lookup = &types.HgncLookup{ByHgncID: map[string]string{"HGNC:1": "A"}, ByEnsemblID: map[string]string{"E2": "NEW"}}

	changes, err := admin.HgncChanges(t.Context(), "radiant")

	require.NoError(t, err)
	assert.Equal(t, []string{"HGNC:1"}, genes.gotHgncIDs)
	assert.Equal(t, []string{"E2"}, genes.gotEnsemblIDs)
	assert.Equal(t, []types.GenePanelHgncChange{{EnsemblID: "E2", Symbol: "B", Status: types.HgncChangeRenamed, CurrentSymbol: "NEW", PanelIDs: []int{1}}}, changes)
}
