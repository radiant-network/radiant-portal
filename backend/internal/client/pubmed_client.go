package client

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"time"

	"github.com/hashicorp/golang-lru/v2/expirable"
	"github.com/radiant-network/radiant-api/internal/types"
)

const (
	pubmedCacheSize = 10_000
	pubmedCacheTTL  = 24 * time.Hour
)

// ErrPubmedFetch marks a citation that could not be read from PubMed, as opposed to one PubMed does not know.
var ErrPubmedFetch = errors.New("pubmed fetch failed")

type PubmedClient struct {
	httpClient *http.Client
	baseURL    string
	cache      *expirable.LRU[string, *types.PubmedCitation]
}

type PubmedClientService interface {
	GetCitationById(ctx context.Context, id string) (*types.PubmedCitation, error)
}

func NewPubmedClient() *PubmedClient {
	return newPubmedClient(os.Getenv("PUBMED_BASE_URL"), pubmedCacheSize, pubmedCacheTTL)
}

func newPubmedClient(baseURL string, cacheSize int, cacheTTL time.Duration) *PubmedClient {
	return &PubmedClient{
		httpClient: &http.Client{Timeout: time.Duration(15) * time.Second},
		baseURL:    baseURL,
		cache:      expirable.NewLRU[string, *types.PubmedCitation](cacheSize, nil, cacheTTL),
	}
}

// GetCitationById returns nil, as for an unknown citation, when id is not a PubMed id (digits only):
// the id goes into the query string, so anything else could add parameters to the NCBI request.
func (client *PubmedClient) GetCitationById(ctx context.Context, id string) (*types.PubmedCitation, error) {
	if !isPubmedID(id) {
		return nil, nil
	}
	if citation, found := client.cache.Get(id); found {
		return citation, nil
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, fmt.Sprintf("%s/lit/ctxp/v1/pubmed/?format=citation&id=%s", client.baseURL, id), nil)
	if err != nil {
		return nil, fmt.Errorf("build pubmed request: %w", err)
	}
	res, err := client.httpClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("fetch pubmed citation: %w", err)
	}
	defer func() { _ = res.Body.Close() }()
	data, err := io.ReadAll(res.Body)
	if err != nil {
		return nil, fmt.Errorf("read pubmed citation: %w", err)
	}
	// couldn't get one during tests but just in case
	if res.StatusCode == http.StatusNotFound {
		return nil, nil
	}
	if res.StatusCode != http.StatusOK {
		err = fmt.Errorf("error while fetching citation from pubmed: %d %s", res.StatusCode, string(data))
		log.Print(err)
		if res.StatusCode == http.StatusTooManyRequests {
			return &types.PubmedCitation{ID: id}, nil
		} else {
			return nil, err
		}
	}
	citation := &types.PubmedCitation{}
	if err := json.Unmarshal(data, citation); err != nil {
		err = fmt.Errorf("error while parsing citation from pubmed: %d %s", res.StatusCode, string(data))
		log.Print(err)
		return nil, nil // equivalent to NOT FOUND during tests
	}
	client.cache.Add(id, citation)
	return citation, nil
}

func isPubmedID(id string) bool {
	if id == "" {
		return false
	}
	for _, r := range id {
		if r < '0' || r > '9' {
			return false
		}
	}
	return true
}
