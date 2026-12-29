package postgres

import (
	"context"
	"fmt"
	"log"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"gorm.io/gorm"
)

const (
	panelCodeKey   = "panel_code_key"
	panelCodeCIKey = "panel_code_ci_key"
)

type GenePanelsRepository struct {
	db *gorm.DB
}

func NewGenePanelsRepository(db database.PostgresDB) *GenePanelsRepository {
	if db.DB == nil {
		log.Print("GenePanelsRepository: db is nil")
		return nil
	}
	return &GenePanelsRepository{db: db.DB}
}

// lockGenePanels serializes the writes to the gene panels of a tenant, so that two of them can neither
// insert the same new code nor publish the same version number.
func lockGenePanels(tx *gorm.DB, tenantCode string) error {
	if err := tx.Exec("SELECT pg_advisory_xact_lock(hashtext(?))", "gene_panels:"+tenantCode).Error; err != nil {
		return fmt.Errorf("lock gene panels of %q: %w", tenantCode, err)
	}
	return nil
}

// PublishGenePanels gives each panel the listed genes, in one transaction, as a new version when they
// differ from those of its current one. A panel of the tenant with the same code (case-insensitive), of
// any type, keeps its row (name, type, analysis catalog link). A new code is created as an uploaded panel
// named by its code. A panel listed without genes, or not listed, is left as it is.
func (r *GenePanelsRepository) PublishGenePanels(ctx context.Context, tenantCode, userID, note string, panels []types.GenePanel) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := lockGenePanels(tx, tenantCode); err != nil {
			return err
		}
		for _, panel := range panels {
			if len(panel.Genes) == 0 {
				continue
			}
			id, err := ensurePanel(tx, tenantCode, panel)
			if err != nil {
				return err
			}
			current, genes, err := currentVersion(tx, id)
			if err != nil {
				return err
			}
			if sameSavedGenes(genes, panel.Genes) {
				continue
			}
			if err := insertPanelVersion(tx, id, current+1, userID, note, panel.Genes); err != nil {
				return err
			}
		}
		return nil
	})
}

// sameSavedGenes compares the symbols too: the filters match a gene without HGNC id by its symbol, so a
// renamed one needs a new version.
func sameSavedGenes(saved, genes []types.GenePanelGene) bool {
	symbols := make(map[string]string, len(saved))
	for _, g := range saved {
		symbols[g.EnsemblID] = g.Symbol
	}
	for _, g := range genes {
		if symbol, ok := symbols[g.EnsemblID]; !ok || symbol != g.Symbol {
			return false
		}
	}
	return len(saved) == len(genes)
}

// currentVersion returns the highest version of a panel with its genes, or 0 when the panel has none.
func currentVersion(tx *gorm.DB, panelID int) (int, []types.GenePanelGene, error) {
	var version int
	if err := tx.Raw("SELECT COALESCE(max(version), 0) FROM panel_version WHERE panel_id = ?", panelID).Scan(&version).Error; err != nil {
		return 0, nil, fmt.Errorf("read the current version of panel %d: %w", panelID, err)
	}
	var genes []types.GenePanelGene
	if err := tx.Raw(`
		SELECT g.ensembl_id, g.symbol, COALESCE(g.hgnc_id, '') AS hgnc_id
		FROM panel_version v JOIN panel_version_gene g ON g.panel_version_id = v.id
		WHERE v.panel_id = ? AND v.version = ?`, panelID, version).Scan(&genes).Error; err != nil {
		return 0, nil, fmt.Errorf("read the genes of panel %d version %d: %w", panelID, version, err)
	}
	return version, genes, nil
}

type panelVersionGeneRow struct {
	PanelVersionID int
	EnsemblID      string
	Symbol         string
	HgncID         *string
}

const panelGenesBatchSize = 1000

func insertPanelVersion(tx *gorm.DB, panelID, version int, userID, note string, genes []types.GenePanelGene) error {
	var id int
	if err := tx.Raw(`
		INSERT INTO panel_version (panel_id, version, note, created_by)
		VALUES (?, ?, ?, NULLIF(?, ''))
		RETURNING id`, panelID, version, note, userID).Scan(&id).Error; err != nil {
		return fmt.Errorf("insert version %d of panel %d: %w", version, panelID, err)
	}
	rows := make([]panelVersionGeneRow, len(genes))
	for i, g := range genes {
		rows[i] = panelVersionGeneRow{PanelVersionID: id, EnsemblID: g.EnsemblID, Symbol: g.Symbol}
		if g.HgncID != "" {
			rows[i].HgncID = &g.HgncID
		}
	}
	if err := tx.Table("panel_version_gene").CreateInBatches(&rows, panelGenesBatchSize).Error; err != nil {
		return fmt.Errorf("insert the genes of version %d of panel %d: %w", version, panelID, err)
	}
	return nil
}

// ensurePanel returns the id of the tenant's panel with this code, creating it as uploaded if none.
func ensurePanel(tx *gorm.DB, tenantCode string, panel types.GenePanel) (int, error) {
	var ids []int
	if err := tx.Raw("SELECT id FROM panel WHERE tenant_code = ? AND lower(code) = lower(?)",
		tenantCode, panel.Code).Scan(&ids).Error; err != nil {
		return 0, fmt.Errorf("find panel %q of %q: %w", panel.Code, tenantCode, err)
	}
	if len(ids) > 0 {
		return ids[0], nil
	}
	return insertPanel(tx, tenantCode, panel.Code, types.UpdateGenePanelRequest{NameEn: types.TrimmedString(panel.Name)})
}

func insertPanel(tx *gorm.DB, tenantCode, code string, fields types.UpdateGenePanelRequest) (int, error) {
	var id int
	if err := tx.Raw(`
		INSERT INTO panel (code, name_en, name_fr, description, type_code, tenant_code)
		VALUES (?, ?, NULLIF(?, ''), NULLIF(?, ''), ?, ?)
		RETURNING id`,
		code, fields.NameEn.String(), fields.NameFr.String(), fields.Description.String(),
		types.PanelTypeUploaded, tenantCode).Scan(&id).Error; err != nil {
		if uniqueViolationOn(err, panelCodeKey) || uniqueViolationOn(err, panelCodeCIKey) {
			return 0, types.ErrGenePanelCodeExists
		}
		return 0, fmt.Errorf("insert panel %q of %q: %w", code, tenantCode, err)
	}
	return id, nil
}

// ListUserPanels returns, for each user, the panels of every tenant the user holds a role in.
func (r *GenePanelsRepository) ListUserPanels(ctx context.Context) ([]types.UserPanel, error) {
	var panels []types.UserPanel
	if err := r.db.WithContext(ctx).Raw(`
		SELECT DISTINCT ur.user_id, p.code, p.name, p.name_en, p.name_fr
		FROM user_role ur
		JOIN panel p ON p.tenant_code = ur.tenant_code
		ORDER BY ur.user_id, p.code`).Scan(&panels).Error; err != nil {
		return nil, fmt.Errorf("list user panels: %w", err)
	}
	return panels, nil
}
