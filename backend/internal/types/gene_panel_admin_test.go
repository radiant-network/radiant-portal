package types

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

func panelGenes(ids ...string) []GenePanelGene {
	genes := make([]GenePanelGene, len(ids))
	for i, id := range ids {
		genes[i] = GenePanelGene{EnsemblID: id, Symbol: id}
	}
	return genes
}

func Test_GenesSinceVersion_AGeneRemovedThenAddedBackCountsFromItsReturn(t *testing.T) {
	versions := []GenePanelVersion{
		{Version: 1, Genes: panelGenes("A", "B")}, {Version: 2, Genes: panelGenes("A")}, {Version: 3, Genes: panelGenes("A", "B")},
	}

	genes := GenesSinceVersion(versions)

	assert.Equal(t, []GenePanelVersionGene{
		{GenePanelGene: panelGenes("A")[0], SinceVersion: 1}, {GenePanelGene: panelGenes("B")[0], SinceVersion: 3},
	}, genes)
}

func Test_SetVersionChanges_TheFirstVersionHasNone(t *testing.T) {
	versions := []GenePanelVersion{{Version: 1, Genes: panelGenes("A")}}

	SetVersionChanges(versions)

	assert.Equal(t, []GenePanelGene{}, versions[0].Added)
	assert.Equal(t, []GenePanelGene{}, versions[0].Removed)
}

func Test_SameGeneIDs_IgnoresTheOrder(t *testing.T) {
	assert.True(t, SameGeneIDs(panelGenes("A", "B"), panelGenes("B", "A")))
	assert.False(t, SameGeneIDs(panelGenes("A", "B"), panelGenes("A", "C")))
	assert.False(t, SameGeneIDs(panelGenes("A"), panelGenes("A", "B")))
}

func usedGene(ensemblID, symbol, hgncID string) GenePanelUsedGene {
	return GenePanelUsedGene{GenePanelGene: GenePanelGene{EnsemblID: ensemblID, Symbol: symbol, HgncID: hgncID}, PanelIDs: []int{1}}
}

func Test_HgncChanges_MarksARenamedGeneWithItsCurrentSymbol(t *testing.T) {
	changes := HgncChanges([]GenePanelUsedGene{usedGene("E1", "OLD", "HGNC:1")}, &HgncLookup{ByHgncID: map[string]string{"HGNC:1": "NEW"}})

	assert.Equal(t, []GenePanelHgncChange{{EnsemblID: "E1", Symbol: "OLD", Status: HgncChangeRenamed, CurrentSymbol: "NEW", PanelIDs: []int{1}}}, changes)
}

func Test_HgncChanges_MarksAGeneThatHgncNoLongerHas(t *testing.T) {
	changes := HgncChanges([]GenePanelUsedGene{usedGene("E1", "GONE", "HGNC:1")}, &HgncLookup{})

	assert.Equal(t, []GenePanelHgncChange{{EnsemblID: "E1", Symbol: "GONE", Status: HgncChangeWithdrawn, PanelIDs: []int{1}}}, changes)
}

func Test_HgncChanges_AGeneThatHgncNeverKnewIsNotMarked(t *testing.T) {
	assert.Empty(t, HgncChanges([]GenePanelUsedGene{usedGene("E1", "LNC1", "")}, &HgncLookup{}))
}

func Test_HgncChanges_ASymbolThatDiffersByCaseIsNotMarked(t *testing.T) {
	assert.Empty(t, HgncChanges([]GenePanelUsedGene{usedGene("E1", "C1ORF1", "HGNC:1")}, &HgncLookup{ByHgncID: map[string]string{"HGNC:1": "C1orf1"}}))
}

func Test_HgncChanges_AGeneSavedWithAndWithoutItsHgncIDGivesOneChange(t *testing.T) {
	with, without := usedGene("E1", "OLD", "HGNC:1"), usedGene("E1", "OLD", "")
	with.PanelIDs, without.PanelIDs = []int{2}, []int{1, 3}
	lookup := &HgncLookup{ByHgncID: map[string]string{"HGNC:1": "NEW"}, ByEnsemblID: map[string]string{"E1": "NEW"}}

	changes := HgncChanges([]GenePanelUsedGene{without, with}, lookup)

	assert.Equal(t, []GenePanelHgncChange{{EnsemblID: "E1", Symbol: "OLD", Status: HgncChangeRenamed, CurrentSymbol: "NEW", PanelIDs: []int{1, 2, 3}}}, changes)
}

func Test_HgncChanges_WithoutHgncDataMarksNothing(t *testing.T) {
	assert.Empty(t, HgncChanges([]GenePanelUsedGene{usedGene("E1", "OLD", "HGNC:1")}, nil))
}

func createRequest(code string, geneIDs ...string) CreateGenePanelRequest {
	return CreateGenePanelRequest{Code: TrimmedString(code), GeneIDs: geneIDs, Note: "x"}
}

func Test_CreateGenePanelRequest_Validate_SavesTheCodeInUpperCase(t *testing.T) {
	req := createRequest("rgdi_2", "ENSG1")

	assert.NoError(t, req.Validate())
	assert.Equal(t, "RGDI_2", req.Code.String())
}

func Test_CreateGenePanelRequest_Validate_RefusesACodeThatStartsWithADigit(t *testing.T) {
	req := createRequest("2RGDI", "ENSG1")

	assert.ErrorContains(t, req.Validate(), `code "2RGDI" is invalid`)
}

func Test_CreateGenePanelRequest_Validate_RefusesAnEmptyGeneList(t *testing.T) {
	req := createRequest("RGDI")

	assert.EqualError(t, req.Validate(), "gene_ids must list at least one gene")
}

func Test_CreateGenePanelRequest_Validate_RefusesAGeneListedTwice(t *testing.T) {
	req := createRequest("RGDI", "ENSG1", "ENSG1")

	assert.EqualError(t, req.Validate(), `gene_ids lists "ENSG1" more than once`)
}

func Test_GenePanelExportBody_Validate_RefusesAPanelListedTwice(t *testing.T) {
	assert.Error(t, GenePanelExportBody{Panels: []GenePanelExportItem{{PanelID: 1}, {PanelID: 1}}}.Validate())
}

func Test_GenePanelExportBody_Validate_RefusesAVersionListedTwice(t *testing.T) {
	assert.Error(t, GenePanelExportBody{Panels: []GenePanelExportItem{{PanelID: 1, Versions: []int{2, 1, 2}}}}.Validate())
}

func Test_GenePanelExportBody_Validate_CountsAPanelWithoutVersionsAsOne(t *testing.T) {
	items := make([]GenePanelExportItem, GenePanelExportMaxVersions)
	for i := range items {
		items[i].PanelID = i + 1
	}

	assert.NoError(t, GenePanelExportBody{Panels: items}.Validate())
	assert.Error(t, GenePanelExportBody{Panels: append(items, GenePanelExportItem{PanelID: 9999})}.Validate())
}
