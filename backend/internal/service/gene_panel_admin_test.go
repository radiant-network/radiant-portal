package service

import (
	"context"
	"testing"

	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

type fakeAdminGenes struct {
	lookup        *types.HgncLookup
	gotHgncIDs    []string
	gotEnsemblIDs []string
}

func (f *fakeAdminGenes) LookupHgncSymbols(_ context.Context, hgncIDs, ensemblIDs []string) (*types.HgncLookup, error) {
	f.gotHgncIDs, f.gotEnsemblIDs = hgncIDs, ensemblIDs
	return f.lookup, nil
}

type fakeAdminStore struct {
	used []types.GenePanelUsedGene
}

func (f *fakeAdminStore) ListCurrentGenes(context.Context, string) ([]types.GenePanelUsedGene, error) {
	return f.used, nil
}

func Test_GenePanelAdmin_HgncChanges_LooksUpAGeneWithoutHgncIDByItsEnsemblID(t *testing.T) {
	genes, store := &fakeAdminGenes{}, &fakeAdminStore{}
	store.used = []types.GenePanelUsedGene{
		{GenePanelGene: types.GenePanelGene{EnsemblID: "E1", Symbol: "A", HgncID: "HGNC:1"}, PanelIDs: []int{1}},
		{GenePanelGene: types.GenePanelGene{EnsemblID: "E2", Symbol: "B"}, PanelIDs: []int{1}},
	}
	genes.lookup = &types.HgncLookup{ByHgncID: map[string]string{"HGNC:1": "A"}, ByEnsemblID: map[string]string{"E2": "NEW"}}

	changes, err := NewGenePanelAdmin(genes, store).HgncChanges(t.Context(), "radiant")

	require.NoError(t, err)
	assert.Equal(t, []string{"HGNC:1"}, genes.gotHgncIDs)
	assert.Equal(t, []string{"E2"}, genes.gotEnsemblIDs)
	assert.Equal(t, []types.GenePanelHgncChange{{EnsemblID: "E2", Symbol: "B", Status: types.HgncChangeRenamed, CurrentSymbol: "NEW", PanelIDs: []int{1}}}, changes)
}
