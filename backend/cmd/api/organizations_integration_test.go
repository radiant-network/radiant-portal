package main

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/repository/postgres"
	"github.com/radiant-network/radiant-api/internal/repository/starrocks"
	"github.com/radiant-network/radiant-api/internal/server"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// tara holds tenant_admin (can_manage_org) tenant-wide in radiant (test/data/auth/06_user_role.sql).
const taraID = "a1a2a3a4-b5b6-4c70-8d90-e1e2e3e4e5e6"

// unbindTenant follows RequireTenantAccess in tests on a single-database fixture: it binds an
// empty tenant so reads go to the radiant_jdbc federation, as the fixture has no <code>_tenant views.
func unbindTenant(c *gin.Context) {
	c.Request = c.Request.WithContext(types.ContextWithTenant(c.Request.Context(), ""))
	c.Next()
}

func listOrganizations(t *testing.T, userID, tenant string) *httptest.ResponseRecorder {
	t.Helper()
	var w *httptest.ResponseRecorder
	testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		authRepo := postgres.NewAuthRepository(database.PostgresDB{DB: env.Postgres})
		orgRepo := starrocks.NewOrganizationsRepository(database.StarrocksDB{DB: env.Starrocks})
		auth := &testutils.MockAuth{Id: userID}

		router := gin.Default()
		tenantRoutes := router.Group("/:tenant")
		tenantRoutes.Use(server.RequireTenantAccess(auth, authRepo), unbindTenant)
		tenantRoutes.GET("/organizations", server.ListOrganizationsHandler(orgRepo))

		req, _ := http.NewRequest("GET", "/"+tenant+"/organizations", nil)
		w = httptest.NewRecorder()
		router.ServeHTTP(w, req)
	})
	return w
}

func Test_ListOrganizations_Member_ReturnsTenantOrganizations(t *testing.T) {
	w := listOrganizations(t, aliceID, "radiant")

	assert.Equal(t, http.StatusOK, w.Code)
	assert.Contains(t, w.Body.String(), `"code":"CHOP"`)
	assert.Contains(t, w.Body.String(), `"category_name":"Healthcare Provider"`)
}

func Test_ListOrganizations_Member_ReturnsNotificationEmails(t *testing.T) {
	w := listOrganizations(t, aliceID, "radiant")

	assert.Equal(t, http.StatusOK, w.Code)
	// seeded in test/data/clinical/01_organization.sql; CHOP has none and must still show []
	assert.Contains(t, w.Body.String(), `"notification_emails":"ldm-chusj@example.invalid,ldm-chusj-bis@example.invalid"`)
	assert.Contains(t, w.Body.String(), `"code":"CHOP","name":"Children Hospital of Philadelphia","category_code":"healthcare_provider","category_name":"Healthcare Provider","notification_emails":""`)
}

func Test_ListOrganizations_CrossTenant_Forbidden(t *testing.T) {
	// alice has no grant in tenant_b → RequireTenantAccess rejects before the handler runs.
	w := listOrganizations(t, aliceID, "tenant_b")

	assert.Equal(t, http.StatusForbidden, w.Code)
}

func postOrganization(t *testing.T, userID, code, body string) *httptest.ResponseRecorder {
	t.Helper()
	var w *httptest.ResponseRecorder
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		authRepo := postgres.NewAuthRepository(database.PostgresDB{DB: env.Postgres})
		orgRepo := postgres.NewOrganizationRepository(database.PostgresDB{DB: env.Postgres})
		auth := &testutils.MockAuth{Id: userID}
		defer env.Postgres.Exec("DELETE FROM organization WHERE code = ? AND tenant_code = 'radiant'", code)

		router := gin.Default()
		tenantRoutes := router.Group("/:tenant")
		tenantRoutes.Use(server.RequireTenantAccess(auth, authRepo))
		tenantRoutes.POST("/organizations", server.RequireAction(auth, authRepo, types.ActionManageOrg), server.PostOrganizationHandler(orgRepo))

		req, _ := http.NewRequest("POST", "/radiant/organizations", strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		w = httptest.NewRecorder()
		router.ServeHTTP(w, req)
	})
	return w
}

func Test_CreateOrganization_TenantAdmin_Created(t *testing.T) {
	w := postOrganization(t, taraID, "int_org_a", `{"code":"int_org_a","name":"Integration Org","category_code":"healthcare_provider"}`)

	assert.Equal(t, http.StatusCreated, w.Code)
	assert.Empty(t, w.Body.String())
}

func Test_CreateOrganization_WithoutManageOrgs_Forbidden(t *testing.T) {
	// mike holds member (no can_manage_org) → the action gate 403s before the handler.
	w := postOrganization(t, mikeID, "int_org_b", `{"code":"int_org_b","name":"Integration Org","category_code":"healthcare_provider"}`)

	assert.Equal(t, http.StatusForbidden, w.Code)
}

func putOrganization(t *testing.T, userID, code, body string) *httptest.ResponseRecorder {
	t.Helper()
	var w *httptest.ResponseRecorder
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		authRepo := postgres.NewAuthRepository(database.PostgresDB{DB: env.Postgres})
		orgRepo := postgres.NewOrganizationRepository(database.PostgresDB{DB: env.Postgres})
		auth := &testutils.MockAuth{Id: userID}

		router := gin.Default()
		tenantRoutes := router.Group("/:tenant")
		tenantRoutes.Use(server.RequireTenantAccess(auth, authRepo))
		tenantRoutes.PUT("/organizations/:code", server.RequireAction(auth, authRepo, types.ActionManageOrg), server.PutOrganizationHandler(orgRepo))

		req, _ := http.NewRequest("PUT", "/radiant/organizations/"+code, strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		w = httptest.NewRecorder()
		router.ServeHTTP(w, req)
	})
	return w
}

func Test_UpdateOrganization_TenantAdmin_Updated(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		authRepo := postgres.NewAuthRepository(database.PostgresDB{DB: env.Postgres})
		orgRepo := postgres.NewOrganizationRepository(database.PostgresDB{DB: env.Postgres})
		auth := &testutils.MockAuth{Id: taraID}
		defer env.Postgres.Exec("DELETE FROM organization WHERE code = 'int_org_upd' AND tenant_code = 'radiant'")

		require.NoError(t, orgRepo.CreateOrganization(t.Context(), types.Organization{
			Code: "int_org_upd", Name: "Before", CategoryCode: "healthcare_provider", TenantCode: "radiant",
		}))

		router := gin.Default()
		tenantRoutes := router.Group("/:tenant")
		tenantRoutes.Use(server.RequireTenantAccess(auth, authRepo))
		tenantRoutes.PUT("/organizations/:code", server.RequireAction(auth, authRepo, types.ActionManageOrg), server.PutOrganizationHandler(orgRepo))

		req, _ := http.NewRequest("PUT", "/radiant/organizations/int_org_upd", strings.NewReader(`{"name":"After"}`))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusOK, w.Code)
		updated, err := orgRepo.GetOrganizationByCode(t.Context(), "int_org_upd", types.DefaultTenantCode)
		require.NoError(t, err)
		assert.Equal(t, "After", updated.Name)
	})
}

func Test_UpdateOrganization_NotificationEmails_SetThenClear(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		authRepo := postgres.NewAuthRepository(database.PostgresDB{DB: env.Postgres})
		orgRepo := postgres.NewOrganizationRepository(database.PostgresDB{DB: env.Postgres})
		auth := &testutils.MockAuth{Id: taraID}
		defer env.Postgres.Exec("DELETE FROM organization WHERE code = 'int_org_mails' AND tenant_code = 'radiant'")

		require.NoError(t, orgRepo.CreateOrganization(t.Context(), types.Organization{
			Code: "int_org_mails", Name: "Lab", CategoryCode: "diagnostic_laboratory", TenantCode: "radiant",
		}))

		router := gin.Default()
		tenantRoutes := router.Group("/:tenant")
		tenantRoutes.Use(server.RequireTenantAccess(auth, authRepo))
		tenantRoutes.PUT("/organizations/:code", server.RequireAction(auth, authRepo, types.ActionManageOrg), server.PutOrganizationHandler(orgRepo))
		put := func(body string) int {
			req, _ := http.NewRequest("PUT", "/radiant/organizations/int_org_mails", strings.NewReader(body))
			req.Header.Set("Content-Type", "application/json")
			w := httptest.NewRecorder()
			router.ServeHTTP(w, req)
			return w.Code
		}
		emails := func() *string {
			org, err := orgRepo.GetOrganizationByCode(t.Context(), "int_org_mails", types.DefaultTenantCode)
			require.NoError(t, err)
			return org.NotificationEmails
		}
		two := "a@lab.invalid,b@lab.invalid"

		assert.Equal(t, http.StatusOK, put(`{"name":"Lab","notification_emails":"a@lab.invalid,b@lab.invalid"}`))
		assert.Equal(t, &two, emails())

		assert.Equal(t, http.StatusBadRequest, put(`{"name":"Lab","notification_emails":"a@lab.invalid,nope"}`))
		assert.Equal(t, &two, emails(), "rejected payload changes nothing")

		assert.Equal(t, http.StatusOK, put(`{"name":"Lab","notification_emails":""}`))
		assert.Nil(t, emails())
	})
}

func Test_UpdateOrganization_WithoutManageOrgs_Forbidden(t *testing.T) {
	w := putOrganization(t, mikeID, "int_org_x", `{"name":"X"}`)
	assert.Equal(t, http.StatusForbidden, w.Code)
}

func Test_UpdateOrganization_NotFound(t *testing.T) {
	w := putOrganization(t, taraID, "does_not_exist", `{"name":"X"}`)
	assert.Equal(t, http.StatusNotFound, w.Code)
}
