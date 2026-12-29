package starrocks

import (
	"context"
	"errors"
	"fmt"
	"regexp"
	"slices"
	"strings"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"gorm.io/gorm"
)

type Gene = types.Gene
type GeneResult = types.GeneResult
type AutoCompleteGene = types.AutoCompleteGene

type GenesRepository struct {
	db *gorm.DB
}

func NewGenesRepository(db database.StarrocksDB) *GenesRepository {
	return &GenesRepository{db: db.DB}
}

func mapToAutoCompleteGene(gene *Gene, input string) AutoCompleteGene {
	regex := regexp.MustCompile("^(?i)" + input)
	geneId := ""
	name := ""
	if len(input) > 0 {
		geneId = regex.ReplaceAllString(gene.GeneID, "<strong>"+strings.ToUpper(input)+"</strong>")
		name = regex.ReplaceAllString(gene.Name, "<strong>"+strings.ToUpper(input)+"</strong>")
	} else {
		geneId = gene.GeneID
		name = gene.Name
	}
	return types.AutoCompleteGene{
		HighLight: types.Term{
			ID:   geneId,
			Name: name,
		},
		Source: types.Term{
			ID:   gene.GeneID,
			Name: gene.Name,
		},
	}
}

func (r *GenesRepository) GetGeneAutoComplete(ctx context.Context, prefix string, limit int) (*[]AutoCompleteGene, error) {

	// Alias match collapses the array to a string rather than array_filter(alias, x -> ...):
	// a derived ARRAY crossing the ORDER BY exchange crashes the StarRocks 3.5.18 CN.
	//SELECT gene_id, name, (case WHEN name LIKE 'F%' THEN 1 ELSE (CASE WHEN gene_id LIKE 'F%' THEN 2 ELSE (CASE WHEN UPPER(CONCAT('||', array_join(alias, '||'))) LIKE '%||F%' THEN 3 ELSE 4 END) END) END) weight
	//FROM ensembl_gene
	//WHERE UPPER(name) like 'F%' or UPPER(gene_id) like 'F%' or UPPER(CONCAT('||', array_join(alias, '||'))) LIKE '%||F%'
	//ORDER BY weight ASC, name ASC
	//LIMIT 10;

	like := fmt.Sprintf("%s%%", strings.ToUpper(prefix))
	aliasLike := fmt.Sprintf("%%||%s%%", strings.ToUpper(prefix))
	tx := r.db.WithContext(ctx).Table(types.EnsemblGeneTable.TenantQualifiedName(ctx))
	tx = tx.Select("gene_id, name, (case WHEN name LIKE ? THEN 1 ELSE (CASE WHEN gene_id LIKE ? THEN 2 ELSE (CASE WHEN UPPER(CONCAT('||', array_join(alias, '||'))) LIKE ? THEN 3 ELSE 4 END) END) END) weight", like, like, aliasLike)
	tx = tx.Where("UPPER(name) like ? or UPPER(gene_id) like ? or UPPER(CONCAT('||', array_join(alias, '||'))) LIKE ?", like, like, aliasLike)
	tx = tx.Order("weight ASC, name ASC")
	tx = tx.Limit(limit)

	var genes []Gene
	if err := tx.Find(&genes).Error; err != nil {
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, fmt.Errorf("error while fetching genes: %w", err)
		} else {
			return nil, nil
		}
	}

	output := make([]AutoCompleteGene, len(genes))
	for i, gene := range genes {
		output[i] = mapToAutoCompleteGene(&gene, prefix)
	}

	return &output, nil
}

func (r *GenesRepository) SearchGenes(ctx context.Context, inputs []string) (*[]GeneResult, error) {
	upperInputs := make([]string, 0)

	for _, input := range inputs {
		upperInputs = append(upperInputs, strings.ToUpper(input))
	}

	tx := r.db.WithContext(ctx).Table(types.EnsemblGeneTable.TenantQualifiedName(ctx))
	tx = tx.Select("gene_id, name, hgnc_id")
	tx = tx.Where("UPPER(name) IN ? OR UPPER(gene_id) IN ?", upperInputs, upperInputs)
	tx = tx.Order("name ASC")

	var genes []GeneResult

	if err := tx.Find(&genes).Error; err != nil {
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, fmt.Errorf("error while fetching genes: %w", err)
		} else {
			return nil, nil
		}
	}

	return &genes, nil
}

const resolveGenesChunkSize = 1000

// ResolveGenes finds the genes named by the inputs: by Ensembl name or id, else by a symbol that HGNC gives
// to a single gene, current or previous. It runs in chunks on the root pool: the tables are public reference
// data, so this reads no tenant data, and the caller (the ETL account) needs no StarRocks access.
func (r *GenesRepository) ResolveGenes(ctx context.Context, inputs []string) ([]GeneResult, error) {
	ctx = database.ContextWithRootPool(ctx)
	var genes []GeneResult
	for start := 0; start < len(inputs); start += resolveGenesChunkSize {
		chunk := inputs[start:min(start+resolveGenesChunkSize, len(inputs))]
		var found []GeneResult
		result, err := r.SearchGenes(ctx, chunk)
		if err != nil {
			return nil, err
		}
		if result != nil {
			found = *result
		}
		renamed, err := r.genesByHgncSymbol(ctx, unmatchedInputs(chunk, found))
		if err != nil {
			return nil, err
		}
		genes = append(append(genes, found...), renamed...)
	}
	return genes, nil
}

// unmatchedInputs returns, in upper case, the inputs that are neither the name nor the id of a gene.
func unmatchedInputs(inputs []string, genes []GeneResult) []string {
	matched := map[string]bool{}
	for _, g := range genes {
		matched[strings.ToUpper(g.Name)] = true
		matched[strings.ToUpper(g.GeneID)] = true
	}
	var unmatched []string
	for _, input := range inputs {
		if upper := strings.ToUpper(input); !matched[upper] {
			unmatched = append(unmatched, upper)
		}
	}
	return unmatched
}

// genesByHgncSymbol finds the genes that Ensembl names otherwise. The lookup has no row for a symbol shared by
// several genes. Its aliases are left out: they are not official names.
func (r *GenesRepository) genesByHgncSymbol(ctx context.Context, upperSymbols []string) ([]GeneResult, error) {
	if len(upperSymbols) == 0 {
		return nil, nil
	}
	lookup := types.HgncGeneLookupTable
	var genes []GeneResult
	err := r.db.WithContext(ctx).
		Table(fmt.Sprintf("%s %s", lookup.TenantQualifiedName(ctx), lookup.Alias)).
		Joins(fmt.Sprintf("JOIN %s g ON g.hgnc_id = %s.hgnc_id", types.EnsemblGeneTable.TenantQualifiedName(ctx), lookup.Alias)).
		Where(fmt.Sprintf("%[1]s.id_type = 'symbol' AND %[1]s.matched_by IN ('current', 'previous') AND UPPER(%[1]s.id) IN ?", lookup.Alias), upperSymbols).
		Select(fmt.Sprintf("g.gene_id, g.name, g.hgnc_id, %s.id AS hgnc_symbol", lookup.Alias)).
		Order("g.name ASC, g.gene_id ASC").
		Find(&genes).Error
	if err != nil {
		return nil, fmt.Errorf("error resolving genes by hgnc symbol: %w", err)
	}
	return genes, nil
}

// LookupHgncSymbols finds the current HGNC symbol of genes known by their HGNC or Ensembl id. It returns nil
// when the lookup holds no HGNC id at all: every gene would look withdrawn. An id that HGNC merged into another
// gene is not found: the lookup gives it the symbol of that other gene. Like ResolveGenes, it reads public
// reference data on the root pool.
func (r *GenesRepository) LookupHgncSymbols(ctx context.Context, hgncIDs, ensemblIDs []string) (*types.HgncLookup, error) {
	ctx = database.ContextWithRootPool(ctx)
	table := types.HgncGeneLookupTable.TenantQualifiedName(ctx)
	var loaded []int
	if err := r.db.WithContext(ctx).Raw(fmt.Sprintf("SELECT 1 FROM %s WHERE id_type = 'hgnc' LIMIT 1", table)).Scan(&loaded).Error; err != nil {
		return nil, fmt.Errorf("check the hgnc gene lookup: %w", err)
	}
	if len(loaded) == 0 {
		return nil, nil
	}
	byHgncID, err := r.hgncSymbolsByID(ctx, "hgnc", hgncIDs)
	if err != nil {
		return nil, err
	}
	byEnsemblID, err := r.hgncSymbolsByID(ctx, "ensembl", ensemblIDs)
	if err != nil {
		return nil, err
	}
	return &types.HgncLookup{ByHgncID: byHgncID, ByEnsemblID: byEnsemblID}, nil
}

func (r *GenesRepository) hgncSymbolsByID(ctx context.Context, idType string, ids []string) (map[string]string, error) {
	symbols := map[string]string{}
	for chunk := range slices.Chunk(ids, resolveGenesChunkSize) {
		var rows []struct {
			ID     string
			Symbol string
		}
		if err := r.db.WithContext(ctx).Table(types.HgncGeneLookupTable.TenantQualifiedName(ctx)).
			Select("id, COALESCE(symbol, '') AS symbol").
			Where("id_type = ? AND matched_by = 'current' AND id IN ?", idType, chunk).
			Find(&rows).Error; err != nil {
			return nil, fmt.Errorf("look up the hgnc symbols of %s ids: %w", idType, err)
		}
		for _, row := range rows {
			symbols[row.ID] = row.Symbol
		}
	}
	return symbols, nil
}

// GetGeneTrack lists the genes of every biotype overlapping a region, each with the exons of its
// reference transcript.
func (r *GenesRepository) GetGeneTrack(ctx context.Context, chromosome string, start int, end int) ([]types.GeneTrackGene, error) {
	if chromosome == types.MitochondrialChromosome {
		chromosome = types.EnsemblMitochondrialChromosome
	}
	return r.geneTrack(ctx, "chromosome = ? AND end >= ? AND start <= ?", chromosome, start, end)
}

// GetGeneTrackBySymbol finds a gene of the gene track by its symbol, ignoring case.
func (r *GenesRepository) GetGeneTrackBySymbol(ctx context.Context, symbol string) ([]types.GeneTrackGene, error) {
	return r.geneTrack(ctx, "UPPER(name) = ?", strings.ToUpper(symbol))
}

func (r *GenesRepository) geneTrack(ctx context.Context, where string, args ...any) ([]types.GeneTrackGene, error) {
	tx := r.db.WithContext(ctx).Table(fmt.Sprintf("%s g", types.EnsemblGeneTable.TenantQualifiedName(ctx)))
	tx = tx.Select(geneKey("g", "name") + " AS gene_key, gene_id, name AS symbol, chromosome, start, end, strand, biotype, description")
	tx = tx.Where(where, args...)
	tx = tx.Order("start, gene_id")

	var genes []types.GeneTrackGene
	if err := tx.Find(&genes).Error; err != nil {
		return nil, fmt.Errorf("error fetching gene track genes: %w", err)
	}
	if len(genes) == 0 {
		return []types.GeneTrackGene{}, nil
	}

	geneIDs := make([]string, len(genes))
	for i, g := range genes {
		geneIDs[i] = g.GeneID
		if g.Chromosome == types.EnsemblMitochondrialChromosome {
			genes[i].Chromosome = types.MitochondrialChromosome
		}
	}
	exonsByGene, err := geneExons(ctx, r.db, geneIDs)
	if err != nil {
		return nil, fmt.Errorf("error fetching gene track exons: %w", err)
	}
	geneKeys := make([]string, len(genes))
	for i, g := range genes {
		geneKeys[i] = g.GeneKey
	}
	omim, err := omimGenes(ctx, r.db, geneKeys)
	if err != nil {
		return nil, fmt.Errorf("error fetching gene track omim phenotypes: %w", err)
	}
	constraints, err := geneConstraints(ctx, r.db, geneIDs)
	if err != nil {
		return nil, fmt.Errorf("error fetching gene track constraint: %w", err)
	}
	for i := range genes {
		genes[i].Exons = exonsByGene[genes[i].GeneID]
		if genes[i].Exons == nil {
			genes[i].Exons = []types.GeneTrackExon{}
		}
		genes[i].OmimInheritanceCode = omim[genes[i].GeneKey].InheritanceCodes
		genes[i].OmimConditions = omim[genes[i].GeneKey].Conditions
		genes[i].GnomadPli, genes[i].GnomadLoeuf = constraints[genes[i].GeneID].Pli, constraints[genes[i].GeneID].Loeuf
	}
	return genes, nil
}

// geneExons gives the exons of the reference transcript of each gene, the transcript the CNV
// genes_overlap counts its exons on, so that the drawn and the counted exons are the same. A gene
// with no reference transcript has none.
func geneExons(ctx context.Context, db *gorm.DB, geneIDs []string) (map[string][]types.GeneTrackExon, error) {
	exonsByGene := map[string][]types.GeneTrackExon{}
	if len(geneIDs) == 0 {
		return exonsByGene, nil
	}
	e, rt := types.EnsemblExonByGeneTable, types.GeneReferenceTranscriptTable
	var exons []struct {
		GeneID string
		Start  int
		End    int
	}
	err := db.WithContext(ctx).
		Table(fmt.Sprintf("%s %s", e.TenantQualifiedName(ctx), e.Alias)).
		Joins(fmt.Sprintf("INNER JOIN %s %s ON %s.ensembl_gene_id = %s.gene_id AND array_contains(%s.transcript_ids, %s.ensembl_transcript_id)",
			rt.TenantQualifiedName(ctx), rt.Alias, rt.Alias, e.Alias, e.Alias, rt.Alias)).
		Where(fmt.Sprintf("%s.gene_id IN ?", e.Alias), geneIDs).
		Distinct(fmt.Sprintf("%[1]s.gene_id, %[1]s.start, %[1]s.end", e.Alias)).
		Order(fmt.Sprintf("%[1]s.gene_id, %[1]s.start, %[1]s.end", e.Alias)).
		Find(&exons).Error
	if err != nil {
		return nil, fmt.Errorf("error fetching exons: %w", err)
	}
	for _, x := range exons {
		exonsByGene[x.GeneID] = append(exonsByGene[x.GeneID], types.GeneTrackExon{Start: x.Start, End: x.End})
	}
	return exonsByGene, nil
}
