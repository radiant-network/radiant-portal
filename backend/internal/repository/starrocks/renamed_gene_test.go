package starrocks

import (
	"testing"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// In the renamed_gene fixture, VEP names a gene C1orf112 (locus 1000, CNV1) that Ensembl and the panels name
// FIRRM, with an alias row in OMIM and an alias as the symbol of the tenant panel. NOHGNC1 (locus 2000, CNV2) has no HGNC id anywhere.
var renamedGene = testutils.Need{Starrocks: "renamed_gene"}

var firrmOmim = types.JsonArray[types.OmimGenePanel]{{OmimPhenotypeId: "1111", Panel: "panel1", InheritanceCode: types.JsonArray[string]{"AR"}}}

func panelSqon(field, value string) *types.Sqon {
	return &types.Sqon{Op: "in", Content: types.LeafContent{Field: field, Value: []any{value}}}
}

func Test_RenamedGene_SNVPanelFilters(t *testing.T) {
	testutils.RunTest(t, renamedGene, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineSNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		for _, tc := range []struct{ field, panel string }{
			{"omim_gene_panel", "panel1"},
			{"hpo_gene_panel", "Acne(HP:0001061)"},
			{"orphanet_gene_panel", "panel1"},
			{"tenant_gene_panel", "EPILEP"},
			{"omim_gene_panel", "panel2"}, // NOHGNC1, joined on its symbol
		} {
			query, err := types.NewOccurrenceCountQueryFromSqon(panelSqon(tc.field, tc.panel), types.GermlineSNVOccurrencesFields)
			require.NoError(t, err)
			count, err := repo.CountOccurrences(t.Context(), 1, 1, 1, query)
			require.NoError(t, err)
			assert.EqualValues(t, 1, count.Count, "%s = %s", tc.field, tc.panel)
		}
	})
}

func Test_RenamedGene_SNVPanelFacet(t *testing.T) {
	testutils.RunTest(t, renamedGene, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineSNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		query, err := types.NewAggregationQueryFromSqon("omim_gene_panel", nil, types.GermlineSNVOccurrencesFields)
		require.NoError(t, err)

		buckets, err := repo.AggregateOccurrences(t.Context(), 1, 1, 1, query)

		require.NoError(t, err)
		assert.ElementsMatch(t, []Aggregation{{Bucket: "panel1", Count: 1}, {Bucket: "panel2", Count: 1}}, buckets)
	})
}

func Test_RenamedGene_CNVPanelFilter(t *testing.T) {
	testutils.RunTest(t, renamedGene, func(t *testing.T, env *testutils.Env) {
		repo := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks})
		names := func(panel string) []string {
			query, err := types.NewOccurrenceListQueryFromSqon(GermlineCnvQueryConfigForTest, nil, panelSqon("omim_gene_panel", panel), nil, nil)
			require.NoError(t, err)
			occurrences, err := repo.GetOccurrences(t.Context(), 1, 1, 1, query)
			require.NoError(t, err)
			var names []string
			for _, o := range occurrences {
				names = append(names, o.Name)
			}
			return names
		}

		assert.Equal(t, []string{"CNV1"}, names("panel1"))
		assert.Equal(t, []string{"CNV2"}, names("panel2"), "a gene without HGNC id matches on its symbol")
	})
}

func Test_CNVPanelJoinCondition_PanelGeneWithoutHgncIDDoesNotMatchAnotherOne(t *testing.T) {
	testutils.RunTest(t, renamedGene, func(t *testing.T, env *testutils.Env) {
		var matches bool
		require.NoError(t, env.Starrocks.Raw("SELECT "+cnvPanelJoinCondition("c", "p")+
			" FROM germline__cnv__occurrence c, (SELECT 'OTHER1' AS symbol, CAST(NULL AS VARCHAR) AS hgnc_id) p WHERE c.name = 'CNV2'").
			Row().Scan(&matches))
		assert.False(t, matches)
	})
}

func Test_RenamedGene_ExpandedGermlineOccurrence(t *testing.T) {
	testutils.RunTest(t, renamedGene, func(t *testing.T, env *testutils.Env) {
		occurrence, err := NewGermlineSNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks}).GetExpandedOccurrence(t.Context(), 1, 1, 1, 1000)
		require.NoError(t, err)
		assert.Equal(t, "C1orf112", occurrence.Symbol)
		assert.Equal(t, "ENSG00000000460", occurrence.EnsemblGeneId)
		assert.Equal(t, firrmOmim, occurrence.OmimConditions, "the alias row of OMIM is not repeated")
	})
}

func Test_RenamedGene_ExpandedSomaticOccurrence(t *testing.T) {
	testutils.RunTest(t, renamedGene, func(t *testing.T, env *testutils.Env) {
		occurrence, err := NewSomaticSNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks}).GetExpandedOccurrence(t.Context(), 1, 1, 1, 1000)
		require.NoError(t, err)
		assert.Equal(t, "ENSG00000000460", occurrence.EnsemblGeneId)
		assert.Equal(t, firrmOmim, occurrence.OmimConditions)
	})
}

func Test_RenamedGene_VariantOverview(t *testing.T) {
	testutils.RunTest(t, renamedGene, func(t *testing.T, env *testutils.Env) {
		overview, err := NewVariantsRepository(database.StarrocksDB{DB: env.Starrocks}).GetVariantOverview(t.Context(), 1000)
		require.NoError(t, err)
		assert.Equal(t, "C1orf112", overview.Symbol)
		assert.Equal(t, firrmOmim, overview.OmimConditions)
	})
}

func Test_RenamedGene_VariantGenePanelConditions(t *testing.T) {
	testutils.RunTest(t, renamedGene, func(t *testing.T, env *testutils.Env) {
		conditions, err := NewGenePanelsRepository(database.StarrocksDB{DB: env.Starrocks}).GetVariantGenePanelConditions(t.Context(), "omim", 1000, "")
		require.NoError(t, err)
		require.Len(t, conditions.Conditions["C1orf112"], 1, "listed once, under the symbol of the variant")
		assert.EqualValues(t, 1, conditions.CountOmim)
		assert.EqualValues(t, 1, conditions.CountHpo)
		assert.EqualValues(t, 1, conditions.CountOrphanet)
	})
}

func Test_RenamedGene_ReportOmim(t *testing.T) {
	testutils.RunTest(t, renamedGene, func(t *testing.T, env *testutils.Env) {
		rows, err := NewTranscriptReportRepository(database.StarrocksDB{DB: env.Starrocks}).ListReportOmim(t.Context(), []int{1000}, []string{"C1orf112"})
		require.NoError(t, err)
		require.Len(t, rows, 1)
		assert.Equal(t, "C1orf112", rows[0].Symbol)
		assert.Equal(t, "1111", rows[0].OmimPhenotypeID)
	})
}

func Test_ResolveGenes_PreviousSymbolGivesTheCurrentGeneAndAliasGivesNone(t *testing.T) {
	testutils.RunTest(t, renamedGene, func(t *testing.T, env *testutils.Env) {
		genes, err := NewGenesRepository(database.StarrocksDB{DB: env.Starrocks}).ResolveGenes(t.Context(), []string{"C1ORF112", "APOLO1"})
		require.NoError(t, err)
		assert.Equal(t, []GeneResult{{GeneID: "ENSG00000000460", Name: "FIRRM", HgncSymbol: "C1orf112", HgncID: "HGNC:25565"}}, genes)
	})
}

func Test_LookupHgncSymbols_FindsTheCurrentSymbolByIDButNotThatOfAMergedGene(t *testing.T) {
	testutils.RunTest(t, renamedGene, func(t *testing.T, env *testutils.Env) {
		lookup, err := NewGenesRepository(database.StarrocksDB{DB: env.Starrocks}).
			LookupHgncSymbols(t.Context(), []string{"HGNC:25565", "HGNC:1", "HGNC:999999"}, []string{"ENSG00000000460", "ENSG99"})
		require.NoError(t, err)
		assert.Equal(t, &types.HgncLookup{
			ByHgncID:    map[string]string{"HGNC:25565": "FIRRM"},
			ByEnsemblID: map[string]string{"ENSG00000000460": "FIRRM"},
		}, lookup)
	})
}

func Test_LookupHgncSymbols_WithoutHgncDataGivesNoLookup(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		lookup, err := NewGenesRepository(database.StarrocksDB{DB: env.Starrocks}).LookupHgncSymbols(t.Context(), []string{"HGNC:25565"}, nil)
		require.NoError(t, err)
		assert.Nil(t, lookup)
	})
}

func Test_RenamedGene_CNVGenesOverlap(t *testing.T) {
	testutils.RunTest(t, renamedGene, func(t *testing.T, env *testutils.Env) {
		overlaps, err := NewGermlineCNVOccurrencesRepository(database.StarrocksDB{DB: env.Starrocks}).GetGenesOverlap(t.Context(), 1, 1, 1, 1)
		require.NoError(t, err)
		require.Len(t, overlaps, 1)
		assert.Equal(t, "FIRRM", overlaps[0].Symbol)
		assert.Equal(t, types.JsonArray[string]{"Epilepsy"}, overlaps[0].TenantGenePanels, "the panel holds another symbol of the gene")
		assert.Equal(t, []string{"AR"}, overlaps[0].OmimInheritanceCode)
	})
}

func Test_RenamedGene_GeneTrackListsEachOmimPhenotypeOnce(t *testing.T) {
	testutils.RunTest(t, renamedGene, func(t *testing.T, env *testutils.Env) {
		genes, err := NewGenesRepository(database.StarrocksDB{DB: env.Starrocks}).GetGeneTrackBySymbol(t.Context(), "FIRRM")
		require.NoError(t, err)
		require.Len(t, genes, 1)
		assert.Equal(t, []types.OmimGenePanel(firrmOmim), genes[0].OmimConditions)
	})
}
