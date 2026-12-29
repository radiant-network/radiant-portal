package report

import (
	"cmp"
	"fmt"
	"slices"
	"strings"
	"time"

	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/xuri/excelize/v2"
)

type genePanelLabels struct {
	panels, combined                                                        string
	code, version, label, description, versionDate, author, note, geneCount string
	symbol, ensemblID, hgncID, presence                                     string
}

var genePanelLabelsByLocale = map[types.Locale]genePanelLabels{
	types.LocaleEn: {
		panels: "Panels", combined: "Combined view",
		code: "Code", version: "Version", label: "Label", description: "Description", versionDate: "Version date",
		author: "Author", note: "Version note", geneCount: "Genes",
		symbol: "Symbol", ensemblID: "Ensembl ID", hgncID: "HGNC ID", presence: "Presence",
	},
	types.LocaleFr: {
		panels: "Panels", combined: "Vue combinée",
		code: "Code", version: "Version", label: "Libellé", description: "Description", versionDate: "Date de la version",
		author: "Auteur", note: "Note de version", geneCount: "Gènes",
		symbol: "Symbole", ensemblID: "ID Ensembl", hgncID: "ID HGNC", presence: "Présence",
	},
}

const genePanelDateFormat = "2006-01-02"

// GenePanelsWorkbook writes a sheet that describes the versions, then, from two versions, a sheet that tells which
// gene is in which version (1 or 0), then one sheet with the genes of each version.
func GenePanelsWorkbook(locale types.Locale, exports []types.GenePanelExport) ([]byte, error) {
	labels, ok := genePanelLabelsByLocale[locale]
	if !ok {
		labels = genePanelLabelsByLocale[types.LocaleEn]
	}
	f := excelize.NewFile()
	defer func() { _ = f.Close() }()
	names := genePanelSheetNames{}

	overview := [][]any{{labels.code, labels.version, labels.label, labels.description, labels.versionDate, labels.author, labels.note, labels.geneCount}}
	for _, e := range exports {
		row := []any{e.Panel.Code, "", panelLabel(locale, e.Panel), e.Panel.Description, "", "", "", 0}
		if e.Version.Version > 0 {
			row = []any{e.Panel.Code, e.Version.Version, panelLabel(locale, e.Panel), e.Panel.Description,
				e.Version.CreatedOn.UTC().Format(genePanelDateFormat), e.Version.Author, e.Version.Note, e.Version.GeneCount}
		}
		overview = append(overview, row)
	}
	first := names.claim(labels.panels, "")
	if err := f.SetSheetName(f.GetSheetName(0), first); err != nil {
		return nil, fmt.Errorf("name sheet %q: %w", first, err)
	}
	if err := writeSheet(f, first, overview); err != nil {
		return nil, err
	}

	var versions []types.GenePanelExport
	for _, e := range exports {
		if e.Version.Version > 0 {
			versions = append(versions, e)
		}
	}
	if len(versions) > 1 {
		rows, err := combinedRows(labels, versions)
		if err != nil {
			return nil, err
		}
		if err := addSheet(f, names.claim(labels.combined, ""), rows); err != nil {
			return nil, err
		}
	}
	for _, e := range versions {
		rows := [][]any{{labels.symbol, labels.ensemblID, labels.hgncID}}
		for _, g := range e.Version.Genes {
			rows = append(rows, []any{g.Symbol, g.EnsemblID, g.HgncID})
		}
		if err := addSheet(f, names.claim(e.Panel.Code, fmt.Sprintf("_v%d", e.Version.Version)), rows); err != nil {
			return nil, err
		}
	}

	buffer, err := f.WriteToBuffer()
	if err != nil {
		return nil, fmt.Errorf("write the gene panel workbook: %w", err)
	}
	return buffer.Bytes(), nil
}

func panelLabel(locale types.Locale, panel types.GenePanelSummary) string {
	if locale == types.LocaleFr && panel.NameFr != "" {
		return panel.NameFr
	}
	return panel.NameEn
}

func versionName(e types.GenePanelExport) string {
	if e.Version.Version == 0 {
		return e.Panel.Code
	}
	return fmt.Sprintf("%s_v%d", e.Panel.Code, e.Version.Version)
}

func combinedRows(labels genePanelLabels, versions []types.GenePanelExport) ([][]any, error) {
	header := []any{labels.symbol, labels.ensemblID}
	present := make([]map[string]bool, len(versions))
	var genes []types.GenePanelGene
	seen := map[string]bool{}
	for i, e := range versions {
		header = append(header, versionName(e))
		present[i] = map[string]bool{}
		for _, g := range e.Version.Genes {
			present[i][g.EnsemblID] = true
			if !seen[g.EnsemblID] {
				seen[g.EnsemblID] = true
				genes = append(genes, g)
			}
		}
	}
	if len(genes)*len(versions) > types.GenePanelExportMaxCombinedCells {
		return nil, types.ErrGenePanelExportTooLarge
	}
	slices.SortFunc(genes, func(a, b types.GenePanelGene) int {
		return cmp.Or(cmp.Compare(a.Symbol, b.Symbol), cmp.Compare(a.EnsemblID, b.EnsemblID))
	})
	rows := [][]any{append(header, labels.presence)}
	for _, g := range genes {
		row := []any{g.Symbol, g.EnsemblID}
		count := 0
		for i := range versions {
			if present[i][g.EnsemblID] {
				row = append(row, 1)
				count++
			} else {
				row = append(row, 0)
			}
		}
		rows = append(rows, append(row, fmt.Sprintf("%d/%d", count, len(versions))))
	}
	return rows, nil
}

// genePanelSheetNames holds the names taken, in lower case: Excel refuses two that differ only by case.
type genePanelSheetNames map[string]bool

// claim returns base + suffix, base without the characters that Excel refuses, shortened to fit its limit and
// numbered when the name is taken.
func (n genePanelSheetNames) claim(base, suffix string) string {
	base = strings.ReplaceAll(sheetNameIllegal.Replace(base), "'", "_")
	name := truncate(base, sheetNameMax-len(suffix)) + suffix
	for i := 2; n[strings.ToLower(name)]; i++ {
		numbered := fmt.Sprintf("%s (%d)", suffix, i)
		name = truncate(base, sheetNameMax-len(numbered)) + numbered
	}
	n[strings.ToLower(name)] = true
	return name
}

func addSheet(f *excelize.File, name string, rows [][]any) error {
	if _, err := f.NewSheet(name); err != nil {
		return fmt.Errorf("add sheet %q: %w", name, err)
	}
	return writeSheet(f, name, rows)
}

// writeSheet streams the rows: a sheet kept in memory takes many times its size.
func writeSheet(f *excelize.File, name string, rows [][]any) error {
	w, err := f.NewStreamWriter(name)
	if err != nil {
		return fmt.Errorf("open sheet %q: %w", name, err)
	}
	for i, row := range rows {
		cell, err := excelize.CoordinatesToCellName(1, i+1)
		if err != nil {
			return fmt.Errorf("locate row %d of sheet %q: %w", i+1, name, err)
		}
		if err := w.SetRow(cell, row); err != nil {
			return fmt.Errorf("write row %d of sheet %q: %w", i+1, name, err)
		}
	}
	if err := w.Flush(); err != nil {
		return fmt.Errorf("save sheet %q: %w", name, err)
	}
	return nil
}

// genePanelNamedVersions is the most versions a file name lists.
const genePanelNamedVersions = 5

// GenePanelsFileName names the workbook after its versions, or after their number when it has many.
func GenePanelsFileName(exports []types.GenePanelExport, now time.Time) string {
	if len(exports) > genePanelNamedVersions {
		return fmt.Sprintf("panels_%d_ensembles_%s.xlsx", len(exports), now.UTC().Format(genePanelDateFormat))
	}
	names := make([]string, len(exports))
	for i, e := range exports {
		names[i] = versionName(e)
	}
	prefix := "panels_"
	if len(exports) == 1 {
		prefix = "panel_"
	}
	return prefix + strings.Join(names, "_") + ".xlsx"
}
