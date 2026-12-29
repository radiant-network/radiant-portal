package service

import (
	"context"
	"fmt"
	"log/slog"
	"strings"

	"github.com/radiant-network/radiant-api/internal/types"
)

type GenePanelAdminGenes interface {
	GeneResolver
	LookupHgncSymbols(ctx context.Context, hgncIDs, ensemblIDs []string) (*types.HgncLookup, error)
}

type GenePanelAdminStore interface {
	ListCurrentGenes(ctx context.Context, tenantCode string) ([]types.GenePanelUsedGene, error)
	CurrentPanelGenes(ctx context.Context, tenantCode string, panelID int) ([]types.GenePanelGene, error)
	CreatePanel(ctx context.Context, tenantCode, userID string, req types.CreateGenePanelRequest, genes []types.GenePanelGene) (int, error)
	PublishVersion(ctx context.Context, tenantCode, userID string, panelID, baseVersion int, note string, genes []types.GenePanelGene) (int, error)
	DeletePanel(ctx context.Context, tenantCode string, panelID int) error
}

// GenePanelAdmin makes the changes to the genes of the panels: it reads the genes in StarRocks, writes the
// panels in PostgreSQL, then refreshes the tenant's gene panel MV that the variant filters read.
type GenePanelAdmin struct {
	genes  GenePanelAdminGenes
	store  GenePanelAdminStore
	mviews GenePanelMVRefresher
}

func NewGenePanelAdmin(genes GenePanelAdminGenes, store GenePanelAdminStore, mviews GenePanelMVRefresher) *GenePanelAdmin {
	return &GenePanelAdmin{genes: genes, store: store, mviews: mviews}
}

// Match splits the entries into those that name genes, by the rules of the file upload, and the others.
// Entries are trimmed and kept once, case ignored.
func (a *GenePanelAdmin) Match(ctx context.Context, inputs []string) (*types.GenePanelMatch, error) {
	match := &types.GenePanelMatch{Matched: []types.GenePanelMatchedEntry{}, Unmatched: []string{}}
	var entries, keys []string
	seen := map[string]bool{}
	for _, input := range inputs {
		entry := strings.TrimSpace(input)
		key := strings.ToUpper(entry)
		if entry == "" || seen[key] {
			continue
		}
		seen[key] = true
		entries, keys = append(entries, entry), append(keys, key)
	}
	resolved, err := a.genes.ResolveGenes(ctx, keys)
	if err != nil {
		return nil, fmt.Errorf("match gene panel entries: %w", err)
	}
	idx := indexGenes(resolved)
	for _, entry := range entries {
		found := idx.lookup(types.GenePanelRow{Symbol: entry})
		if len(found) == 0 {
			match.Unmatched = append(match.Unmatched, entry)
			continue
		}
		matched := types.GenePanelMatchedEntry{Entry: entry}
		for _, g := range found {
			matched.Genes = append(matched.Genes, savedGene(g))
		}
		match.Matched = append(match.Matched, matched)
	}
	return match, nil
}

func savedGene(g types.GeneResult) types.GenePanelGene {
	return types.GenePanelGene{EnsemblID: g.GeneID, Symbol: g.Name, HgncID: g.HgncID}
}

// Create adds a panel with its version 1.
func (a *GenePanelAdmin) Create(ctx context.Context, tenantCode, userID string, req types.CreateGenePanelRequest) (*types.GenePanelWriteResult, error) {
	var source []types.GenePanelGene
	if req.SourcePanelID != 0 {
		var err error
		if source, err = a.store.CurrentPanelGenes(ctx, tenantCode, req.SourcePanelID); err != nil {
			return nil, err
		}
	}
	genes, err := a.genesByID(ctx, req.GeneIDs, source)
	if err != nil {
		return nil, err
	}
	id, err := a.store.CreatePanel(ctx, tenantCode, userID, req, genes)
	if err != nil {
		return nil, err
	}
	return a.written(ctx, tenantCode, id, 1), nil
}

// Publish gives a panel a new version with the genes of the request.
func (a *GenePanelAdmin) Publish(ctx context.Context, tenantCode, userID string, panelID int, req types.PublishGenePanelVersionRequest) (*types.GenePanelWriteResult, error) {
	current, err := a.store.CurrentPanelGenes(ctx, tenantCode, panelID)
	if err != nil {
		return nil, err
	}
	genes, err := a.genesByID(ctx, req.GeneIDs, current)
	if err != nil {
		return nil, err
	}
	version, err := a.store.PublishVersion(ctx, tenantCode, userID, panelID, *req.BaseVersion, req.Note.String(), genes)
	if err != nil {
		return nil, err
	}
	return a.written(ctx, tenantCode, panelID, version), nil
}

// Delete removes a panel with its history. The version of its result is 0.
func (a *GenePanelAdmin) Delete(ctx context.Context, tenantCode string, panelID int) (*types.GenePanelWriteResult, error) {
	if err := a.store.DeletePanel(ctx, tenantCode, panelID); err != nil {
		return nil, err
	}
	return a.written(ctx, tenantCode, panelID, 0), nil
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

// genesByID reads the genes in Ensembl. One that Ensembl no longer has is kept as saved in known; any other
// is refused with a *types.UnknownGenesError.
func (a *GenePanelAdmin) genesByID(ctx context.Context, ids []string, known []types.GenePanelGene) ([]types.GenePanelGene, error) {
	resolved, err := a.genes.ResolveGenes(ctx, ids)
	if err != nil {
		return nil, fmt.Errorf("resolve gene panel genes: %w", err)
	}
	byID := map[string]types.GenePanelGene{}
	for _, g := range known {
		byID[g.EnsemblID] = g
	}
	for _, g := range resolved {
		byID[g.GeneID] = savedGene(g)
	}
	genes := make([]types.GenePanelGene, 0, len(ids))
	var unknown []string
	for _, id := range ids {
		if g, ok := byID[id]; ok {
			genes = append(genes, g)
		} else {
			unknown = append(unknown, id)
		}
	}
	if len(unknown) > 0 {
		return nil, &types.UnknownGenesError{IDs: unknown}
	}
	return genes, nil
}

// written refreshes the MV after a saved change. A failure is reported in the result, not as an error: the
// caller would send the change again.
func (a *GenePanelAdmin) written(ctx context.Context, tenantCode string, panelID, version int) *types.GenePanelWriteResult {
	err := a.mviews.RefreshGenePanelMV(ctx, tenantCode)
	if err != nil {
		slog.ErrorContext(ctx, "gene panel saved, but the gene panel mv refresh failed",
			slog.String("tenant", tenantCode), slog.Int("panel_id", panelID), slog.Any("error", err))
	}
	return &types.GenePanelWriteResult{ID: panelID, Version: version, FiltersRefreshed: err == nil}
}
