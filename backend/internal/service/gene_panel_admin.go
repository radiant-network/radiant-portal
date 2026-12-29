package service

import (
	"context"

	"github.com/radiant-network/radiant-api/internal/types"
)

type GenePanelAdminGenes interface {
	LookupHgncSymbols(ctx context.Context, hgncIDs, ensemblIDs []string) (*types.HgncLookup, error)
}

type GenePanelAdminStore interface {
	ListCurrentGenes(ctx context.Context, tenantCode string) ([]types.GenePanelUsedGene, error)
}

// GenePanelAdmin compares the genes of the panels, in PostgreSQL, with the gene references in StarRocks.
type GenePanelAdmin struct {
	genes GenePanelAdminGenes
	store GenePanelAdminStore
}

func NewGenePanelAdmin(genes GenePanelAdminGenes, store GenePanelAdminStore) *GenePanelAdmin {
	return &GenePanelAdmin{genes: genes, store: store}
}

// HgncChanges lists the genes of the current versions that HGNC renamed or withdrew since they were saved.
func (a *GenePanelAdmin) HgncChanges(ctx context.Context, tenantCode string) ([]types.GenePanelHgncChange, error) {
	genes, err := a.store.ListCurrentGenes(ctx, tenantCode)
	if err != nil {
		return nil, err
	}
	var hgncIDs, ensemblIDs []string
	for _, g := range genes {
		if g.HgncID != "" {
			hgncIDs = append(hgncIDs, g.HgncID)
		} else {
			ensemblIDs = append(ensemblIDs, g.EnsemblID)
		}
	}
	lookup, err := a.genes.LookupHgncSymbols(ctx, hgncIDs, ensemblIDs)
	if err != nil {
		return nil, err
	}
	return types.HgncChanges(genes, lookup), nil
}
