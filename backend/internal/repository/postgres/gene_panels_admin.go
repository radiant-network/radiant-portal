package postgres

import (
	"context"
	"encoding/json"
	"fmt"
	"slices"
	"time"

	"github.com/radiant-network/radiant-api/internal/types"
	"gorm.io/gorm"
)

const panelSummarySelect = `
	SELECT p.id, p.code, p.name_en, COALESCE(p.name_fr, '') AS name_fr, COALESCE(p.description, '') AS description,
	       p.created_on, COALESCE(v.version, 0) AS version, v.created_on AS version_date,
	       concat_ws(' ', NULLIF(u.first_name, ''), NULLIF(u.last_name, '')) AS version_author,
	       (SELECT count(*) FROM panel_version_gene g WHERE g.panel_version_id = v.id) AS gene_count`

const panelCurrentVersionJoin = `
	FROM panel p
	LEFT JOIN LATERAL (SELECT * FROM panel_version WHERE panel_id = p.id ORDER BY version DESC LIMIT 1) v ON true
	LEFT JOIN users u ON u.user_id = v.created_by`

// ListPanels returns the gene panels of the tenant, sorted by code. With a gene, it returns those whose
// current version has it, by symbol or Ensembl id, case ignored.
func (r *GenePanelsRepository) ListPanels(ctx context.Context, tenantCode, gene string) ([]types.GenePanelSummary, error) {
	panels := []types.GenePanelSummary{}
	db := r.db.WithContext(ctx)
	query := db.Raw(panelSummarySelect+panelCurrentVersionJoin+`
		WHERE p.tenant_code = ?
		ORDER BY p.code`, tenantCode)
	if gene != "" {
		query = db.Raw(panelSummarySelect+", m.symbol AS matched_gene"+panelCurrentVersionJoin+`
			JOIN LATERAL (
				SELECT min(g.symbol) AS symbol FROM panel_version_gene g
				WHERE g.panel_version_id = v.id AND (lower(g.symbol) = lower(?) OR lower(g.ensembl_id) = lower(?))
			) m ON m.symbol IS NOT NULL
			WHERE p.tenant_code = ?
			ORDER BY p.code`, gene, gene, tenantCode)
	}
	if err := query.Scan(&panels).Error; err != nil {
		return nil, fmt.Errorf("list the gene panels of %q: %w", tenantCode, err)
	}
	return panels, nil
}

// ListFilterPanels returns every gene panel of the tenant, sorted by code, named in the request's language.
func (r *GenePanelsRepository) ListFilterPanels(ctx context.Context, tenantCode string) ([]types.GenePanelFilterValue, error) {
	panels := []types.GenePanelFilterValue{}
	if err := r.db.WithContext(ctx).Raw(`
		SELECT p.code AS key, `+types.LocalizedName(ctx, "p")+` AS label, v.version, v.created_on AS version_date`+panelCurrentVersionJoin+`
		WHERE p.tenant_code = ?
		ORDER BY p.code`, tenantCode).Scan(&panels).Error; err != nil {
		return nil, fmt.Errorf("list the filter gene panels of %q: %w", tenantCode, err)
	}
	return panels, nil
}

// GetPanel returns a panel of the tenant with all its versions, newest first, each with its genes.
func (r *GenePanelsRepository) GetPanel(ctx context.Context, tenantCode string, panelID int) (*types.GenePanelDetail, error) {
	db := r.db.WithContext(ctx)
	panel, err := panelSummary(db, tenantCode, panelID)
	if err != nil {
		return nil, err
	}
	versions, err := panelVersions(db, panelID, "true")
	if err != nil {
		return nil, err
	}
	types.SetVersionChanges(versions)
	slices.Reverse(versions)
	return &types.GenePanelDetail{GenePanelSummary: *panel, Versions: versions}, nil
}

// GetVersionGenes lists the genes of a version of a panel of the tenant, sorted by symbol.
func (r *GenePanelsRepository) GetVersionGenes(ctx context.Context, tenantCode string, panelID, version int) ([]types.GenePanelVersionGene, error) {
	db := r.db.WithContext(ctx)
	if err := checkPanel(db, tenantCode, panelID); err != nil {
		return nil, err
	}
	versions, err := panelVersions(db, panelID, "v.version <= ?", version)
	if err != nil {
		return nil, err
	}
	if len(versions) == 0 || versions[len(versions)-1].Version != version {
		return nil, types.ErrGenePanelVersionNotFound
	}
	return types.GenesSinceVersion(versions), nil
}

// ExportPanel returns the versions asked for of a panel of the tenant, in that order, or its current one when
// none is: version 0 for a panel without genes.
func (r *GenePanelsRepository) ExportPanel(ctx context.Context, tenantCode string, panelID int, versions []int) ([]types.GenePanelExport, error) {
	db := r.db.WithContext(ctx)
	panel, err := panelSummary(db, tenantCode, panelID)
	if err != nil {
		return nil, err
	}
	if len(versions) == 0 {
		versions = []int{panel.Version}
	}
	found, err := panelVersions(db, panelID, "v.version IN ?", versions)
	if err != nil {
		return nil, err
	}
	exports := make([]types.GenePanelExport, len(versions))
	for i, version := range versions {
		exports[i].Panel = *panel
		if version == 0 && panel.Version == 0 {
			continue
		}
		at := slices.IndexFunc(found, func(v types.GenePanelVersion) bool { return v.Version == version })
		if at < 0 {
			return nil, types.ErrGenePanelVersionNotFound
		}
		exports[i].Version = found[at]
	}
	return exports, nil
}

func panelSummary(db *gorm.DB, tenantCode string, panelID int) (*types.GenePanelSummary, error) {
	var panels []types.GenePanelSummary
	if err := db.Raw(panelSummarySelect+panelCurrentVersionJoin+`
		WHERE p.tenant_code = ? AND p.id = ?`, tenantCode, panelID).Scan(&panels).Error; err != nil {
		return nil, fmt.Errorf("read gene panel %d of %q: %w", panelID, tenantCode, err)
	}
	if len(panels) == 0 {
		return nil, types.ErrGenePanelNotFound
	}
	return &panels[0], nil
}

func checkPanel(db *gorm.DB, tenantCode string, panelID int) error {
	var found bool
	if err := db.Raw("SELECT EXISTS (SELECT 1 FROM panel WHERE tenant_code = ? AND id = ?)", tenantCode, panelID).Scan(&found).Error; err != nil {
		return fmt.Errorf("find gene panel %d of %q: %w", panelID, tenantCode, err)
	}
	if !found {
		return types.ErrGenePanelNotFound
	}
	return nil
}

// panelVersions returns the versions v of a panel that meet the condition, by ascending number, each with its
// genes sorted by symbol.
func panelVersions(db *gorm.DB, panelID int, condition string, args ...any) ([]types.GenePanelVersion, error) {
	args = append([]any{panelID}, args...)
	var rows []struct {
		ID        int
		Version   int
		Note      string
		CreatedOn time.Time
		Author    string
	}
	if err := db.Raw(`
		SELECT v.id, v.version, v.note, v.created_on,
		       concat_ws(' ', NULLIF(u.first_name, ''), NULLIF(u.last_name, '')) AS author
		FROM panel_version v LEFT JOIN users u ON u.user_id = v.created_by
		WHERE v.panel_id = ? AND `+condition+`
		ORDER BY v.version`, args...).Scan(&rows).Error; err != nil {
		return nil, fmt.Errorf("read the versions of gene panel %d: %w", panelID, err)
	}
	var genes []struct {
		PanelVersionID int
		EnsemblID      string
		Symbol         string
		HgncID         string
	}
	if err := db.Raw(`
		SELECT g.panel_version_id, g.ensembl_id, g.symbol, COALESCE(g.hgnc_id, '') AS hgnc_id
		FROM panel_version_gene g JOIN panel_version v ON v.id = g.panel_version_id
		WHERE v.panel_id = ? AND `+condition+`
		ORDER BY g.symbol, g.ensembl_id`, args...).Scan(&genes).Error; err != nil {
		return nil, fmt.Errorf("read the genes of gene panel %d: %w", panelID, err)
	}
	genesByVersion := map[int][]types.GenePanelGene{}
	for _, g := range genes {
		genesByVersion[g.PanelVersionID] = append(genesByVersion[g.PanelVersionID],
			types.GenePanelGene{EnsemblID: g.EnsemblID, Symbol: g.Symbol, HgncID: g.HgncID})
	}
	versions := make([]types.GenePanelVersion, len(rows))
	for i, row := range rows {
		versions[i] = types.GenePanelVersion{Version: row.Version, Note: row.Note, CreatedOn: row.CreatedOn,
			Author: row.Author, GeneCount: len(genesByVersion[row.ID]), Genes: genesByVersion[row.ID]}
	}
	return versions, nil
}

// ListCurrentGenes returns the genes of the current versions of the tenant's panels, each once per saved
// name, with the panels that have it.
func (r *GenePanelsRepository) ListCurrentGenes(ctx context.Context, tenantCode string) ([]types.GenePanelUsedGene, error) {
	var rows []struct {
		EnsemblID string
		Symbol    string
		HgncID    string
		PanelIDs  string `gorm:"column:panel_ids"`
	}
	if err := r.db.WithContext(ctx).Raw(`
		SELECT g.ensembl_id, g.symbol, COALESCE(g.hgnc_id, '') AS hgnc_id, json_agg(p.id ORDER BY p.id)::text AS panel_ids
		`+panelCurrentVersionJoin+`
		JOIN panel_version_gene g ON g.panel_version_id = v.id
		WHERE p.tenant_code = ?
		GROUP BY g.ensembl_id, g.symbol, COALESCE(g.hgnc_id, '')
		ORDER BY g.symbol, g.ensembl_id, hgnc_id`, tenantCode).Scan(&rows).Error; err != nil {
		return nil, fmt.Errorf("list the genes of the panels of %q: %w", tenantCode, err)
	}
	genes := make([]types.GenePanelUsedGene, len(rows))
	for i, row := range rows {
		genes[i].GenePanelGene = types.GenePanelGene{EnsemblID: row.EnsemblID, Symbol: row.Symbol, HgncID: row.HgncID}
		if err := json.Unmarshal([]byte(row.PanelIDs), &genes[i].PanelIDs); err != nil {
			return nil, fmt.Errorf("read the panels of gene %q: %w", row.EnsemblID, err)
		}
	}
	return genes, nil
}

// CurrentPanelGenes returns the genes of the current version of a panel of the tenant.
func (r *GenePanelsRepository) CurrentPanelGenes(ctx context.Context, tenantCode string, panelID int) ([]types.GenePanelGene, error) {
	db := r.db.WithContext(ctx)
	if err := checkPanel(db, tenantCode, panelID); err != nil {
		return nil, err
	}
	_, genes, err := currentVersion(db, panelID)
	return genes, err
}

// CreatePanel inserts a panel with its version 1 and returns its id.
func (r *GenePanelsRepository) CreatePanel(ctx context.Context, tenantCode, userID string, req types.CreateGenePanelRequest, genes []types.GenePanelGene) (int, error) {
	var id int
	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := lockGenePanels(tx, tenantCode); err != nil {
			return err
		}
		var err error
		if id, err = insertPanel(tx, tenantCode, req.Code.String(), req.UpdateGenePanelRequest); err != nil {
			return err
		}
		return insertPanelVersion(tx, id, 1, userID, req.Note.String(), genes)
	})
	return id, err
}

// PublishVersion adds a version to a panel and returns its number. It refuses a base version that is no
// longer the current one, and a list with the genes of the current one.
func (r *GenePanelsRepository) PublishVersion(ctx context.Context, tenantCode, userID string, panelID, baseVersion int, note string, genes []types.GenePanelGene) (int, error) {
	var version int
	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := lockGenePanels(tx, tenantCode); err != nil {
			return err
		}
		if err := checkPanel(tx, tenantCode, panelID); err != nil {
			return err
		}
		current, currentGenes, err := currentVersion(tx, panelID)
		switch {
		case err != nil:
			return err
		case current != baseVersion:
			return types.ErrGenePanelVersionConflict
		case types.SameGeneIDs(currentGenes, genes):
			return types.ErrGenePanelUnchanged
		}
		version = current + 1
		return insertPanelVersion(tx, panelID, version, userID, note, genes)
	})
	return version, err
}

// UpdatePanel replaces the label and the description of a panel. Its code, type and versions stay.
func (r *GenePanelsRepository) UpdatePanel(ctx context.Context, tenantCode string, panelID int, req types.UpdateGenePanelRequest) error {
	res := r.db.WithContext(ctx).Exec(`
		UPDATE panel SET name_en = ?, name_fr = NULLIF(?, ''), description = NULLIF(?, '')
		WHERE tenant_code = ? AND id = ?`,
		req.NameEn.String(), req.NameFr.String(), req.Description.String(), tenantCode, panelID)
	if res.Error != nil {
		return fmt.Errorf("update gene panel %d of %q: %w", panelID, tenantCode, res.Error)
	}
	if res.RowsAffected == 0 {
		return types.ErrGenePanelNotFound
	}
	return nil
}

// DeletePanel removes a panel with all its versions. One that analyses use is refused, and the
// *types.GenePanelInUseError names them.
func (r *GenePanelsRepository) DeletePanel(ctx context.Context, tenantCode string, panelID int) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := lockGenePanels(tx, tenantCode); err != nil {
			return err
		}
		if err := checkPanel(tx, tenantCode, panelID); err != nil {
			return err
		}
		inUse := &types.GenePanelInUseError{}
		if err := tx.Raw("SELECT code FROM analysis_catalog WHERE panel_id = ? ORDER BY code", panelID).Scan(&inUse.Analyses).Error; err != nil {
			return fmt.Errorf("list the analyses that use gene panel %d: %w", panelID, err)
		}
		if len(inUse.Analyses) > 0 {
			return inUse
		}
		if err := tx.Exec("DELETE FROM panel WHERE id = ?", panelID).Error; err != nil {
			return fmt.Errorf("delete gene panel %d of %q: %w", panelID, tenantCode, err)
		}
		return nil
	})
}
