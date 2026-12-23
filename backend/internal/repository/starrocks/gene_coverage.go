package starrocks

import (
	"context"
	"fmt"
	"strings"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/internal/utils"
	"github.com/radiant-network/radiant-api/internal/utils/joins"
	"gorm.io/gorm"
)

type GeneCoverageRepository struct {
	db     *gorm.DB
	joiner joins.Joiner
}

func NewGeneCoverageRepository(db database.StarrocksDB) *GeneCoverageRepository {
	return &GeneCoverageRepository{db: db.DB, joiner: joins.Starrocks()}
}

// GetGeneCoverageSample returns nil when the case has no such sequencing.
func (r *GeneCoverageRepository) GetGeneCoverageSample(ctx context.Context, caseID int, seqID int) (*types.GeneCoverageSample, error) {
	chseq := types.CaseHasSequencingExperimentTable
	tx := r.db.WithContext(ctx).Table(fmt.Sprintf("%s %s", chseq.TenantQualifiedName(ctx), chseq.Alias))
	tx = r.joiner.CaseHasSeqExpWithCase(tx)
	tx = r.joiner.CaseHasSeqExpWithSequencingExperiment(tx)
	tx = r.joiner.SeqExpWithSample(tx)
	tx = tx.Where(fmt.Sprintf("%[1]s.case_id = ? AND %[1]s.sequencing_experiment_id = ?", chseq.Alias), caseID, seqID)
	tx = tx.Select(fmt.Sprintf("%s.sequencing_experiment_id AS seq_id, %s.histology_code", chseq.Alias, types.SampleTable.Alias))

	var samples []types.GeneCoverageSample
	if err := tx.Limit(1).Find(&samples).Error; err != nil {
		return nil, fmt.Errorf("error fetching sequencing %d of case %d: %w", seqID, caseID, err)
	}
	if len(samples) == 0 {
		return nil, nil
	}
	return &samples[0], nil
}

type geneCoverageRow struct {
	Gene            string
	EnsemblGeneID   string
	Chromosome      string
	GeneStart       *int64
	GeneEnd         *int64
	Size            int
	AverageCoverage float64
	Coverage        types.JsonArray[float64]
	Status          types.CoverageStatus
	StatusByDepth   types.JsonArray[types.CoverageStatus]
}

func (r *GeneCoverageRepository) ListGeneCoverage(ctx context.Context, sample types.GeneCoverageSample, query types.GeneCoverageQuery) ([]types.GeneCoverage, int64, error) {
	var count int64
	if err := r.filteredGenes(ctx, sample, query).Count(&count).Error; err != nil {
		return nil, 0, fmt.Errorf("error counting the gene coverage of sequencing %d: %w", sample.SeqID, err)
	}

	tx := r.sortedGenes(ctx, sample, query, "gene_start", "gene_end").
		Joins("LEFT JOIN (?) pos ON pos.gene_id = cov.ensembl_gene_id AND pos.gene_chromosome = cov.chromosome", r.genePositions(ctx))
	utils.AddPagination(tx, query.Pagination)
	var rows []geneCoverageRow
	if err := tx.Find(&rows).Error; err != nil {
		return nil, 0, fmt.Errorf("error listing the gene coverage of sequencing %d: %w", sample.SeqID, err)
	}

	genes := make([]types.GeneCoverage, len(rows))
	for i, row := range rows {
		genes[i] = row.toGeneCoverage(query)
	}
	return genes, count, nil
}

// ExportGeneCoverage gives each filtered gene to each, in the order of the query, with no page limit.
func (r *GeneCoverageRepository) ExportGeneCoverage(ctx context.Context, sample types.GeneCoverageSample, query types.GeneCoverageQuery, each func(types.GeneCoverage) error) error {
	rows, err := r.sortedGenes(ctx, sample, query).Rows()
	if err != nil {
		return fmt.Errorf("error exporting the gene coverage of sequencing %d: %w", sample.SeqID, err)
	}
	defer func() { _ = rows.Close() }()
	for rows.Next() {
		var row geneCoverageRow
		if err := r.db.ScanRows(rows, &row); err != nil {
			return fmt.Errorf("error reading the gene coverage of sequencing %d: %w", sample.SeqID, err)
		}
		if err := each(row.toGeneCoverage(query)); err != nil {
			return err
		}
	}
	if err := rows.Err(); err != nil {
		return fmt.Errorf("error reading the gene coverage of sequencing %d: %w", sample.SeqID, err)
	}
	return nil
}

// FindGeneCoverageGenes returns the genes of the sample that the names give by symbol or Ensembl ID,
// case ignored, with their symbol and Ensembl ID only.
func (r *GeneCoverageRepository) FindGeneCoverageGenes(ctx context.Context, sample types.GeneCoverageSample, names []string) ([]types.GeneCoverage, error) {
	rule := sample.Rule()
	query := types.GeneCoverageQuery{Rule: rule, Criteria: rule.Default, Genes: [][]string{names}}
	var rows []geneCoverageRow
	if err := r.filteredGenes(ctx, sample, query).Select("gene, ensembl_gene_id").Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("error finding genes of sequencing %d: %w", sample.SeqID, err)
	}
	genes := make([]types.GeneCoverage, len(rows))
	for i, row := range rows {
		genes[i] = types.GeneCoverage{Symbol: row.Gene, EnsemblGeneID: row.EnsemblGeneID}
	}
	return genes, nil
}

// genePositions gives one position per Ensembl gene and chromosome: the key of ensembl_gene does not
// make its rows unique. Its chromosome is renamed to the one of gene_coverage, which writes M for MT.
func (r *GeneCoverageRepository) genePositions(ctx context.Context) *gorm.DB {
	return r.db.WithContext(ctx).Table(types.EnsemblGeneTable.TenantQualifiedName(ctx)).
		Select(fmt.Sprintf("gene_id, IF(chromosome = '%s', '%s', chromosome) AS gene_chromosome, MIN(`start`) AS gene_start, MAX(`end`) AS gene_end",
			types.EnsemblMitochondrialChromosome, types.MitochondrialChromosome)).
		Group("gene_id, chromosome")
}

func (r *GeneCoverageRepository) sortedGenes(ctx context.Context, sample types.GeneCoverageSample, query types.GeneCoverageQuery, extraColumns ...string) *gorm.DB {
	var coverages, statuses []string
	for _, depth := range query.Rule.Depths {
		coverages = append(coverages, types.GeneCoverageDepthColumn(depth))
	}
	for _, depth := range query.DepthsUpToApplied() {
		statuses = append(statuses, query.StatusSQL(depth))
	}
	columns := append([]string{"gene", "ensembl_gene_id", "chromosome"}, extraColumns...)
	tx := r.filteredGenes(ctx, sample, query).Select(fmt.Sprintf(
		"%s, size, average_coverage, status, [%s] AS coverage, [%s] AS status_by_depth",
		strings.Join(columns, ", "), strings.Join(coverages, ", "), strings.Join(statuses, ", ")))
	for _, order := range query.OrderSQL() {
		tx = tx.Order(order)
	}
	return tx
}

func (row geneCoverageRow) toGeneCoverage(query types.GeneCoverageQuery) types.GeneCoverage {
	gene := types.GeneCoverage{
		Symbol:          row.Gene,
		EnsemblGeneID:   row.EnsemblGeneID,
		Chromosome:      row.Chromosome,
		Start:           row.GeneStart,
		End:             row.GeneEnd,
		Size:            row.Size,
		AverageCoverage: row.AverageCoverage,
		Coverage:        types.ByDepth(query.Rule.Depths, row.Coverage),
		Status:          row.Status,
		StatusByDepth:   map[string]types.CoverageStatus{},
	}
	if row.Status != types.CoverageStatusUnmappable {
		gene.StatusByDepth = types.ByDepth(query.DepthsUpToApplied(), row.StatusByDepth)
	}
	return gene
}

func (r *GeneCoverageRepository) SummarizeGeneCoverage(ctx context.Context, sample types.GeneCoverageSample, query types.GeneCoverageQuery) (*types.GeneCoverageSummary, error) {
	var rows []struct {
		Status   types.CoverageStatus
		Genes    int64
		Bases    int64
		Coverage float64
	}
	tx := r.filteredGenes(ctx, sample, query).
		Select("status, COUNT(*) AS genes, SUM(size) AS bases, SUM(size * average_coverage) AS coverage").
		Group("status")
	if err := tx.Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("error summarizing the gene coverage of sequencing %d: %w", sample.SeqID, err)
	}

	summary := types.GeneCoverageSummary{CountByStatus: map[types.CoverageStatus]int64{}, Rule: query.AppliedRule()}
	for _, status := range query.Rule.StatusOrder {
		summary.CountByStatus[status] = 0
	}
	var bases int64
	var coverage float64
	for _, row := range rows {
		summary.CountByStatus[row.Status] = row.Genes
		summary.Total += row.Genes
		bases += row.Bases
		coverage += row.Coverage
	}
	if bases > 0 {
		mean := coverage / float64(bases)
		summary.WeightedAverageCoverage = &mean
	}
	return &summary, nil
}

func (r *GeneCoverageRepository) ListGeneCoveragePanels(ctx context.Context, sample types.GeneCoverageSample) ([]types.GeneCoveragePanel, error) {
	panel, genePanel := types.PanelTable, types.TenantGenePanelTable
	label := types.LocalizedName(ctx, panel.Alias)
	tx := r.db.WithContext(ctx).
		Table(fmt.Sprintf("%s %s", panel.TenantQualifiedName(ctx), panel.Alias)).
		Joins(fmt.Sprintf("LEFT JOIN %[1]s %[2]s ON %[2]s.panel = %[3]s.code", genePanel.TenantQualifiedName(ctx), genePanel.Alias, panel.Alias)).
		Joins(fmt.Sprintf("LEFT JOIN (?) cov ON cov.gene = %s.symbol", genePanel.Alias), r.sampleGenes(ctx, sample, sample.Rule().Depths)).
		Select(fmt.Sprintf("%[1]s.code, %[2]s AS label, COUNT(DISTINCT cov.gene) AS genes_in_sample, COUNT(DISTINCT %[3]s.symbol) AS genes_total", panel.Alias, label, genePanel.Alias)).
		Group(fmt.Sprintf("%s.code, %s", panel.Alias, label)).
		Order(fmt.Sprintf("%s.code asc", panel.Alias))

	var panels []types.GeneCoveragePanel
	if err := tx.Find(&panels).Error; err != nil {
		return nil, fmt.Errorf("error listing the gene panels of sequencing %d: %w", sample.SeqID, err)
	}
	return panels, nil
}

func (r *GeneCoverageRepository) filteredGenes(ctx context.Context, sample types.GeneCoverageSample, query types.GeneCoverageQuery) *gorm.DB {
	db := r.db.WithContext(ctx)
	withStatus := db.Table("(?) genes", r.sampleGenes(ctx, sample, query.Rule.Depths)).
		Select(fmt.Sprintf("*, %s AS status", query.StatusSQL(query.Criteria.Depth)))
	tx := db.Table("(?) cov", withStatus)

	for _, prefixes := range query.GenePrefixes {
		anyPrefix := db.Session(&gorm.Session{NewDB: true})
		for _, prefix := range prefixes {
			anyPrefix = anyPrefix.Or("starts_with(upper(gene), upper(?))", prefix)
		}
		tx = tx.Where(anyPrefix)
	}
	for _, genes := range query.Genes {
		upperGenes := make([]string, len(genes))
		for i, value := range genes {
			upperGenes[i] = strings.ToUpper(value)
		}
		tx = tx.Where("(upper(gene) IN ? OR upper(ensembl_gene_id) IN ?)", upperGenes, upperGenes)
	}
	for _, panels := range query.Panels {
		tx = tx.Where("gene IN (?)", db.Table(types.TenantGenePanelTable.TenantQualifiedName(ctx)).Select("symbol").Where("panel IN ?", panels))
	}
	for _, statuses := range query.Statuses {
		tx = tx.Where("status IN ?", statuses)
	}
	return tx
}

// sampleGenes gives one row per gene, its depth columns as percentages with one decimal. A gene
// without a symbol, whose symbol column holds the raw ENSG name, goes by its Ensembl ID. A gene on
// several chromosomes keeps the first one in string order: X for a pseudoautosomal gene. Two genes of
// a chromosome can share a symbol: the Ensembl ID then decides, so that every query keeps the same row.
func (r *GeneCoverageRepository) sampleGenes(ctx context.Context, sample types.GeneCoverageSample, depths []int) *gorm.DB {
	gc, task := types.GeneCoverageTable.Alias, types.TaskTable
	gene := fmt.Sprintf("IF(starts_with(%[1]s.symbol, 'ENSG'), COALESCE(%[1]s.ensembl_gene_id, split_part(%[1]s.symbol, '.', 1)), %[1]s.symbol)", gc)
	columns := []string{
		gene + " AS gene",
		fmt.Sprintf("%[1]s.ensembl_gene_id, %[1]s.chromosome, %[1]s.size, %[1]s.average_coverage", gc),
		fmt.Sprintf("ROW_NUMBER() OVER (PARTITION BY %[1]s ORDER BY %[2]s.chromosome ASC NULLS LAST, %[2]s.ensembl_gene_id ASC NULLS LAST, %[2]s.gene ASC) AS gene_row", gene, gc),
	}
	for _, depth := range depths {
		column := types.GeneCoverageDepthColumn(depth)
		columns = append(columns, fmt.Sprintf("ROUND(%s.%s * 100, 1) AS %s", gc, column, column))
	}
	db := r.db.WithContext(ctx)
	rows := db.Table(fmt.Sprintf("%s %s", types.GeneCoverageTable.TenantQualifiedName(ctx), gc)).
		Joins(fmt.Sprintf("INNER JOIN %[1]s %[2]s ON %[2]s.id = %[3]s.task_id AND %[2]s.task_type_code = ?", task.TenantQualifiedName(ctx), task.Alias, gc), sample.AlignmentTaskTypeCode()).
		Where(fmt.Sprintf("%s.seq_id = ?", gc), sample.SeqID).
		Select(strings.Join(columns, ", "))
	return db.Table("(?) ranked", rows).Where("gene_row = 1")
}
