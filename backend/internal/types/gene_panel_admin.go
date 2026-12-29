package types

import (
	"errors"
	"fmt"
	"regexp"
	"slices"
	"strings"
	"time"
)

// adminPanelCodePattern is stricter than genePanelCodePattern, which also accepts the codes of older files.
var adminPanelCodePattern = regexp.MustCompile(`^[A-Z][A-Z0-9_-]{0,49}$`)

const (
	GenePanelFieldCode  = "code"
	GenePanelFieldGenes = "gene_ids"
)

var (
	ErrGenePanelNotFound        = errors.New("gene panel not found")
	ErrGenePanelVersionNotFound = errors.New("gene panel version not found")
	ErrGenePanelCodeExists      = errors.New("a gene panel with the same code already exists in this tenant")
	ErrGenePanelVersionConflict = errors.New("another version of the gene panel was published in the meantime")
	ErrGenePanelUnchanged       = errors.New("the genes are those of the current version")
	ErrGenePanelExportTooLarge  = errors.New("the export has too many genes: select fewer panels or versions")
)

// GenePanelInUseError refuses to delete a panel that analyses of the catalog reference.
type GenePanelInUseError struct {
	Analyses []string
}

func (e *GenePanelInUseError) Error() string {
	return fmt.Sprintf("the gene panel is used by the analysis catalog: %s", strings.Join(e.Analyses, ", "))
}

// UnknownGenesError lists the gene ids of a request that Ensembl does not know.
type UnknownGenesError struct {
	IDs []string
}

func (e *UnknownGenesError) Error() string {
	return fmt.Sprintf("%s: unknown %s", GenePanelFieldGenes, strings.Join(e.IDs, ", "))
}

// @Description Gene panel offered in the filters, with its current version. A panel without genes has no version.
type GenePanelFilterValue struct {
	Key         string     `json:"key" validate:"required"`
	Label       string     `json:"label,omitempty"`
	Version     *int       `json:"version,omitempty"`
	VersionDate *time.Time `json:"version_date,omitempty"`
} // @name GenePanelFilterValue

// @Description Gene panel of the tenant with its current version. A panel without genes has version 0 and no version date.
type GenePanelSummary struct {
	ID          int    `json:"id" validate:"required"`
	Code        string `json:"code" validate:"required"`
	NameEn      string `json:"name_en" validate:"required"`
	NameFr      string `json:"name_fr"`
	Description string `json:"description"`
	// Unknown for the panels older than the versioning.
	CreatedOn   *time.Time `json:"created_on,omitempty"`
	Version     int        `json:"version" validate:"required"`
	VersionDate *time.Time `json:"version_date,omitempty"`
	// Empty when no user of the portal made the version.
	VersionAuthor string `json:"version_author"`
	GeneCount     int    `json:"gene_count" validate:"required"`
	// Symbol, in the current version, of the gene that the list was searched for.
	MatchedGene string `json:"matched_gene,omitempty"`
} // @name GenePanelSummary

// @Description Gene of a gene panel version, as it was named when the version was saved.
type GenePanelGene struct {
	EnsemblID string `json:"ensembl_id" validate:"required"`
	Symbol    string `json:"symbol" validate:"required"`
	HgncID    string `json:"hgnc_id,omitempty"`
} // @name GenePanelGene

// @Description Version of a gene panel, with the genes added and removed since the previous one. The first version has none.
type GenePanelVersion struct {
	Version   int             `json:"version" validate:"required"`
	Note      string          `json:"note" validate:"required"`
	CreatedOn time.Time       `json:"created_on" validate:"required"`
	Author    string          `json:"author"`
	GeneCount int             `json:"gene_count" validate:"required"`
	Added     []GenePanelGene `json:"added" validate:"required"`
	Removed   []GenePanelGene `json:"removed" validate:"required"`
	Genes     []GenePanelGene `json:"-"`
} // @name GenePanelVersion

// @Description Gene panel with its version history, newest first.
type GenePanelDetail struct {
	GenePanelSummary
	Versions []GenePanelVersion `json:"versions" validate:"required"`
} // @name GenePanelDetail

// @Description Gene of a version, with the version since which the panel has it without interruption.
type GenePanelVersionGene struct {
	GenePanelGene
	SinceVersion int `json:"since_version" validate:"required"`
} // @name GenePanelVersionGene

// SetVersionChanges fills Added and Removed of versions sorted by ascending number.
func SetVersionChanges(versions []GenePanelVersion) {
	var previous *GenePanelVersion
	for i := range versions {
		version := &versions[i]
		version.Added, version.Removed = []GenePanelGene{}, []GenePanelGene{}
		if previous != nil {
			version.Added = genesNotIn(version.Genes, previous.Genes)
			version.Removed = genesNotIn(previous.Genes, version.Genes)
		}
		previous = version
	}
}

func genesNotIn(genes, others []GenePanelGene) []GenePanelGene {
	ids := geneIDSet(others)
	missing := []GenePanelGene{}
	for _, g := range genes {
		if !ids[g.EnsemblID] {
			missing = append(missing, g)
		}
	}
	return missing
}

func geneIDSet(genes []GenePanelGene) map[string]bool {
	ids := make(map[string]bool, len(genes))
	for _, g := range genes {
		ids[g.EnsemblID] = true
	}
	return ids
}

// SameGeneIDs compares two lists that each hold a gene once.
func SameGeneIDs(a, b []GenePanelGene) bool {
	return len(a) == len(b) && len(genesNotIn(a, b)) == 0
}

// GenesSinceVersion lists the genes of the last of versions, sorted by ascending number.
func GenesSinceVersion(versions []GenePanelVersion) []GenePanelVersionGene {
	since := map[string]int{}
	for _, v := range versions {
		present := map[string]int{}
		for _, g := range v.Genes {
			present[g.EnsemblID] = v.Version
			if first, ok := since[g.EnsemblID]; ok {
				present[g.EnsemblID] = first
			}
		}
		since = present
	}
	genes := []GenePanelVersionGene{}
	if len(versions) > 0 {
		for _, g := range versions[len(versions)-1].Genes {
			genes = append(genes, GenePanelVersionGene{GenePanelGene: g, SinceVersion: since[g.EnsemblID]})
		}
	}
	return genes
}

// @Description Payload to edit the label and the description of a gene panel. An omitted optional field is cleared.
type UpdateGenePanelRequest struct {
	NameEn      TrimmedString `json:"name_en" binding:"required"`
	NameFr      TrimmedString `json:"name_fr,omitempty"`
	Description TrimmedString `json:"description,omitempty"`
} // @name UpdateGenePanelRequest

// @Description Payload to create a gene panel with its first version. The code is saved in upper case.
type CreateGenePanelRequest struct {
	Code TrimmedString `json:"code" binding:"required"`
	UpdateGenePanelRequest
	GeneIDs TrimmedStrings `json:"gene_ids" binding:"required"`
	Note    TrimmedString  `json:"note" binding:"required"`
	// Panel that this one duplicates. Its genes that Ensembl no longer knows are copied as they are.
	SourcePanelID int `json:"source_panel_id,omitempty"`
} // @name CreateGenePanelRequest

func (r *CreateGenePanelRequest) Validate() error {
	r.Code = TrimmedString(strings.ToUpper(r.Code.String()))
	if !adminPanelCodePattern.MatchString(r.Code.String()) {
		return fmt.Errorf("code %q is invalid: must start with a letter and contain only letters, digits, underscores, or dashes (max 50)", r.Code)
	}
	return validateGeneIDs(r.GeneIDs)
}

// @Description Payload to publish a new version of a gene panel: its whole gene list.
type PublishGenePanelVersionRequest struct {
	// Current version that the change starts from, 0 for a panel without genes.
	BaseVersion *int           `json:"base_version" binding:"required,min=0"`
	GeneIDs     TrimmedStrings `json:"gene_ids" binding:"required"`
	Note        TrimmedString  `json:"note" binding:"required"`
} // @name PublishGenePanelVersionRequest

func (r PublishGenePanelVersionRequest) Validate() error {
	return validateGeneIDs(r.GeneIDs)
}

func validateGeneIDs(ids []string) error {
	if len(ids) == 0 {
		return fmt.Errorf("%s must list at least one gene", GenePanelFieldGenes)
	}
	return validateDistinctIDs(GenePanelFieldGenes, ids)
}

// @Description Result of a write that changes the genes of a panel. When `filters_refreshed` is false the change is saved, but the variant filters still use the previous genes.
type GenePanelWriteResult struct {
	ID               int  `json:"id" validate:"required"`
	Version          int  `json:"version" validate:"required"`
	FiltersRefreshed bool `json:"filters_refreshed" validate:"required"`
} // @name GenePanelWriteResult

// @Description Entries to look up: symbols or Ensembl gene IDs.
type GenePanelMatchBody struct {
	Inputs []string `json:"inputs" binding:"required"`
} // @name GenePanelMatchBody

// @Description Genes that an entry names: several when they share the symbol.
type GenePanelMatchedEntry struct {
	Entry string          `json:"entry" validate:"required"`
	Genes []GenePanelGene `json:"genes" validate:"required"`
} // @name GenePanelMatchedEntry

// @Description Entries split into those that name genes and the others.
type GenePanelMatch struct {
	Matched   []GenePanelMatchedEntry `json:"matched" validate:"required"`
	Unmatched []string                `json:"unmatched" validate:"required"`
} // @name GenePanelMatch

const (
	HgncChangeRenamed   = "renamed"
	HgncChangeWithdrawn = "withdrawn"
)

// @Description Gene of the current version of one or more panels that HGNC now names otherwise, or no longer has as such.
type GenePanelHgncChange struct {
	EnsemblID string `json:"ensembl_id" validate:"required"`
	Symbol    string `json:"symbol" validate:"required"`
	Status    string `json:"status" validate:"required" enums:"renamed,withdrawn"`
	// Set when the gene is renamed.
	CurrentSymbol string `json:"current_symbol,omitempty"`
	PanelIDs      []int  `json:"panel_ids" validate:"required"`
} // @name GenePanelHgncChange

// GenePanelUsedGene is a gene, as saved, of the current version of some panels.
type GenePanelUsedGene struct {
	GenePanelGene
	PanelIDs []int
}

// HgncLookup holds the current HGNC symbol of the ids it knows, among those looked up.
type HgncLookup struct {
	ByHgncID    map[string]string
	ByEnsemblID map[string]string
}

// HgncChanges marks the genes that HGNC names otherwise or no longer has. A gene saved without HGNC id is
// looked up by its Ensembl id, and never marked withdrawn: HGNC may never have known it. A nil lookup, when
// the HGNC data is not loaded, marks nothing. Genes are sorted by symbol and Ensembl id: a gene saved with its
// HGNC id in one panel and without it in another gives one change.
func HgncChanges(genes []GenePanelUsedGene, lookup *HgncLookup) []GenePanelHgncChange {
	changes := []GenePanelHgncChange{}
	if lookup == nil {
		return changes
	}
	for _, g := range genes {
		current, known := lookup.ByEnsemblID[g.EnsemblID]
		if g.HgncID != "" {
			current, known = lookup.ByHgncID[g.HgncID]
		}
		change := GenePanelHgncChange{EnsemblID: g.EnsemblID, Symbol: g.Symbol, PanelIDs: g.PanelIDs}
		switch {
		case !known && g.HgncID != "":
			change.Status = HgncChangeWithdrawn
		case known && current != "" && !strings.EqualFold(current, g.Symbol):
			change.Status, change.CurrentSymbol = HgncChangeRenamed, current
		default:
			continue
		}
		if last := len(changes) - 1; last >= 0 && sameHgncChange(changes[last], change) {
			panelIDs := append(slices.Clone(changes[last].PanelIDs), change.PanelIDs...)
			slices.Sort(panelIDs)
			changes[last].PanelIDs = panelIDs
			continue
		}
		changes = append(changes, change)
	}
	return changes
}

func sameHgncChange(a, b GenePanelHgncChange) bool {
	return a.EnsemblID == b.EnsemblID && a.Symbol == b.Symbol && a.Status == b.Status && a.CurrentSymbol == b.CurrentSymbol
}

const (
	// GenePanelExportMaxVersions bounds the sheets of one workbook.
	GenePanelExportMaxVersions = 200
	// GenePanelExportMaxGenes bounds the genes of all the versions of one workbook.
	GenePanelExportMaxGenes = 200_000
	// GenePanelExportMaxCombinedCells bounds its combined sheet: distinct genes by versions.
	GenePanelExportMaxCombinedCells = 2_000_000
)

// @Description Panel to export: the versions listed, or the current one when none is.
type GenePanelExportItem struct {
	PanelID  int   `json:"panel_id" binding:"required"`
	Versions []int `json:"versions,omitempty"`
} // @name GenePanelExportItem

// @Description Panels to export in one workbook.
type GenePanelExportBody struct {
	Panels []GenePanelExportItem `json:"panels" binding:"required,min=1,dive"`
} // @name GenePanelExportBody

func (b GenePanelExportBody) Validate() error {
	seen := map[int]bool{}
	total := 0
	for _, item := range b.Panels {
		if seen[item.PanelID] {
			return fmt.Errorf("panels lists the panel %d more than once", item.PanelID)
		}
		seen[item.PanelID] = true
		if versions := slices.Compact(slices.Sorted(slices.Values(item.Versions))); len(versions) != len(item.Versions) {
			return fmt.Errorf("versions of the panel %d must be distinct", item.PanelID)
		}
		total += max(1, len(item.Versions))
	}
	if total > GenePanelExportMaxVersions {
		return fmt.Errorf("at most %d versions can be exported at once, got %d", GenePanelExportMaxVersions, total)
	}
	return nil
}

// GenePanelExport is one version of a panel to write in the workbook.
type GenePanelExport struct {
	Panel   GenePanelSummary
	Version GenePanelVersion
}
