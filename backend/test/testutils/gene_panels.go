package testutils

import (
	"testing"

	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
)

// InsertPanelVersion adds a version to a panel, with the symbol of each of its genes by Ensembl id.
// The rows go when the panel is deleted.
func InsertPanelVersion(t *testing.T, pg *gorm.DB, panelID, version int, genes map[string]string) {
	t.Helper()
	var id int
	require.NoError(t, pg.Raw("INSERT INTO panel_version (panel_id, version, note) VALUES (?, ?, 'Test version.') RETURNING id",
		panelID, version).Scan(&id).Error)
	for ensemblID, symbol := range genes {
		require.NoError(t, pg.Exec("INSERT INTO panel_version_gene (panel_version_id, ensembl_id, symbol) VALUES (?, ?, ?)",
			id, ensemblID, symbol).Error)
	}
}
