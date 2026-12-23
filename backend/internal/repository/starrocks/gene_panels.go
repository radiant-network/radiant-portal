package starrocks

import (
	"context"
	"errors"
	"fmt"
	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/internal/utils"
	"gorm.io/gorm"
	"strings"
)

type GenePanelCondition = types.GenePanelCondition
type GenePanelConditions = types.GenePanelConditions

type GenePanelsRepository struct {
	db *gorm.DB
}

func NewGenePanelsRepository(db database.StarrocksDB) *GenePanelsRepository {
	return &GenePanelsRepository{db: db.DB}
}

func (r *GenePanelsRepository) GetVariantGenePanelConditions(ctx context.Context, panelType string, locusId int, conditionFilter string) (*GenePanelConditions, error) {
	db := r.db.WithContext(ctx)
	var genePanelConditions []GenePanelCondition
	var genePanelConditionsPerSymbol = make(map[string][]GenePanelCondition)
	like := fmt.Sprintf("%%%s%%", conditionFilter)
	panelColumnName := "panel"

	table, err := retrieveTableByPanelType(panelType)
	if err != nil {
		return nil, fmt.Errorf("error while fetching variant gene panel conditions: %s", err)
	}

	genes := locusGenes(ctx, db, []int{locusId})

	// The conditions are listed under the symbol of the variant: the panel can hold another name of the gene.
	tx := db.Table(fmt.Sprintf("%s gp", table.TenantQualifiedName(ctx)))
	tx = tx.Joins(fmt.Sprintf("JOIN (?) genes ON genes.gene_key = %s", geneKey("gp", "symbol")), genes)

	switch *table {
	case types.OmimGenePanelTable:
		tx = tx.Select("genes.symbol, gp.panel as panel_name, gp.inheritance_code, gp.omim_phenotype_id as panel_id")

	case types.HpoGenePanelTable:
		tx = tx.Select("genes.symbol, gp.hpo_term_name as panel_name, gp.hpo_term_id as panel_id")
		panelColumnName = "hpo_term_name"

	case types.OrphanetGenePanelTable:
		tx = tx.Select("genes.symbol, gp.panel as panel_name, gp.disorder_id as panel_id, gp.inheritance_code")

	default:
		return nil, fmt.Errorf("error while fetching variant gene panel conditions: invalid table")
	}

	if len(conditionFilter) > 0 {
		tx = tx.Where(fmt.Sprintf("LOWER(gp.%s) like ?", panelColumnName), strings.ToLower(like))
	}

	tx = tx.Order("panel_name asc")

	countOmim, err := r.CountGenePanel(ctx, types.OmimGenePanelTable, "panel", "omim_phenotype_id", conditionFilter, genes)
	if err != nil {
		return nil, fmt.Errorf("error while counting gene panel: %w", err)
	}

	countOrphanet, err := r.CountGenePanel(ctx, types.OrphanetGenePanelTable, "panel", "disorder_id", conditionFilter, genes)
	if err != nil {
		return nil, fmt.Errorf("error while counting gene panel: %w", err)
	}

	countHpo, err := r.CountGenePanel(ctx, types.HpoGenePanelTable, "hpo_term_name", "hpo_term_id", conditionFilter, genes)
	if err != nil {
		return nil, fmt.Errorf("error while counting gene panel: %w", err)
	}

	if err := tx.Find(&genePanelConditions).Error; err != nil {
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, fmt.Errorf("error while fetching variant gene panel conditions: %w", err)
		} else {
			return nil, nil
		}
	}

	type condition struct{ symbol, name, id string }
	seen := map[condition]bool{}
	for _, s := range genePanelConditions {
		// OMIM has one row per symbol of a gene, aliases included.
		key := condition{s.Symbol, s.PanelName, s.PanelID}
		if seen[key] {
			continue
		}
		seen[key] = true
		if value, ok := genePanelConditionsPerSymbol[s.Symbol]; ok {
			genePanelConditionsPerSymbol[s.Symbol] = append(value, s)
		} else {
			genePanelConditionsPerSymbol[s.Symbol] = []GenePanelCondition{s}
		}
	}
	return &GenePanelConditions{
		CountOmim:     *countOmim,
		CountOrphanet: *countOrphanet,
		CountHpo:      *countHpo,
		Conditions:    genePanelConditionsPerSymbol,
	}, nil
}

func retrieveTableByPanelType(panelType string) (*types.Table, error) {
	switch panelType {
	case "omim":
		return &types.OmimGenePanelTable, nil
	case "hpo":
		return &types.HpoGenePanelTable, nil
	case "ddd":
		return &types.DddGenePanelTable, nil
	case "cosmic":
		return &types.CosmicGenePanelTable, nil
	case "orphanet":
		return &types.OrphanetGenePanelTable, nil
	default:
		return nil, fmt.Errorf("error while retrieving gene panel table: invalid panel type")
	}
}

// CountGenePanel counts the conditions of the genes in the panel table, each once per gene.
func (r *GenePanelsRepository) CountGenePanel(ctx context.Context, table types.Table, panelColumnName string, idColumnName string, conditionFilter string, genes *gorm.DB) (*int64, error) {
	var count int64
	like := fmt.Sprintf("%%%s%%", conditionFilter)
	db := r.db.WithContext(ctx)
	key := geneKey("gp", "symbol")
	conditions := db.Table(fmt.Sprintf("%s gp", table.TenantQualifiedName(ctx))).
		Joins(fmt.Sprintf("LEFT SEMI JOIN (?) genes ON genes.gene_key = %s", key), genes).
		Distinct(fmt.Sprintf("%s AS gene_key, gp.%s, gp.%s", key, panelColumnName, idColumnName))
	if len(conditionFilter) > 0 {
		conditions = conditions.Where(fmt.Sprintf("LOWER(gp.%s) like ?", panelColumnName), strings.ToLower(like))
	}
	if err := db.Table("(?) conditions", conditions).Count(&count).Error; err != nil {
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, fmt.Errorf("error while counting %s gene panel conditions: %w", table.Name, err)
		} else {
			return nil, nil
		}
	}
	return &count, nil
}

func (r *GenePanelsRepository) ListTenantGenePanels(ctx context.Context) ([]types.FiltersValue, error) {
	return utils.GetLocalizedFilter(r.db.WithContext(ctx), types.PanelTable, nil)
}

// orderedAggregation orders the grouped buckets of an aggregation. A tenant gene panel bucket is a panel code,
// named in the request's language from the tenant's panels.
func orderedAggregation(db *gorm.DB, aggCol types.Field, grouped *gorm.DB) *gorm.DB {
	if aggCol.GetAlias() == types.TenantGenePanelField.GetAlias() {
		ctx := utils.CtxOf(db)
		alias := types.PanelTable.Alias
		grouped = db.Table("(?) agg", grouped).
			Joins(fmt.Sprintf("LEFT JOIN %s %s ON %s.code = agg.bucket", types.PanelTable.TenantQualifiedName(ctx), alias, alias)).
			Select(fmt.Sprintf("agg.bucket, agg.count, %s AS label", types.LocalizedName(ctx, alias)))
	}
	return grouped.Order("count asc, bucket asc")
}
