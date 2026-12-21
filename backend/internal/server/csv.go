package server

import (
	"bufio"
	"encoding/csv"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

// streamCSV writes a CSV file (UTF-8 BOM, CRLF) of the header and the records writeRows writes, each
// cell escaped against spreadsheet formulas. An empty fileName sends no Content-Disposition.
func streamCSV(c *gin.Context, export string, fileName string, header []string, writeRows func(write func(record []string) error) error) {
	c.Header("Content-Type", "text/csv; charset=utf-8")
	if fileName != "" {
		c.Header("Content-Disposition", fmt.Sprintf("attachment; filename=%q", fileName))
	}

	// Buffered, so an error before the first flush still becomes a 500 instead of a short file. The
	// count tells whether bytes went out: c.Writer.Written() misses the ones the gzip middleware holds.
	sent := &countingWriter{w: c.Writer}
	buffer := bufio.NewWriter(sent)
	file := csv.NewWriter(buffer)
	file.UseCRLF = true
	_, _ = buffer.WriteString("\ufeff")
	write := func(record []string) error {
		escaped := make([]string, len(record))
		for i, cell := range record {
			escaped[i] = escapeFormula(cell)
		}
		return file.Write(escaped)
	}
	err := write(header)
	if err == nil {
		err = writeRows(write)
	}
	if err == nil {
		file.Flush()
		if err = file.Error(); err == nil {
			err = buffer.Flush()
		}
	}
	switch {
	case err == nil:
	case c.Request.Context().Err() != nil:
		slog.InfoContext(c.Request.Context(), "export cancelled by the client", slog.String("export", export), slog.Any("error", err))
	case sent.n == 0:
		c.Writer.Header().Del("Content-Type")
		c.Writer.Header().Del("Content-Disposition")
		HandleError(c, err)
	default:
		abortStream(c, export, err)
	}
}

type countingWriter struct {
	w io.Writer
	n int64
}

func (cw *countingWriter) Write(p []byte) (int, error) {
	n, err := cw.w.Write(p)
	cw.n += int64(n)
	return n, err
}

// abortStream closes the connection of a response already started, so that the client sees a
// failed download rather than a file that ends early.
func abortStream(c *gin.Context, export string, err error) {
	slog.ErrorContext(c.Request.Context(), "export failed after the file started", slog.String("export", export), slog.Any("error", err))
	if hijacker, ok := c.Writer.(http.Hijacker); ok {
		if conn, _, hijackErr := hijacker.Hijack(); hijackErr == nil {
			_ = conn.Close()
		}
	}
}

// escapeFormula prefixes a cell a spreadsheet would run as a formula.
func escapeFormula(cell string) string {
	if cell != "" && strings.ContainsRune("=+-@\t\r", rune(cell[0])) {
		return "'" + cell
	}
	return cell
}
