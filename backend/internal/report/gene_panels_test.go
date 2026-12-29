package report

import (
	"bytes"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/xuri/excelize/v2"
)

func panelExport(code string, version int, symbols ...string) types.GenePanelExport {
	genes := make([]types.GenePanelGene, len(symbols))
	for i, symbol := range symbols {
		genes[i] = types.GenePanelGene{EnsemblID: "ENSG-" + symbol, Symbol: symbol, HgncID: "HGNC:" + symbol}
	}
	return types.GenePanelExport{
		Panel: types.GenePanelSummary{Code: code, NameEn: code + " label", NameFr: code + " libellé", Description: "About"},
		Version: types.GenePanelVersion{Version: version, Note: "Why.", Author: "Test Author", GeneCount: len(genes), Genes: genes,
			CreatedOn: time.Date(2026, 5, 4, 12, 0, 0, 0, time.UTC)},
	}
}

func readWorkbook(t *testing.T, locale types.Locale, exports ...types.GenePanelExport) (sheets []string, rows map[string][][]string) {
	t.Helper()
	workbook, err := GenePanelsWorkbook(locale, exports)
	require.NoError(t, err)
	f, err := excelize.OpenReader(bytes.NewReader(workbook))
	require.NoError(t, err)
	defer func() { _ = f.Close() }()
	rows = map[string][][]string{}
	for _, sheet := range f.GetSheetList() {
		rows[sheet], err = f.GetRows(sheet)
		require.NoError(t, err)
	}
	return f.GetSheetList(), rows
}

func Test_GenePanelsWorkbook_OneVersionHasNoCombinedSheet(t *testing.T) {
	sheets, rows := readWorkbook(t, types.LocaleEn, panelExport("EPI", 2, "KCNQ2", "SCN1A"))

	assert.Equal(t, []string{"Panels", "EPI_v2"}, sheets)
	assert.Equal(t, [][]string{
		{"Code", "Version", "Label", "Description", "Version date", "Author", "Version note", "Genes"},
		{"EPI", "2", "EPI label", "About", "2026-05-04", "Test Author", "Why.", "2"},
	}, rows["Panels"])
	assert.Equal(t, [][]string{
		{"Symbol", "Ensembl ID", "HGNC ID"},
		{"KCNQ2", "ENSG-KCNQ2", "HGNC:KCNQ2"},
		{"SCN1A", "ENSG-SCN1A", "HGNC:SCN1A"},
	}, rows["EPI_v2"])
}

func Test_GenePanelsWorkbook_TwoVersionsAreCombined(t *testing.T) {
	sheets, rows := readWorkbook(t, types.LocaleEn, panelExport("EPI", 1, "SCN1A"), panelExport("ONC", 3, "BRAF", "SCN1A"))

	assert.Equal(t, []string{"Panels", "Combined view", "EPI_v1", "ONC_v3"}, sheets)
	assert.Equal(t, [][]string{
		{"Symbol", "Ensembl ID", "EPI_v1", "ONC_v3", "Presence"},
		{"BRAF", "ENSG-BRAF", "0", "1", "1/2"},
		{"SCN1A", "ENSG-SCN1A", "1", "1", "2/2"},
	}, rows["Combined view"])
}

func Test_GenePanelsWorkbook_InFrench(t *testing.T) {
	sheets, rows := readWorkbook(t, types.LocaleFr, panelExport("EPI", 1, "A"), panelExport("ONC", 1, "A"))

	assert.Equal(t, "Vue combinée", sheets[1])
	assert.Equal(t, "Libellé", rows["Panels"][0][2])
	assert.Equal(t, "EPI libellé", rows["Panels"][1][2])
}

func Test_GenePanelsWorkbook_APanelWithoutGenesHasNoSheet(t *testing.T) {
	sheets, rows := readWorkbook(t, types.LocaleEn, types.GenePanelExport{Panel: types.GenePanelSummary{Code: "EMPTY", NameEn: "Empty"}})

	assert.Equal(t, []string{"Panels"}, sheets)
	assert.Equal(t, "EMPTY", rows["Panels"][1][0])
}

func Test_GenePanelsWorkbook_LongCodesKeepTheirVersionAndStayDistinct(t *testing.T) {
	long := strings.Repeat("A", 40)

	sheets, _ := readWorkbook(t, types.LocaleEn, panelExport(long+"X", 1, "A"), panelExport(strings.ToLower(long)+"Y", 1, "A"))

	assert.Equal(t, strings.Repeat("A", 28)+"_v1", sheets[2])
	assert.Equal(t, strings.Repeat("a", 24)+"_v1 (2)", sheets[3])
}

func Test_GenePanelsWorkbook_ACodeWithCharactersThatExcelRefusesIsAccepted(t *testing.T) {
	sheets, rows := readWorkbook(t, types.LocaleEn, panelExport("'A/B:C", 1, "A"))

	assert.Equal(t, []string{"Panels", "_A_B_C_v1"}, sheets)
	assert.Equal(t, "'A/B:C", rows["Panels"][1][0])
}

func Test_GenePanelsWorkbook_ACombinedSheetTooLargeIsRefused(t *testing.T) {
	big := types.GenePanelExport{Version: types.GenePanelVersion{Version: 1}}
	for i := range types.GenePanelExportMaxCombinedCells/2 + 1 {
		big.Version.Genes = append(big.Version.Genes, types.GenePanelGene{EnsemblID: strconv.Itoa(i)})
	}

	_, err := GenePanelsWorkbook(types.LocaleEn, []types.GenePanelExport{big, panelExport("EPI", 1, "A")})

	assert.ErrorIs(t, err, types.ErrGenePanelExportTooLarge)
}

func Test_GenePanelsFileName(t *testing.T) {
	now := time.Date(2026, 5, 4, 12, 0, 0, 0, time.UTC)
	six := make([]types.GenePanelExport, 6)

	assert.Equal(t, "panel_EPI_v2.xlsx", GenePanelsFileName([]types.GenePanelExport{panelExport("EPI", 2)}, now))
	assert.Equal(t, "panel_EMPTY.xlsx", GenePanelsFileName([]types.GenePanelExport{{Panel: types.GenePanelSummary{Code: "EMPTY"}}}, now))
	assert.Equal(t, "panels_EPI_v2_ONC_v1.xlsx", GenePanelsFileName([]types.GenePanelExport{panelExport("EPI", 2), panelExport("ONC", 1)}, now))
	assert.Equal(t, "panels_6_ensembles_2026-05-04.xlsx", GenePanelsFileName(six, now))
}
