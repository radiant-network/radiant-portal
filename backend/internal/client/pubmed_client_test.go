package client

import (
	"context"
	"fmt"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func newFakePubmed(t *testing.T, calls *atomic.Int32) *httptest.Server {
	t.Helper()
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls.Add(1)
		_, _ = fmt.Fprintf(w, `{"id": "pmid:%s", "nlm": {"format": "citation %s"}}`, r.URL.Query().Get("id"), r.URL.Query().Get("id"))
	}))
	t.Cleanup(server.Close)
	return server
}

func Test_GetCitationById_NonDigitId_DoesNotCallPubmed(t *testing.T) {
	var calls atomic.Int32
	client := newPubmedClient(newFakePubmed(t, &calls).URL, 10, time.Hour)

	for _, id := range []string{"", "12a", "1&format=x", "1 2"} {
		citation, err := client.GetCitationById(context.Background(), id)
		assert.NoError(t, err, id)
		assert.Nil(t, citation, id)
	}
	assert.Equal(t, int32(0), calls.Load())
}

func Test_GetCitationById_CanceledContext_ReturnsError(t *testing.T) {
	var calls atomic.Int32
	client := newPubmedClient(newFakePubmed(t, &calls).URL, 10, time.Hour)
	ctx, cancel := context.WithCancel(context.Background())
	cancel()

	citation, err := client.GetCitationById(ctx, "1")
	assert.ErrorIs(t, err, context.Canceled)
	assert.Nil(t, citation)
	assert.Equal(t, int32(0), calls.Load())
}

func Test_GetCitationById_CachedCitation_CallsPubmedOnce(t *testing.T) {
	var calls atomic.Int32
	client := newPubmedClient(newFakePubmed(t, &calls).URL, 10, time.Hour)

	first, err := client.GetCitationById(context.Background(), "1")
	require.NoError(t, err)
	second, err := client.GetCitationById(context.Background(), "1")
	require.NoError(t, err)

	assert.Equal(t, "citation 1", second.Nlm.Format)
	assert.Same(t, first, second)
	assert.Equal(t, int32(1), calls.Load())
}

func Test_GetCitationById_CacheFull_EvictsLeastRecent(t *testing.T) {
	var calls atomic.Int32
	client := newPubmedClient(newFakePubmed(t, &calls).URL, 2, time.Hour)

	for _, id := range []string{"1", "2", "3", "1"} {
		_, err := client.GetCitationById(context.Background(), id)
		require.NoError(t, err)
	}
	assert.Equal(t, 2, client.cache.Len())
	assert.Equal(t, int32(4), calls.Load())
}

func Test_GetCitationById_ExpiredCitation_CallsPubmedAgain(t *testing.T) {
	var calls atomic.Int32
	client := newPubmedClient(newFakePubmed(t, &calls).URL, 10, 10*time.Millisecond)

	_, err := client.GetCitationById(context.Background(), "1")
	require.NoError(t, err)
	assert.Eventually(t, func() bool { return client.cache.Len() == 0 }, time.Second, 5*time.Millisecond)
	_, err = client.GetCitationById(context.Background(), "1")
	require.NoError(t, err)

	assert.Equal(t, int32(2), calls.Load())
}
