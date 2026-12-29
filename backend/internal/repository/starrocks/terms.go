package starrocks

import (
	"context"
	"errors"
	"fmt"
	"regexp"
	"slices"
	"strings"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"gorm.io/gorm"
)

type TermsRepository struct {
	db *gorm.DB
}

func NewTermsRepository(db database.StarrocksDB) *TermsRepository {
	return &TermsRepository{db: db.DB}
}

func mapToAutoCompleteTerm(term *types.Term, input string) types.AutoCompleteTerm {
	regex := regexp.MustCompile("(?i)" + input)
	id := ""
	name := ""
	if len(input) > 0 {
		id = regex.ReplaceAllString(term.ID, "<strong>"+strings.ToUpper(input)+"</strong>")
		name = regex.ReplaceAllString(term.Name, "<strong>"+strings.ToLower(input)+"</strong>")
	} else {
		id = term.ID
		name = term.Name
	}
	return types.AutoCompleteTerm{
		HighLight: types.Term{
			ID:   id,
			Name: name,
		},
		Source: types.Term{
			ID:   term.ID,
			Name: term.Name,
		},
	}
}

func (r *TermsRepository) GetTermAutoComplete(ctx context.Context, termsTable string, input string, limit int) (*[]types.AutoCompleteTerm, error) {
	like := fmt.Sprintf("%%%s%%", input)
	tx := r.db.WithContext(ctx).Table(termsTable).Select("id, name").Where("LOWER(name) like ? or UPPER(id) like ?", strings.ToLower(like), strings.ToUpper(like)).Order("id asc").Limit(limit)

	var terms []types.Term
	if err := tx.Find(&terms).Error; err != nil {
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, fmt.Errorf("error while fetching terms: %w", err)
		} else {
			return nil, nil
		}
	}

	output := make([]types.AutoCompleteTerm, len(terms))
	for i, term := range terms {
		output[i] = mapToAutoCompleteTerm(&term, input)
	}

	return &output, nil
}

func (r *TermsRepository) GetTermNameById(ctx context.Context, termsTable string, id string) (*string, error) {
	tx := r.db.WithContext(ctx).Table(termsTable).Select("name").Where("id = ?", id)

	var term types.Term
	// Keep Take (not First): First can build invalid SQL when the table name carries a database prefix.
	if err := tx.Take(&term).Error; err != nil {
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, fmt.Errorf("error while fetching term name: %w", err)
		} else {
			return nil, nil
		}
	}

	output := term.Name

	return &output, nil
}

// UnknownMondoIDs returns the ids, in the order given, that are not MONDO terms.
func (r *TermsRepository) UnknownMondoIDs(ctx context.Context, ids []string) ([]string, error) {
	return r.unknownTermIDs(ctx, types.MondoTable, ids)
}

// UnknownHPOIDs returns the ids, in the order given, that are not HPO terms.
func (r *TermsRepository) UnknownHPOIDs(ctx context.Context, ids []string) ([]string, error) {
	return r.unknownTermIDs(ctx, types.HPOTable, ids)
}

func (r *TermsRepository) unknownTermIDs(ctx context.Context, table types.Table, ids []string) ([]string, error) {
	if len(ids) == 0 {
		return nil, nil
	}
	var known []string
	if err := r.db.WithContext(ctx).Table(table.TenantQualifiedName(ctx)).Where("id IN ?", ids).Pluck("id", &known).Error; err != nil {
		return nil, fmt.Errorf("error checking %s ids %v: %w", table.Name, ids, err)
	}
	return slices.DeleteFunc(slices.Clone(ids), func(id string) bool { return slices.Contains(known, id) }), nil
}

func (r *TermsRepository) GetHPOTree(ctx context.Context) ([]types.TreeTerm, error) {
	return r.termTree(ctx, types.HPOTable, types.LocalizedName(ctx, types.HPOTable.Alias), types.HPORootID)
}

func (r *TermsRepository) GetMondoTree(ctx context.Context) ([]types.TreeTerm, error) {
	return r.termTree(ctx, types.MondoTable, types.MondoTable.Alias+".name", types.MondoRootID)
}

// termTree returns the terms of the sub-tree under rootID, ordered by id, each with its parents inside the sub-tree.
func (r *TermsRepository) termTree(ctx context.Context, table types.Table, nameColumn, rootID string) ([]types.TreeTerm, error) {
	var rows []types.TreeTerm
	err := r.db.WithContext(ctx).Table(table.TenantQualifiedName(ctx) + " AS " + table.Alias).
		Select(table.Alias + ".id, " + nameColumn + " AS name, " + table.Alias + ".parents").
		Order(table.Alias + ".id asc").Find(&rows).Error
	if err != nil {
		return nil, fmt.Errorf("error while fetching the %s tree: %w", table.Name, err)
	}

	children := map[string][]string{}
	for _, row := range rows {
		for _, parent := range row.Parents {
			children[parent] = append(children[parent], row.ID)
		}
	}
	inTree := map[string]bool{rootID: true}
	stack := []string{rootID}
	for len(stack) > 0 {
		id := stack[len(stack)-1]
		stack = stack[:len(stack)-1]
		for _, child := range children[id] {
			if !inTree[child] {
				inTree[child] = true
				stack = append(stack, child)
			}
		}
	}

	tree := []types.TreeTerm{}
	for _, row := range rows {
		if !inTree[row.ID] {
			continue
		}
		parents := types.JsonArray[string]{}
		for _, parent := range row.Parents {
			if inTree[parent] {
				parents = append(parents, parent)
			}
		}
		tree = append(tree, types.TreeTerm{ID: row.ID, Name: row.Name, Parents: parents})
	}
	return tree, nil
}
