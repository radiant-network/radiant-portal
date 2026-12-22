package starrocks

import (
	"context"
	"fmt"
	"strings"

	"github.com/Goldziher/go-utils/sliceutils"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/internal/utils"
	"gorm.io/gorm"
)

// prepareCNVQuery scopes a query to one segment set of cnvTable. Germline and somatic CNV need no
// branching here: both key on plain seq_id, which for somatic holds the tumor sequencing id — there
// is no tumor_seq_id/normal_seq_id pair as there is for somatic SNV.
func prepareCNVQuery(ctx context.Context, db *gorm.DB, cnvTable types.Table, frequencyTable types.Table, seqId int, taskId int, userQuery types.Query) (*gorm.DB, error) {
	part, err := utils.GetSequencingPart(seqId, db)
	if err != nil {
		return nil, fmt.Errorf("error during partition fetch %w", err)
	}

	alias := cnvTable.Alias
	tx := db.Table(
		fmt.Sprintf("%s %s", cnvTable.TenantQualifiedName(ctx), alias),
	).Where(fmt.Sprintf("%s.seq_id = ? AND %s.task_id = ? AND %s.part=?", alias, alias, alias), seqId, taskId, part)

	if userQuery != nil && userQuery.HasFieldFromTables(types.GenePanelsTables...) {
		selectedPanelsField := userQuery.GetFieldsFromTables(types.GenePanelsTables...)
		selectedPanelsTables := utils.GetDistinctTablesFromFields(selectedPanelsField)
		for _, panelsTable := range selectedPanelsTables {
			tx = tx.
				Joins(fmt.Sprintf("LEFT JOIN %s %s ON %s", panelsTable.TenantQualifiedName(ctx), panelsTable.Alias, cnvPanelJoinCondition(alias, panelsTable.Alias)))
		}
	}
	if userQuery != nil && userQuery.HasFieldFromTables(frequencyTable) {
		tx = tx.Joins(fmt.Sprintf("LEFT JOIN %s %s ON %s.cnv_id = %s.cnv_id", frequencyTable.TenantQualifiedName(ctx), frequencyTable.Alias, frequencyTable.Alias, alias))
	}
	if userQuery != nil {
		utils.AddWhere(userQuery, tx)
	}
	return tx, nil
}

// cnvPanelJoinCondition matches a panel gene to the genes of a CNV on the HGNC id. A panel gene without one
// goes by its symbol, never by its NULL id: array_contains(hgnc_id, NULL) is true for a CNV that has any gene
// without HGNC id.
func cnvPanelJoinCondition(cnvAlias, panelAlias string) string {
	return fmt.Sprintf("IF(%[2]s.hgnc_id IS NULL, array_contains(%[1]s.symbol, %[2]s.symbol), array_contains(%[1]s.hgnc_id, %[2]s.hgnc_id))", cnvAlias, panelAlias)
}

// joinCNVNoteAndFlag joins, as note and flag, the notes and the flag of the CNVs of a case and
// sequencing: at most one row each per CNV.
func joinCNVNoteAndFlag(ctx context.Context, tx *gorm.DB, alias string, caseId int, seqId int) *gorm.DB {
	join, joinArgs := occurrenceNoteJoin(ctx, "note", alias, "cnv_id", caseId, seqId)
	tx = tx.Joins(join, joinArgs...)
	return tx.Joins(fmt.Sprintf("LEFT JOIN %s flag ON flag.occurrence_id = %s.cnv_id AND flag.task_id = %s.task_id AND flag.seq_id = ? AND flag.case_id = ?", types.OccurrenceFlagTable.TenantQualifiedName(ctx), alias, alias), seqId, caseId)
}

// listCNVOccurrences is generic over the row type only: germline and somatic CNV select from the
// same column-agnostic query and differ solely in which DTO the rows are scanned into.
func listCNVOccurrences[T any](ctx context.Context, db *gorm.DB, cnvTable types.Table, frequencyTable types.Table, caseId int, seqId int, taskId int, userQuery types.OccurrenceListQuery) ([]T, error) {
	var occurrences []T
	tx, err := prepareCNVQuery(ctx, db, cnvTable, frequencyTable, seqId, taskId, userQuery)
	if err != nil {
		return nil, fmt.Errorf("error during query preparation %w", err)
	}
	alias := cnvTable.Alias
	tx = joinCNVNoteAndFlag(ctx, tx, alias, caseId, seqId)
	// The note and flag joins above are already scoped to this case/sequencing and yield at most one
	// row per occurrence, so filtering on them beats a second scan of the federated tables.
	if userQuery != nil {
		var conditions []string
		var args []any
		if userQuery.WithNote() {
			conditions = append(conditions, "note.occurrence_id IS NOT NULL")
		}
		if flagTypes := userQuery.WithFlag(); len(flagTypes) > 0 {
			conditions = append(conditions, "flag.flag_type IN (?)")
			args = append(args, flagTypes)
		}
		if userQuery.WithInterpretation() {
			// A CNV occurrence cannot carry an interpretation — same false-rather-than-absent
			// reasoning as in keepOccurrencesWithAnyAnnotation.
			conditions = append(conditions, "false")
		}
		if len(conditions) > 0 {
			tx = tx.Where("("+strings.Join(conditions, " OR ")+")", args...)
		}
	}
	if userQuery != nil && userQuery.Filters() != nil && userQuery.HasFieldFromTables(types.GenePanelsTables...) {
		// We group by cnv_id to avoid duplicates when joining with gene panels tables
		// and use any_value for other fields to satisfy sql requirements
		// Example of query :
		// SELECT cnvo.cnv_id as id,any_value(cnvo.seq_id) as seq_id,any_value(cnvo.aliquot) as aliquot,any_value(cnvo.chromosome) as chromosome,...
		// LEFT JOIN omim_gene_panel om ON IF(om.hgnc_id IS NULL, array_contains(cnvo.symbol, om.symbol), array_contains(cnvo.hgnc_id, om.hgnc_id))
		// WHERE (seq_id = 1 and part=1) AND om.panel IN ('panel1', 'panel2') GROUP BY `cnv_id`
		// ORDER BY name asc LIMIT 10
		tx = tx.Group(fmt.Sprintf("%s.cnv_id", alias))
		var columns = sliceutils.Map(userQuery.SelectedFields(), func(field types.Field, index int, slice []types.Field) string {
			if field.Name == "cnv_id" {
				return fmt.Sprintf("%s.%s as %s", field.Table.Alias, field.Name, field.GetAlias())
			}

			return fmt.Sprintf("any_value(%s.%s) as %s", field.Table.Alias, field.Name, field.GetAlias())
		})
		columns = append(columns, "any_value(note.occurrence_id IS NOT NULL) AS has_note")
		columns = append(columns, "any_value(flag.flag_type) AS flag_type")

		tx = tx.Select(columns)
		// We dont use AddSort because we want to sort on aggregated fields
		for _, sort := range userQuery.SortedFields() {
			s := fmt.Sprintf("%s %s", sort.Field.GetAlias(), sort.Order)
			tx = tx.Order(s)
		}

	} else {
		var columns = sliceutils.Map(userQuery.SelectedFields(), func(field types.Field, index int, slice []types.Field) string {
			return fmt.Sprintf("%s.%s as %s", field.Table.Alias, field.Name, field.GetAlias())
		})
		columns = append(columns, "note.occurrence_id IS NOT NULL AS has_note")
		columns = append(columns, "flag.flag_type")
		tx = tx.Select(columns)
		utils.AddSort(tx, userQuery)
	}

	utils.AddPagination(tx, userQuery.Pagination())

	if err = tx.Find(&occurrences).Error; err != nil {
		return nil, fmt.Errorf("error fetching CNV occurrences: %w", err)
	}

	return occurrences, nil
}

func countCNVOccurrences(ctx context.Context, db *gorm.DB, cnvTable types.Table, frequencyTable types.Table, caseId int, seqId int, taskId int, userQuery types.OccurrenceCountQuery) (types.OccurrenceCount, error) {
	return countWithAndWithoutAnnotations(userQuery, func(query types.OccurrenceCountQuery) (int64, error) {
		tx, err := prepareCNVQuery(ctx, db, cnvTable, frequencyTable, seqId, taskId, query)
		if err != nil {
			return 0, fmt.Errorf("error during query preparation %w", err)
		}

		tx = keepOccurrencesWithAnyAnnotation(cnvTable, "cnv_id", caseId, seqId, query, tx)

		if query != nil && query.Filters() != nil && query.HasFieldFromTables(types.GenePanelsTables...) {
			tx = tx.Distinct(fmt.Sprintf("%s.cnv_id", cnvTable.Alias))
		}
		var count int64
		if err = tx.Count(&count).Error; err != nil {
			return 0, fmt.Errorf("error fetching occurrences: %w", err)
		}
		return count, nil
	})
}

func aggregateCNVOccurrences(ctx context.Context, db *gorm.DB, cnvTable types.Table, frequencyTable types.Table, seqId int, taskId int, userQuery types.AggQuery) ([]Aggregation, error) {
	tx, err := prepareCNVQuery(ctx, db, cnvTable, frequencyTable, seqId, taskId, userQuery)
	if err != nil {
		return nil, fmt.Errorf("error during query preparation %w", err)
	}
	var aggregation []Aggregation
	var aggCol = userQuery.GetAggregateField()
	var sel string
	var selArgs []interface{}
	if aggCol.IsArray {
		//Example :
		// SELECT unnest as bucket, count(distinct cnvo.name) as count
		// FROM germline__cnv__occurrence cnvo join unnest(cnvo.cytoband) as unnest on true
		// WHERE (seq_id = 2 and part=1) AND cnvo.cytoband is not null GROUP BY `bucket` ORDER BY count asc, bucket asc
		unnestJoin := fmt.Sprintf("join unnest(%s.%s) as unnest on true", aggCol.Table.Alias, aggCol.Name)
		tx = tx.Joins(unnestJoin)
		sel = fmt.Sprintf("unnest as bucket, count(distinct %s.cnv_id) as count", cnvTable.Alias)
	} else {
		var bucket string
		bucket, selArgs = aggCol.BucketSQL()
		sel = fmt.Sprintf("%s as bucket, count(distinct %s.cnv_id) as count", bucket, cnvTable.Alias)
	}

	tx = tx.Select(sel, selArgs...).
		Where(fmt.Sprintf("%s.%s is not null", aggCol.Table.Alias, aggCol.Name)). //We don't want to count null values
		Group("bucket")
	if err = orderedAggregation(db, aggCol, tx).Find(&aggregation).Error; err != nil {
		return nil, fmt.Errorf("error query aggregation: %w", err)
	}
	return aggregation, nil
}

func cnvOccurrencesStatistics(ctx context.Context, db *gorm.DB, cnvTable types.Table, frequencyTable types.Table, seqId int, taskId int, userQuery types.StatisticsQuery) (*types.Statistics, error) {
	tx, err := prepareCNVQuery(ctx, db, cnvTable, frequencyTable, seqId, taskId, userQuery)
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

// listCNVTasks returns the tasks of the case and sequencing that have rows in cnvTable for the
// sequencing, newest first. taskTypeCodes, when given, also restricts the task type.
func listCNVTasks(ctx context.Context, db *gorm.DB, cnvTable types.Table, caseId int, seqId int, taskTypeCodes ...string) ([]types.TaskOccurrenceType, error) {
	part, err := utils.GetSequencingPart(seqId, db)
	if err != nil {
		return nil, fmt.Errorf("error fetching part of seq %d: %w", seqId, err)
	}
	withRows := db.Table(cnvTable.TenantQualifiedName(ctx)).
		Select("DISTINCT task_id").
		Where("part = ? AND seq_id = ?", part, seqId)

	tx := db.Table(fmt.Sprintf("%s tctx", types.TaskContextTable.TenantQualifiedName(ctx))).
		Select("t.id, t.task_type_code, tt.name_en AS task_type_name, t.pipeline_name, t.pipeline_version, t.genome_build, t.created_on").
		Joins(fmt.Sprintf("JOIN %s t ON t.id = tctx.task_id", types.TaskTable.TenantQualifiedName(ctx))).
		Joins(fmt.Sprintf("JOIN %s tt ON tt.code = t.task_type_code", types.TaskTypeTable.TenantQualifiedName(ctx))).
		Where("tctx.sequencing_experiment_id = ? AND (tctx.case_id = ? OR tctx.case_id IS NULL)", seqId, caseId).
		Where("t.id IN (?)", withRows)
	if len(taskTypeCodes) > 0 {
		tx = tx.Where("t.task_type_code IN ?", taskTypeCodes)
	}

	var tasks []types.TaskOccurrenceType
	if err = tx.Order("t.created_on DESC, t.id DESC").Find(&tasks).Error; err != nil {
		return nil, fmt.Errorf("error listing CNV tasks of case %d / seq %d: %w", caseId, seqId, err)
	}
	return tasks, nil
}

// cnvGenesOverlap lists the genes overlapping one CNV segment of cnvTable. It reads only the
// segment's chromosome/start/end/length, so it is identical for germline and somatic CNV.
func cnvGenesOverlap(ctx context.Context, db *gorm.DB, cnvTable types.Table, seqId int, taskId int, cnvId int) ([]types.CNVGeneOverlap, error) {
	part, err := utils.GetSequencingPart(seqId, db)
	if err != nil {
		return nil, fmt.Errorf("error during partition fetch %w", err)
	}
	var chromosome string
	var start, end, length int

	err = db.Table(cnvTable.TenantQualifiedName(ctx)).
		Where("seq_id = ? AND task_id = ? AND part = ? AND cnv_id = ?", seqId, taskId, part, cnvId).
		Select("chromosome, start, end, length").
		Row().
		Scan(&chromosome, &start, &end, &length)

	if err != nil {
		return nil, fmt.Errorf("failed to fetch CNV info: %w", err)
	}

	var overlaps []types.CNVGeneOverlap
	query := db.Raw(cnvGenesOverlapSQL(ctx), map[string]interface{}{"cnv_chromosome": chromosome, "cnv_start": start, "cnv_end": end, "cnv_length": length})
	if err = query.Find(&overlaps).Error; err != nil {
		return nil, fmt.Errorf("error query gene overlap: %w", err)
	}
	geneKeys := make([]string, len(overlaps))
	geneIDs := make([]string, len(overlaps))
	for i, o := range overlaps {
		geneKeys[i], geneIDs[i] = o.GeneKey, o.GeneId
	}
	omim, err := omimGenes(ctx, db, geneKeys)
	if err != nil {
		return nil, fmt.Errorf("error fetching gene overlap omim phenotypes: %w", err)
	}
	constraints, err := geneConstraints(ctx, db, geneIDs)
	if err != nil {
		return nil, fmt.Errorf("error fetching gene overlap constraint: %w", err)
	}
	for i := range overlaps {
		if overlaps[i].TenantGenePanels == nil {
			overlaps[i].TenantGenePanels = types.JsonArray[string]{}
		}
		overlaps[i].OmimInheritanceCode = omim[overlaps[i].GeneKey].InheritanceCodes
		overlaps[i].GnomadPli, overlaps[i].GnomadLoeuf = constraints[overlaps[i].GeneId].Pli, constraints[overlaps[i].GeneId].Loeuf
	}
	return overlaps, nil
}

func cnvGenesOverlapSQL(ctx context.Context) string {
	ensemblGene := types.EnsemblGeneTable.TenantQualifiedName(ctx)
	ensemblExon := types.EnsemblExonByGeneTable.TenantQualifiedName(ctx)
	referenceTranscript := types.GeneReferenceTranscriptTable.TenantQualifiedName(ctx)
	cytoband := types.Table{Name: "cytoband"}.TenantQualifiedName(ctx)
	tenantGenePanels := types.TenantGenePanelTable.TenantQualifiedName(ctx)
	panel := types.PanelTable.TenantQualifiedName(ctx)
	panelName := types.LocalizedName(ctx, types.PanelTable.Alias)
	panelGeneKey := geneKey(types.TenantGenePanelTable.Alias, "symbol")
	return fmt.Sprintf(`WITH gene_overlap AS (
    	SELECT
    	    g.gene_id,
    	    g.name AS symbol,
    	    %s AS gene_key,
    	    g.biotype,
    	    g.strand,
    	    g.length AS gene_length,
    	    GREATEST(0, LEAST(g.end, @cnv_end) - GREATEST(g.start, @cnv_start)) AS nb_overlap_bases,
    	    g.start AS gene_start,
    	    g.end AS gene_end,
    	    rt.ensembl_transcript_id AS reference_transcript_id,
    	    rt.refseq_transcript_id
    	FROM %s g
    	LEFT JOIN %s rt ON rt.ensembl_gene_id = g.gene_id
    	WHERE g.chromosome = @cnv_chromosome
    	  AND g.end >= @cnv_start
    	  AND g.start <= @cnv_end
     ),
     exon_overlap AS (
         SELECT
             go.gene_id,
             COUNT(DISTINCT e.exon_id) AS nb_exons
         FROM gene_overlap go
                  JOIN %s e
                       ON go.gene_id = e.gene_id
                           AND array_contains(e.transcript_ids, go.reference_transcript_id)
                           AND e.end >= @cnv_start
                           AND e.start <= @cnv_end
         GROUP BY go.gene_id
     ),
     gene_overlap_cytoband AS (
         SELECT
             go.gene_id,
             array_agg(distinct cb.cytoband order by cb.cytoband asc) AS cytoband
         FROM gene_overlap go
                  JOIN %s cb
                       ON cb.chromosome = @cnv_chromosome
                           AND cb.start <= go.gene_end
                           AND cb.end >= go.gene_start
         GROUP BY go.gene_id
     ),
     gene_tenant_panels AS (
         SELECT
             %s AS gene_key,
             array_agg(distinct %s order by %s asc) AS panels
         FROM %s tgp
         JOIN %s %s ON %s.code = tgp.panel
         WHERE %s IN (SELECT gene_key FROM gene_overlap)
         GROUP BY %s
     )
	SELECT
    	gc.cytoband,
    	go.symbol,
    	go.gene_key,
    	go.gene_id,
    	go.biotype,
    	go.strand,
    	go.gene_length,
    	go.nb_overlap_bases,
    	COALESCE(eo.nb_exons, 0) AS nb_exons,
    	go.refseq_transcript_id,
    	ROUND(100.0 * go.nb_overlap_bases  / go.gene_length, 2) AS overlapping_gene_percent,
    	ROUND(100.0 * go.nb_overlap_bases  / @cnv_length, 2) AS overlapping_cnv_percent,
    	CASE
    	    WHEN @cnv_start <= go.gene_start AND @cnv_end >= go.gene_end THEN 'full_gene'
    	    WHEN @cnv_start >= go.gene_start AND @cnv_end <= go.gene_end THEN 'full_cnv'
    	    ELSE 'partial'
    	    END AS overlap_type,
    	gtp.panels AS tenant_gene_panels
		FROM gene_overlap go
    	     LEFT JOIN exon_overlap eo ON go.gene_id = eo.gene_id
    	     LEFT JOIN gene_overlap_cytoband gc ON go.gene_id=gc.gene_id
    	     LEFT JOIN gene_tenant_panels gtp ON go.gene_key = gtp.gene_key
		ORDER BY overlapping_gene_percent DESC, overlapping_cnv_percent DESC;`,
		geneKey("g", "name"), ensemblGene, referenceTranscript, ensemblExon, cytoband, panelGeneKey, panelName, panelName,
		tenantGenePanels, panel, types.PanelTable.Alias, types.PanelTable.Alias, panelGeneKey, panelGeneKey)
}
