package server

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
)

func Test_StreamCSV_EscapesFormulas(t *testing.T) {
	w := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(w)
	c.Request = httptest.NewRequest(http.MethodGet, "/", nil)

	streamCSV(c, "test", "", []string{"=header"}, func(write func(record []string) error) error {
		return write([]string{"=1+1", "+33", "-2", "@SUM(A1)", "\tx", "\rx", "a=b", "42", ""})
	})

	assert.Equal(t, "\ufeff'=header\r\n'=1+1,'+33,'-2,'@SUM(A1),'\tx,\"'x\",a=b,42,\r\n", w.Body.String())
}
