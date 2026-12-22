package starrocks

import (
	"context"
	"fmt"
	"slices"

	"github.com/radiant-network/radiant-api/internal/types"
	"gorm.io/gorm"
)

// geneKey is the SQL key that joins genes: the HGNC id, which survives a renaming, else the symbol for a gene
// without one. The ETL joins on the same key.
func geneKey(tableAlias, symbolColumn string) string {
	return fmt.Sprintf("COALESCE(%[1]s.hgnc_id, %[1]s.%[2]s)", tableAlias, symbolColumn)
}

// locusGenes selects the genes of the consequences of the loci: the symbol that VEP gives, and the gene key.
func locusGenes(ctx context.Context, db *gorm.DB, locusIds []int) *gorm.DB {
	return db.Table(fmt.Sprintf("%s c", types.ConsequenceTable.TenantQualifiedName(ctx))).
		Distinct(fmt.Sprintf("c.symbol, %s AS gene_key", geneKey("c", "symbol"))).
		Where("c.locus_id IN ?", locusIds)
}

type geneConstraint struct {
	GeneID string
	Pli    *float32
	Loeuf  *float32
}

// geneConstraints gives the gnomAD constraint of each gene id, that of its reference transcript, as
// gnomAD reports it: the values of a minor transcript rest on few expected variants. A gene with no
// reference transcript has none.
func geneConstraints(ctx context.Context, db *gorm.DB, geneIDs []string) (map[string]geneConstraint, error) {
	constraints := map[string]geneConstraint{}
	if len(geneIDs) == 0 {
		return constraints, nil
	}
	rt, gc := types.GeneReferenceTranscriptTable, types.GnomadConstraintTable
	var rows []geneConstraint
	err := db.WithContext(ctx).
		Table(fmt.Sprintf("%s %s", rt.TenantQualifiedName(ctx), rt.Alias)).
		Joins(fmt.Sprintf("INNER JOIN %s %s ON %s.transcript_id = %s.ensembl_transcript_id", gc.TenantQualifiedName(ctx), gc.Alias, gc.Alias, rt.Alias)).
		Where(fmt.Sprintf("%s.ensembl_gene_id IN ?", rt.Alias), geneIDs).
		Select(fmt.Sprintf("%s.ensembl_gene_id AS gene_id, %[2]s.pli, %[2]s.loeuf", rt.Alias, gc.Alias)).
		Find(&rows).Error
	if err != nil {
		return nil, fmt.Errorf("error fetching gene constraint: %w", err)
	}
	for _, row := range rows {
		constraints[row.GeneID] = row
	}
	return constraints, nil
}

type omimGene struct {
	// InheritanceCodes are the inheritance modes over all the phenotypes, without duplicates and in
	// the order of the phenotypes.
	InheritanceCodes []string
	Conditions       []types.OmimGenePanel
}

// omimGenes gives the OMIM phenotypes of each gene key, as conditions with their inheritance modes. OMIM has
// one row per symbol of a gene, aliases included, all with the HGNC id of the gene: each phenotype is kept once.
func omimGenes(ctx context.Context, db *gorm.DB, geneKeys []string) (map[string]omimGene, error) {
	genes := map[string]omimGene{}
	if len(geneKeys) == 0 {
		return genes, nil
	}
	var panels []struct {
		GeneKey         string
		Panel           string
		OmimPhenotypeId string
		InheritanceCode types.JsonArray[string] `gorm:"type:json"`
	}
	key := geneKey("omim", "symbol")
	tx := db.WithContext(ctx).Table(fmt.Sprintf("%s omim", types.OmimGenePanelTable.TenantQualifiedName(ctx)))
	tx = tx.Select(fmt.Sprintf("%s AS gene_key, omim.panel, omim.omim_phenotype_id, omim.inheritance_code", key))
	tx = tx.Where(fmt.Sprintf("%s IN ? AND omim.omim_phenotype_id IS NOT NULL", key), geneKeys)
	tx = tx.Order("gene_key, omim.omim_phenotype_id, omim.panel")
	if err := tx.Find(&panels).Error; err != nil {
		return nil, fmt.Errorf("error fetching omim phenotypes: %w", err)
	}
	type phenotype struct{ geneKey, id, panel string }
	seen := map[phenotype]bool{}
	for _, p := range panels {
		key := phenotype{p.GeneKey, p.OmimPhenotypeId, p.Panel}
		if seen[key] {
			continue
		}
		seen[key] = true
		gene := genes[p.GeneKey]
		gene.Conditions = append(gene.Conditions, types.OmimGenePanel{OmimPhenotypeId: p.OmimPhenotypeId, Panel: p.Panel, InheritanceCode: p.InheritanceCode})
		for _, code := range p.InheritanceCode {
			if !slices.Contains(gene.InheritanceCodes, code) {
				gene.InheritanceCodes = append(gene.InheritanceCodes, code)
			}
		}
		genes[p.GeneKey] = gene
	}
	return genes, nil
}
