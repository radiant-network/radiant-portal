package starrocks

import (
	"fmt"
	"testing"

	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func Test_FoldSQL_ColumnAndLiteralFoldAlike(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Starrocks: "simple"}, func(t *testing.T, env *testutils.Env) {
		const suffix = " Œdème Æon ÀÂÄÇÈÊËÎÏÔÖÙÛÜŸ ñ"
		var fromColumn, fromLiteral string
		require.NoError(t, env.Starrocks.Raw(fmt.Sprintf("SELECT %s FROM hpo_term WHERE id = 'HP:0001698'",
			types.FoldSQL("CONCAT(name_fr, '"+suffix+"')"))).Scan(&fromColumn).Error)
		require.NoError(t, env.Starrocks.Raw(fmt.Sprintf("SELECT %s",
			types.FoldSQL("'Épanchement péricardique"+suffix+"'"))).Scan(&fromLiteral).Error)

		assert.Equal(t, "epanchement pericardique oedeme aeon aaaceeeiioouuuy n", fromColumn)
		assert.Equal(t, fromColumn, fromLiteral)
	})
}
