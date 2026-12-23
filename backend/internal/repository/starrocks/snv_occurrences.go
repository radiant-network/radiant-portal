package starrocks

import (
	"fmt"
	"strings"

	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/internal/utils"
	"gorm.io/gorm"
)

func snvSeqIdColumn(snvTable types.Table) (string, error) {
	switch snvTable {
	case types.GermlineSNVOccurrenceTable:
		return "seq_id", nil
	case types.SomaticSNVOccurrenceTable:
		return "tumor_seq_id", nil
	default:
		return "", fmt.Errorf("no sequencing column for table %q", snvTable.Name)
	}
}

func AddImplicitSNVOccurrencesFilters(snvTable types.Table, seqId int, taskId int, db *gorm.DB, part int) *gorm.DB {
	alias := snvTable.Alias
	tx := db.Table(fmt.Sprintf("%s %s", snvTable.TenantQualifiedName(utils.CtxOf(db)), alias))
	seqIdColumn, err := snvSeqIdColumn(snvTable)
	if err != nil {
		// Fails the query: without the run filter it would read every occurrence of the tenant.
		_ = tx.AddError(err)
		return tx
	}
	return tx.Where(fmt.Sprintf("%s.%s = ? AND %s.task_id = ? AND %s.part=?", alias, seqIdColumn, alias, alias), seqId, taskId, part)
}

// pageLocusIds runs the list's page query (filters, sort, limit) and returns the loci it keeps.
func pageLocusIds(snvTable types.Table, pageQuery *gorm.DB) ([]string, error) {
	var locusIds []string
	if err := pageQuery.Select(fmt.Sprintf("%s.locus_id", snvTable.Alias)).Scan(&locusIds).Error; err != nil {
		return nil, fmt.Errorf("error fetching the page's loci: %w", err)
	}
	return locusIds, nil
}

// joinSNVInterpretations joins the interpretation counts and the "own interpretation" flag of the page's
// loci. They are passed as literals: StarRocks pushes only literal predicates down to a JDBC scan, so an
// IN (subquery) would read every interpretation of the tenant from Postgres.
func joinSNVInterpretations(snvTable types.Table, interpretationTable types.Table, classificationColumn string, caseId int, seqId int, locusIds []string, tx *gorm.DB) *gorm.DB {
	return tx.Joins(fmt.Sprintf("LEFT JOIN (SELECT locus_id, MAX(own) AS own, to_json(map_agg(NULLIF(%[1]s, ''), classification_count)) AS classification_counts FROM (SELECT locus_id, %[1]s, COUNT(1) AS classification_count, MAX(IF(case_id = ? AND sequencing_id = ?, 1, 0)) AS own FROM %[2]s WHERE locus_id IN (?) GROUP BY locus_id, %[1]s) i_rows GROUP BY locus_id) i ON i.locus_id = %[3]s.locus_id",
		classificationColumn, interpretationTable.TenantQualifiedName(utils.CtxOf(tx)), snvTable.Alias),
		fmt.Sprintf("%d", caseId), fmt.Sprintf("%d", seqId), locusIds)
}

func JoinSNVOccurrencesWithVariants(snvTable types.Table, tx *gorm.DB) *gorm.DB {
	return tx.Joins(fmt.Sprintf("JOIN %s %s ON %s.locus_id=%s.locus_id", types.VariantTable.TenantQualifiedName(utils.CtxOf(tx)), types.VariantTable.Alias, types.VariantTable.Alias, snvTable.Alias))
}

// SNVVariantFrequencyColumns returns the select list of the internal frequency columns of the variant table
func SNVVariantFrequencyColumns() string {
	columns := make([]string, len(types.SNVVariantFrequencyFields))
	for i, field := range types.SNVVariantFrequencyFields {
		columns[i] = fmt.Sprintf("%s.%s", field.Table.Alias, field.Name)
	}
	return strings.Join(columns, ", ")
}

func JoinSNVOccurrencesWithTopMedBravo(snvTable types.Table, tx *gorm.DB) *gorm.DB {
	return tx.Joins(fmt.Sprintf("LEFT JOIN %s topmed ON topmed.locus_id=%s.locus_id", types.TopmedTable.TenantQualifiedName(utils.CtxOf(tx)), snvTable.Alias))
}

// JoinSNVOccurrencesWithComphet adds `ch.comphet_of`, the loci each occurrence is a compound heterozygous partner
// of in the same sample. One row per occurrence (aggregated), so the join never duplicates an occurrence.
func JoinSNVOccurrencesWithComphet(snvTable types.Table, seqId int, taskId int, part int, tx *gorm.DB) *gorm.DB {
	comphetTable := types.GermlineSNVComphetTable
	pairs := fmt.Sprintf("SELECT DISTINCT partner_locus_id, locus_id FROM %s WHERE part = ? AND seq_id = ? AND task_id = ?", comphetTable.TenantQualifiedName(utils.CtxOf(tx)))
	joinClause := fmt.Sprintf("LEFT JOIN (SELECT p.partner_locus_id, array_agg(p.locus_id) AS comphet_of FROM (%s) p GROUP BY p.partner_locus_id) %s ON %s.partner_locus_id=%s.locus_id", pairs, comphetTable.Alias, comphetTable.Alias, snvTable.Alias)
	return tx.Joins(joinClause, part, seqId, taskId)
}

func JoinSNVOccurrencesWithThousandGenomes(snvTable types.Table, tx *gorm.DB) *gorm.DB {
	return tx.Joins(fmt.Sprintf("LEFT JOIN %s 1000_genomes ON 1000_genomes.locus_id=%s.locus_id", types.ThousandGenomesTable.TenantQualifiedName(utils.CtxOf(tx)), snvTable.Alias))
}

// JoinSNVOccurrencesWithSortedFrequencyTables joins, on the outer query of a TOP-N list, the frequency tables
// that the inner query joined on demand: the outer query re-applies the sort, which may be on one of them.
func JoinSNVOccurrencesWithSortedFrequencyTables(snvTable types.Table, userQuery types.ListQuery, tx *gorm.DB) *gorm.DB {
	if userQuery.HasFieldFromTables(types.TopmedTable) {
		tx = JoinSNVOccurrencesWithTopMedBravo(snvTable, tx)
	}
	if userQuery.HasFieldFromTables(types.ThousandGenomesTable) {
		tx = JoinSNVOccurrencesWithThousandGenomes(snvTable, tx)
	}
	return tx
}

// occurrenceQuery is what the list and count builders need from a query: the filter tree, plus the
// annotation filters. Satisfied by types.OccurrenceListQuery and types.OccurrenceCountQuery; a plain
// types.ListQuery or types.CountQuery does not qualify.
type occurrenceQuery interface {
	types.Query
	annotationQuery
}

func PrepareSNVListOrCountQuery(snvTable types.Table, caseId int, seqId int, taskId int, userQuery occurrenceQuery, db *gorm.DB) (*gorm.DB, int, error) {
	part, err := utils.GetSequencingPart(seqId, db)
	if err != nil {
		return nil, 0, fmt.Errorf("error during partition fetch %w", err)
	}
	tx := AddImplicitSNVOccurrencesFilters(snvTable, seqId, taskId, db, part)
	if userQuery != nil {
		tx = JoinSNVOccurrencesWithVariants(snvTable, tx)

		tx = keepOccurrencesWithAnyAnnotation(snvTable, "locus_id", caseId, seqId, userQuery, tx)

		if userQuery.HasFieldFromTables(types.TopmedTable) {
			tx = JoinSNVOccurrencesWithTopMedBravo(snvTable, tx)
		}

		if userQuery.HasFieldFromTables(types.ThousandGenomesTable) {
			tx = JoinSNVOccurrencesWithThousandGenomes(snvTable, tx)
		}
		if userQuery.HasFieldFromTables(types.GermlineSNVComphetTable) {
			tx = JoinSNVOccurrencesWithComphet(snvTable, seqId, taskId, part, tx)
		}

		if userQuery.Filters() != nil && (userQuery.HasFieldFromTables(types.ConsequenceFilterTable) || userQuery.HasFieldFromTables(types.GenePanelsTables...)) {
			if userQuery.HasFieldFromTables(types.GenePanelsTables...) {
				// In this case we need to build a subquery that join the consequences_filter_partitioned table with the gene panels tables
				// This subquery will join the consequences_filter_partitioned table with the gene panels tables on the gene key and will be used to filter the occurrences

				// Example of the generated query:
				// SELECT o.locus_id as locus_id, ... FROM occurrences o
				// LEFT SEMI JOIN (
				//		SELECT cf.locus_id,cf.part,om.panel as omim_gene_panel,hpo.panel as hpo_gene_panel,cf.impact_score as impact_score
				//		FROM consequences_filter_partitioned cf
				//		LEFT JOIN omim_gene_panel om ON COALESCE(om.hgnc_id, om.symbol) = COALESCE(cf.hgnc_id, cf.symbol)
				//		LEFT JOIN hpo_gene_panel hpo ON COALESCE(hpo.hgnc_id, hpo.symbol) = COALESCE(cf.hgnc_id, cf.symbol)
				//		WHERE part = 1
				//	) cf ON cf.locus_id=o.locus_id
				//		AND cf.part = o.part
				//		AND ((cf.impact_score > 2 AND cf.omim_gene_panel IN ('panel1', 'panel2') AND cf.hpo_gene_panel = 'hpo_panel1'))
				//	WHERE o.seq_id = 1 and o.part=1 and has_alt
				//	ORDER BY o.locus_id asc LIMIT 10

				selectedPanelsField := userQuery.GetFieldsFromTables(types.GenePanelsTables...)
				selectedPanelsTables := utils.GetDistinctTablesFromFields(selectedPanelsField)

				consequenceFilterTable := db.Table(fmt.Sprintf("%s cf", types.ConsequenceFilterTable.TenantQualifiedName(utils.CtxOf(db)))).Where("part = ?", part)

				// overrideTableAliases will be used to override the table aliases when generating the filter. The sub-query will contain the columns with their aliases.
				// For instance panel column from omim_gene_panel will be aliased as omim_gene_panel in the subquery.
				// And in order to filter the occurrences we need to use the same alias.
				// We also need to use the table alias that corresponds to the table in the subquery.
				overrideTableAliases := map[string]string{"cf": "cf"}
				for _, panelsTable := range selectedPanelsTables {
					consequenceFilterTable = consequenceFilterTable.
						Joins(fmt.Sprintf("LEFT JOIN %s %s ON %s = %s", panelsTable.TenantQualifiedName(utils.CtxOf(db)), panelsTable.Alias, geneKey(panelsTable.Alias, "symbol"), geneKey("cf", "symbol")))
					overrideTableAliases[panelsTable.Alias] = "cf"
				}

				selectedConsequencesFields := userQuery.GetFieldsFromTables(types.ConsequenceFilterTable)
				allSelectedFields := append(selectedPanelsField, selectedConsequencesFields...)
				selectedCols := []string{"cf.locus_id", "cf.part"}
				for _, field := range allSelectedFields {
					selectedCols = append(selectedCols, fmt.Sprintf("%s.%s as %s", field.Table.Alias, field.Name, field.GetAlias()))
				}
				consequenceFilterTable = consequenceFilterTable.Select(selectedCols)

				sqlFilters, params := userQuery.Filters().ToSQL(overrideTableAliases, nil, nil)
				joinClause := fmt.Sprintf("LEFT SEMI JOIN (?) cf ON cf.locus_id=%s.locus_id AND cf.part = %s.part AND (?)", snvTable.Alias, snvTable.Alias)
				tx = tx.Joins(joinClause, consequenceFilterTable, gorm.Expr(sqlFilters, params...))

			} else {
				filters, params := userQuery.Filters().ToSQL(nil, nil, nil)
				joinClause := fmt.Sprintf("LEFT SEMI JOIN %s cf ON cf.locus_id=%s.locus_id AND cf.part = %s.part and (?)", types.ConsequenceFilterTable.TenantQualifiedName(utils.CtxOf(db)), snvTable.Alias, snvTable.Alias)
				tx = tx.Joins(joinClause, gorm.Expr(filters, params...))
			}

		} else {
			utils.AddWhere(userQuery, tx)
		}

	}
	return tx, part, nil
}

func PrepareSNVAggOrStatisticsQuery(snvTable types.Table, seqId int, taskId int, userQuery types.Query, db *gorm.DB) (*gorm.DB, int, error) {
	part, err := utils.GetSequencingPart(seqId, db)
	if err != nil {
		return nil, 0, fmt.Errorf("error during partition fetch %w", err)
	}
	tx := AddImplicitSNVOccurrencesFilters(snvTable, seqId, taskId, db, part)
	if userQuery != nil {
		tx = JoinSNVOccurrencesWithVariants(snvTable, tx)
		if userQuery.HasFieldFromTables(types.ConsequenceFilterTable) || userQuery.HasFieldFromTables(types.GenePanelsTables...) {
			joinClause := fmt.Sprintf("LEFT JOIN %s cf ON cf.locus_id=%s.locus_id AND cf.part = %s.part", types.ConsequenceFilterTable.TenantQualifiedName(utils.CtxOf(db)), snvTable.Alias, snvTable.Alias)
			tx = tx.Joins(joinClause)
			selectedPanelsTables := utils.GetDistinctTablesFromFields(userQuery.GetFieldsFromTables(types.GenePanelsTables...))
			for _, panelsTable := range selectedPanelsTables {
				tx = tx.
					Joins(fmt.Sprintf("LEFT JOIN %s %s ON %s = %s", panelsTable.TenantQualifiedName(utils.CtxOf(db)), panelsTable.Alias, geneKey(panelsTable.Alias, "symbol"), geneKey("cf", "symbol")))
			}
		}
		if userQuery.HasFieldFromTables(types.TopmedTable) {
			tx = JoinSNVOccurrencesWithTopMedBravo(snvTable, tx)
		}
		if userQuery.HasFieldFromTables(types.ThousandGenomesTable) {
			tx = JoinSNVOccurrencesWithThousandGenomes(snvTable, tx)
		}
		if userQuery.HasFieldFromTables(types.GermlineSNVComphetTable) {
			tx = JoinSNVOccurrencesWithComphet(snvTable, seqId, taskId, part, tx)
		}
		utils.AddWhere(userQuery, tx)

	}
	return tx, part, nil
}

func CountSNV(snvTable types.Table, caseId int, seqId int, taskId int, userQuery types.OccurrenceCountQuery, db *gorm.DB) (types.OccurrenceCount, error) {
	return countWithAndWithoutAnnotations(userQuery, func(query types.OccurrenceCountQuery) (int64, error) {
		tx, _, err := PrepareSNVListOrCountQuery(snvTable, caseId, seqId, taskId, query, db)
		if err != nil {
			return 0, fmt.Errorf("error during query preparation %w", err)
		}
		var count int64
		if err = tx.Count(&count).Error; err != nil {
			return 0, fmt.Errorf("error counting occurrences: %w", err)
		}
		return count, nil
	})
}

func AggregateSNV(snvTable types.Table, seqId int, taskId int, userQuery types.AggQuery, db *gorm.DB) ([]Aggregation, error) {
	tx, _, err := PrepareSNVAggOrStatisticsQuery(snvTable, seqId, taskId, userQuery, db)
	var aggregation []Aggregation
	if err != nil {
		return aggregation, fmt.Errorf("error during query preparation %w", err)
	}
	aggCol := userQuery.GetAggregateField()
	var sel string
	var selArgs []interface{}
	if aggCol.IsArray {
		//Example :  select unnest  as bucket, count(distinct o.locus_id) as c from occurrences o
		//join variants v on v.locus_id=o.locus_id
		//join unnest(v.clinvar_interpretation) as unnest  on true where o.seq_id=4586 and o.part=11 and o.has_alt
		//group by bucket order by 2;
		unnestJoin := fmt.Sprintf("join unnest(%s.%s) as unnest on true", aggCol.Table.Alias, aggCol.Name)
		tx = tx.Joins(unnestJoin)
		sel = fmt.Sprintf("unnest as bucket, count(distinct %s.locus_id) as count", snvTable.Alias)
	} else {
		var bucket string
		bucket, selArgs = aggCol.BucketSQL()
		sel = fmt.Sprintf("%s as bucket, count(distinct %s.locus_id) as count", bucket, snvTable.Alias)
	}

	tx = tx.Select(sel, selArgs...).
		Where(fmt.Sprintf("%s.%s is not null", aggCol.Table.Alias, aggCol.Name)). //We don't want to count null values
		Group("bucket")
	if err = orderedAggregation(db, aggCol, tx).Find(&aggregation).Error; err != nil {
		return nil, fmt.Errorf("error query aggragation: %w", err)
	}
	return aggregation, nil
}

func StatisticsSNV(snvTable types.Table, seqId int, taskId int, userQuery types.StatisticsQuery, db *gorm.DB) (*types.Statistics, error) {
	tx, _, err := PrepareSNVAggOrStatisticsQuery(snvTable, seqId, taskId, userQuery, db)
	var statistics types.Statistics
	if err != nil {
		return &statistics, fmt.Errorf("error during query preparation %w", err)
	}
	targetCol := userQuery.GetTargetedField()
	var sel string
	if targetCol.IsArray {
		sel = fmt.Sprintf("MIN(ARRAY_MIN(%s.%s)) as min, MAX(ARRAY_MAX(%s.%s)) as max", targetCol.Table.Alias, targetCol.Name, targetCol.Table.Alias, targetCol.Name)
	} else {
		sel = fmt.Sprintf("MIN(%s.%s) as min, MAX(%s.%s) as max", targetCol.Table.Alias, targetCol.Name, targetCol.Table.Alias, targetCol.Name)
	}
	tx = tx.Select(sel)
	if err = tx.Find(&statistics).Error; err != nil {
		return nil, fmt.Errorf("error query statistics: %w", err)
	}
	statistics.Type = targetCol.Type
	return &statistics, nil
}

// searchSNVOccurrencesByVariantIdentifier returns the variants of one run whose identifier equals the searched
// value. It reads only the run's variant part of snv__variant_partitioned, semi-joined to the run's occurrences
// (colocated on locus_id).
func searchSNVOccurrencesByVariantIdentifier(snvTable types.Table, seqId int, taskId int, identifier types.VariantIdentifier, db *gorm.DB) ([]types.VariantSearchHit, error) {
	column, err := identifier.Field.Column()
	if err != nil {
		return nil, fmt.Errorf("error during query preparation %w", err)
	}
	seqIdColumn, err := snvSeqIdColumn(snvTable)
	if err != nil {
		return nil, fmt.Errorf("error during query preparation %w", err)
	}
	part, err := utils.GetSequencingPart(seqId, db)
	if err != nil {
		return nil, fmt.Errorf("error during partition fetch %w", err)
	}

	ctx := utils.CtxOf(db)
	vp := types.VariantPartitionedTable
	o := snvTable.Alias
	tx := db.Table(fmt.Sprintf("%s %s", vp.TenantQualifiedName(ctx), vp.Alias)).
		Select(fmt.Sprintf("%[1]s.locus_id, %[1]s.hgvsg, %[1]s.locus, %[1]s.rsnumber, %[1]s.clinvar_name AS clinvar_id, %[1]s.symbol, %[1]s.aa_change", vp.Alias)).
		Joins(fmt.Sprintf("LEFT SEMI JOIN %s %s ON %s.locus_id = %s.locus_id AND %s.part = ? AND %s.%s = ? AND %s.task_id = ?",
			snvTable.TenantQualifiedName(ctx), o, o, vp.Alias, o, o, seqIdColumn, o), part, seqId, taskId).
		Where(fmt.Sprintf("%s.part = ? AND %s.%s = ?", vp.Alias, vp.Alias, column), part/types.PartsPerVariantPart, identifier.Value).
		Order(fmt.Sprintf("%s.locus_id", vp.Alias)).
		Limit(types.VariantSearchMaxHits)

	var hits []types.VariantSearchHit
	if err := tx.Find(&hits).Error; err != nil {
		return nil, fmt.Errorf("error searching occurrences: %w", err)
	}
	return hits, nil
}
