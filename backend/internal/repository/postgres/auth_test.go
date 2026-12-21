package postgres

import (
	"testing"

	"github.com/radiant-network/radiant-api/internal/database"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
)

// user_id (Keycloak sub) values for the seeded auth fixtures (test/data/auth/05_users.sql).
// ghost is a user_id with no users/user_role rows, for the unknown-user paths.
const (
	aliceID = "25286548-fbef-4e93-b3c4-c659e6169396"
	wendyID = "79a8855e-3782-4dc8-be2a-8afdb34d6359"
	danID   = "e10fee0b-063b-4dcd-b086-90d1c9eb239d"
	carolID = "b6e6d0dd-7aa5-4018-ae03-1f5076801360"
	patID   = "6c330322-c746-4436-bb76-efd2cd943686"
	twID    = "4a330f72-24a1-4d37-8ad7-ff9989245fd3"
	gabeID  = "0a1b2c3d-4e5f-4061-8273-849506a7b8c9"
	ghostID = "29cef9cb-e954-473b-b672-60b682a06afd"
)

func Test_splitOrgCodes_Empty(t *testing.T) {
	assert.Equal(t, []string{}, splitOrgCodes(""))
}

func Test_splitOrgCodes_Single(t *testing.T) {
	assert.Equal(t, []string{"CHOP"}, splitOrgCodes("CHOP"))
}

func Test_splitOrgCodes_Multiple(t *testing.T) {
	assert.Equal(t, []string{"CHOP", "CQGC", "UCSF"}, splitOrgCodes("CHOP,CQGC,UCSF"))
}

func Test_appendUnique_AddsNewValue(t *testing.T) {
	assert.Equal(t, []string{"a"}, appendUnique(nil, "a"))
	assert.Equal(t, []string{"a", "b"}, appendUnique([]string{"a"}, "b"))
}

func Test_appendUnique_SkipsExistingValue(t *testing.T) {
	assert.Equal(t, []string{"a", "b"}, appendUnique([]string{"a", "b"}, "a"))
}

// These tests read the seeded auth fixtures (see test/data/auth/), which reuse the
// existing radiant orgs (CHOP, CHUSJ, ...) and add a second tenant_b with its own org:
//
//	roles (per tenant): geneticist (org)   → can_read_pii, can_interpret_variant
//	                    researcher (tenant) → can_search_case, can_view_kb
//	grants: alice → geneticist @ CHOP, researcher tenant-wide        [radiant]
//	        wendy → geneticist @ '*'  (every radiant org)            [radiant]
//	        dan   → geneticist @ CHUSJ                               [radiant]
//	        carol → geneticist @ '*' [radiant]; geneticist @ '*' + researcher [tenant_b]

func Test_AuthRepository_HasAction_OrgScoped_SpecificOrg(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewAuthRepository(database.PostgresDB{DB: env.Postgres})

		atGrantedOrg, err := repo.HasAction(t.Context(), aliceID, types.DefaultTenantCode, "CHOP", "can_read_pii")
		assert.NoError(t, err)
		assert.True(t, atGrantedOrg, "alice has can_read_pii at her granted org")

		atOtherOrg, err := repo.HasAction(t.Context(), aliceID, types.DefaultTenantCode, "CHUSJ", "can_read_pii")
		assert.NoError(t, err)
		assert.False(t, atOtherOrg, "alice has no grant at CHUSJ")
	})
}

func Test_AuthRepository_HasAction_OrgScoped_Wildcard(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewAuthRepository(database.PostgresDB{DB: env.Postgres})

		atChop, err := repo.HasAction(t.Context(), wendyID, types.DefaultTenantCode, "CHOP", "can_read_pii")
		assert.NoError(t, err)
		assert.True(t, atChop)

		atChusj, err := repo.HasAction(t.Context(), wendyID, types.DefaultTenantCode, "CHUSJ", "can_read_pii")
		assert.NoError(t, err)
		assert.True(t, atChusj, "wildcard grant covers every org in the tenant")
	})
}

// An empty orgCode matches only '*' grants, never a specific-org grant: GrantRole stores a
// tenant-wide grant's org_code as NULL, so nothing equals ”. This is why an org-scoped action
// must never be gated by server.RequireAction (which passes its empty TenantWideOrg) — doing so
// refuses every specific-org grantee, as it did for the batch routes in QA. Such a route either
// resolves its resource's org or uses HasActionInTenant, below.
// "" is used as a literal here because importing the server package would cycle.
func Test_AuthRepository_HasAction_OrgScoped_EmptyOrgMatchesOnlyWildcard(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewAuthRepository(database.PostgresDB{DB: env.Postgres})

		// wendy's grant is wildcard ('*') → an empty org matches.
		wildcardGrantee, err := repo.HasAction(t.Context(), wendyID, types.DefaultTenantCode, "", "can_read_pii")
		assert.NoError(t, err)
		assert.True(t, wildcardGrantee, "empty org matches a '*' grant")

		// dan's grant is specific (CHUSJ) → an empty org must not match.
		specificGrantee, err := repo.HasAction(t.Context(), danID, types.DefaultTenantCode, "", "can_read_pii")
		assert.NoError(t, err)
		assert.False(t, specificGrantee, "empty org must not match a specific-org grant")
	})
}

func Test_AuthRepository_HasAction_TenantScoped_IgnoresOrg(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewAuthRepository(database.PostgresDB{DB: env.Postgres})

		noOrg, err := repo.HasAction(t.Context(), aliceID, types.DefaultTenantCode, "", "can_search_case")
		assert.NoError(t, err)
		assert.True(t, noOrg)

		withIrrelevantOrg, err := repo.HasAction(t.Context(), aliceID, types.DefaultTenantCode, "CHUSJ", "can_search_case")
		assert.NoError(t, err)
		assert.True(t, withIrrelevantOrg, "org arg is ignored for a tenant-scoped action")
	})
}

func Test_AuthRepository_HasAction_OrgScoped_IsolatedToGrantedOrg(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewAuthRepository(database.PostgresDB{DB: env.Postgres})

		// dan is geneticist at CHUSJ only.
		atOwnOrg, err := repo.HasAction(t.Context(), danID, types.DefaultTenantCode, "CHUSJ", "can_read_pii")
		assert.NoError(t, err)
		assert.True(t, atOwnOrg)

		atOtherOrg, err := repo.HasAction(t.Context(), danID, types.DefaultTenantCode, "CHOP", "can_read_pii")
		assert.NoError(t, err)
		assert.False(t, atOtherOrg, "dan's grant at CHUSJ must not leak to CHOP")
	})
}

func Test_AuthRepository_HasAction_UnknownActionOrUser(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewAuthRepository(database.PostgresDB{DB: env.Postgres})

		unknownAction, err := repo.HasAction(t.Context(), aliceID, types.DefaultTenantCode, "CHOP", "can_do_nothing")
		assert.NoError(t, err)
		assert.False(t, unknownAction)

		unknownUser, err := repo.HasAction(t.Context(), ghostID, types.DefaultTenantCode, "CHOP", "can_read_pii")
		assert.NoError(t, err)
		assert.False(t, unknownUser)
	})
}

func Test_AuthRepository_ListActions(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewAuthRepository(database.PostgresDB{DB: env.Postgres})

		actions, err := repo.ListActions(t.Context())
		assert.NoError(t, err)
		assert.Len(t, actions, 15) // 8 from migration 000009 + 3 from 000018 + 1 from 000032 + 1 from 000041 + 1 from 000051 + 1 from 000057

		byCode := map[string]types.ActionResponse{}
		for _, a := range actions {
			byCode[a.Code] = a
		}
		mo := byCode["can_manage_org"]
		assert.Equal(t, "tenant", mo.Scope)
		assert.Equal(t, "Manage organizations", mo.Name)
		assert.Equal(t, "Create and edit organizations in the network.", mo.Description)
		assert.True(t, mo.Grantable, "a custom role may confer can_manage_org")

		ec := byCode[types.ActionEditCase]
		assert.Equal(t, "org", ec.Scope)
		assert.Equal(t, "Edit cases", ec.Name)
		assert.Equal(t, "Change a case's status as it is reviewed and interpreted.", ec.Description)
		assert.True(t, ec.Grantable, "a custom role may confer can_edit_case")

		cc := byCode[types.ActionCreateCase]
		assert.Equal(t, "org", cc.Scope)
		assert.Equal(t, "Create cases", cc.Name)
		assert.True(t, cc.Grantable, "a custom role may confer can_create_case")

		// can_manage_user is the one reserved action: it never reaches the create-role picker.
		assert.False(t, byCode[types.ActionManageUser].Grantable)
	})
}

func Test_AuthRepository_HasTenantAccess_Member(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewAuthRepository(database.PostgresDB{DB: env.Postgres})

		// alice holds roles in radiant.
		allowed, err := repo.HasTenantAccess(t.Context(), aliceID, types.DefaultTenantCode)
		assert.NoError(t, err)
		assert.True(t, allowed)
	})
}

func Test_AuthRepository_HasTenantAccess_NonMember(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewAuthRepository(database.PostgresDB{DB: env.Postgres})

		// alice has no grant in tenant_b.
		allowed, err := repo.HasTenantAccess(t.Context(), aliceID, "tenant_b")
		assert.NoError(t, err)
		assert.False(t, allowed)
	})
}

func Test_AuthRepository_HasTenantAccess_MultiTenantMember(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewAuthRepository(database.PostgresDB{DB: env.Postgres})

		// carol belongs to both tenants.
		inRadiant, err := repo.HasTenantAccess(t.Context(), carolID, types.DefaultTenantCode)
		assert.NoError(t, err)
		assert.True(t, inRadiant)

		inTenantB, err := repo.HasTenantAccess(t.Context(), carolID, "tenant_b")
		assert.NoError(t, err)
		assert.True(t, inTenantB)
	})
}

func Test_AuthRepository_HasTenantAccess_UnknownUser(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewAuthRepository(database.PostgresDB{DB: env.Postgres})

		allowed, err := repo.HasTenantAccess(t.Context(), ghostID, types.DefaultTenantCode)
		assert.NoError(t, err)
		assert.False(t, allowed)
	})
}

// HasTenantAccess is org-agnostic: any grant shape makes the caller a member. These guard
// against a future regression that accidentally filters HasTenantAccess by org_code.
func Test_AuthRepository_HasTenantAccess_OrgScopeShapesAllCountAsMember(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewAuthRepository(database.PostgresDB{DB: env.Postgres})

		// wendy's only grant is a wildcard ('*') org role.
		wildcardOnly, err := repo.HasTenantAccess(t.Context(), wendyID, types.DefaultTenantCode)
		assert.NoError(t, err)
		assert.True(t, wildcardOnly, "wildcard-org grant counts as membership")

		// dan's only grant is a single specific-org role (CHUSJ).
		specificOrgOnly, err := repo.HasTenantAccess(t.Context(), danID, types.DefaultTenantCode)
		assert.NoError(t, err)
		assert.True(t, specificOrgOnly, "specific-org grant counts as membership")

		// alice holds a tenant-wide (org_code NULL) grant alongside an org one.
		tenantWide, err := repo.HasTenantAccess(t.Context(), aliceID, types.DefaultTenantCode)
		assert.NoError(t, err)
		assert.True(t, tenantWide, "tenant-wide (NULL org) grant counts as membership")
	})
}

func Test_AuthRepository_GetMemberships_SpecificOrgAndTenantGrants(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewAuthRepository(database.PostgresDB{DB: env.Postgres})

		got, err := repo.GetMemberships(t.Context(), aliceID)
		assert.NoError(t, err)
		assert.Equal(t, []types.TenantMembership{
			{
				Code:          types.DefaultTenantCode,
				Name:          "Radiant",
				TenantActions: []string{"can_search_case", "can_view_kb"},
				OrgsByAction: map[string][]string{
					"can_comment_variant":   {"CHOP"},
					"can_download_file":     {"CHOP"},
					"can_edit_case":         {"CHOP"},
					"can_flag_variant":      {"CHOP"},
					"can_interpret_variant": {"CHOP"},
					"can_read_pii":          {"CHOP"},
				},
			},
		}, got)
	})
}

func Test_AuthRepository_GetMemberships_WildcardResolvesToAllTenantOrgs(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewAuthRepository(database.PostgresDB{DB: env.Postgres})

		// Expected wildcard expansion is exactly the tenant's full org list.
		var radiantOrgs []string
		err := env.Postgres.Raw(`SELECT code FROM organization WHERE tenant_code = ? ORDER BY code`, types.DefaultTenantCode).Scan(&radiantOrgs).Error
		assert.NoError(t, err)

		got, err := repo.GetMemberships(t.Context(), wendyID)
		assert.NoError(t, err)
		assert.Equal(t, []types.TenantMembership{
			{
				Code:          types.DefaultTenantCode,
				Name:          "Radiant",
				TenantActions: []string{},
				OrgsByAction: map[string][]string{
					"can_comment_variant":   radiantOrgs,
					"can_download_file":     radiantOrgs,
					"can_edit_case":         radiantOrgs,
					"can_flag_variant":      radiantOrgs,
					"can_interpret_variant": radiantOrgs,
					"can_read_pii":          radiantOrgs,
				},
			},
		}, got)
	})
}

// pat holds the mixed-scope practitioner role at a specific org (CHUSJ). The action's
// own scope must decide placement: tenant-scoped actions go to tenant_actions even
// though the grant is org-specific, and only org-scoped actions go to orgs_by_action.
func Test_AuthRepository_GetMemberships_MixedScopeRole_RoutesByActionScope(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewAuthRepository(database.PostgresDB{DB: env.Postgres})

		got, err := repo.GetMemberships(t.Context(), patID)
		assert.NoError(t, err)
		assert.Equal(t, []types.TenantMembership{
			{
				Code:          types.DefaultTenantCode,
				Name:          "Radiant",
				TenantActions: []string{"can_search_case", "can_view_kb"},
				OrgsByAction: map[string][]string{
					"can_interpret_variant": {"CHUSJ"},
					"can_read_pii":          {"CHUSJ"},
				},
			},
		}, got)
	})
}

// tw holds the mixed-scope practitioner role tenant-wide (org_code NULL). Only its
// tenant-scoped actions apply; its org-scoped actions have no org and are omitted.
func Test_AuthRepository_GetMemberships_OrgActionGrantedTenantWide_OmittedFromOrgsByAction(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewAuthRepository(database.PostgresDB{DB: env.Postgres})

		got, err := repo.GetMemberships(t.Context(), twID)
		assert.NoError(t, err)
		assert.Equal(t, []types.TenantMembership{
			{
				Code:          types.DefaultTenantCode,
				Name:          "Radiant",
				TenantActions: []string{"can_search_case", "can_view_kb"},
				OrgsByAction:  map[string][]string{},
			},
		}, got)
	})
}

func Test_AuthRepository_HasAction_MixedScopeRole(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewAuthRepository(database.PostgresDB{DB: env.Postgres})

		// pat's grant is org-specific (CHUSJ), but a tenant-scoped action applies tenant-wide.
		tenantAction, err := repo.HasAction(t.Context(), patID, types.DefaultTenantCode, "", "can_search_case")
		assert.NoError(t, err)
		assert.True(t, tenantAction, "tenant-scoped action holds even when checked without an org")

		atGrantedOrg, err := repo.HasAction(t.Context(), patID, types.DefaultTenantCode, "CHUSJ", "can_read_pii")
		assert.NoError(t, err)
		assert.True(t, atGrantedOrg)

		atOtherOrg, err := repo.HasAction(t.Context(), patID, types.DefaultTenantCode, "CHOP", "can_read_pii")
		assert.NoError(t, err)
		assert.False(t, atOtherOrg, "org-scoped action stays scoped to the granted org")
	})
}

// carol belongs to both tenants; each tenant's wildcard must resolve to its own orgs.
// radiant's orgs must not bleed into the org-less tenant_b.
func Test_AuthRepository_GetMemberships_MultipleTenantsNoCollision(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewAuthRepository(database.PostgresDB{DB: env.Postgres})

		var radiantOrgs []string
		err := env.Postgres.Raw(`SELECT code FROM organization WHERE tenant_code = ? ORDER BY code`, types.DefaultTenantCode).Scan(&radiantOrgs).Error
		assert.NoError(t, err)

		got, err := repo.GetMemberships(t.Context(), carolID)
		assert.NoError(t, err)
		assert.Equal(t, []types.TenantMembership{
			{
				Code:          types.DefaultTenantCode,
				Name:          "Radiant",
				TenantActions: []string{},
				OrgsByAction: map[string][]string{
					"can_comment_variant":   radiantOrgs,
					"can_download_file":     radiantOrgs,
					"can_edit_case":         radiantOrgs,
					"can_flag_variant":      radiantOrgs,
					"can_interpret_variant": radiantOrgs,
					"can_read_pii":          radiantOrgs,
				},
			},
			{
				Code:          "tenant_b",
				Name:          "Tenant B",
				TenantActions: []string{"can_search_case", "can_view_kb"},
				// tenant_b's wildcard resolves to tenant_b's own org only —
				// radiant's orgs do not leak in.
				OrgsByAction: map[string][]string{
					"can_interpret_variant": {"TENANT_B_ORG"},
					"can_read_pii":          {"TENANT_B_ORG"},
				},
			},
		}, got)
	})
}

// --- write side (provisioning) ---------------------------------------------
//
// The tests above read the shared seeded auth fixtures; the ones below exercise the
// write side used at provisioning time and create/clean up their own rows.

// seedRole creates a self-contained role in the given tenant mapping both an
// org-scoped (can_read_pii) and a tenant-scoped (can_search_case) action. The actions
// come from migration 000009; the role is the test's own so the test does not depend
// on another package's fixtures. Idempotent. Seed into a scratchTenant, never into
// `radiant`: the read tests assert on that tenant's exact role catalog and run in
// parallel with these writes.
func seedRole(t *testing.T, db *gorm.DB, tenantCode, roleCode string) {
	t.Helper()
	require.NoError(t, db.Exec(
		"INSERT INTO public.role (tenant_code, code, name_en) VALUES (?, ?, ?) ON CONFLICT DO NOTHING",
		tenantCode, roleCode, roleCode).Error)
	for _, action := range []string{"can_read_pii", "can_search_case"} {
		require.NoError(t, db.Exec(
			"INSERT INTO public.role_action (tenant_code, role_code, action_code) VALUES (?, ?, ?) ON CONFLICT DO NOTHING",
			tenantCode, roleCode, action).Error)
	}
}

// purge removes the identity rows a test created, in FK order. users/user_role are not
// covered by testutils.cleanUp, so the test owns this cleanup; roles and their
// role_action rows go away with the scratch tenant.
func purge(db *gorm.DB, userID string) {
	db.Exec("DELETE FROM public.user_role WHERE user_id = ?", userID)
	db.Exec("DELETE FROM public.users WHERE user_id = ?", userID)
}

func Test_AuthRepository_UpsertUserWithGrants_InsertsThenConvergesEmail(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		const userID = "sub-upsert"
		defer purge(env.Postgres, userID)
		repo := NewAuthRepository(database.PostgresDB{DB: env.Postgres})

		require.NoError(t, repo.UpsertUserWithGrants(t.Context(), userID, "first@provisioning.test", "First", "Last", nil, ""))
		require.NoError(t, repo.UpsertUserWithGrants(t.Context(), userID, "second@provisioning.test", "First", "Last", nil, "")) // re-run, new email

		var email string
		require.NoError(t, env.Postgres.Raw("SELECT email FROM public.users WHERE user_id = ?", userID).Scan(&email).Error)
		assert.Equal(t, "second@provisioning.test", email, "re-run converges email to the latest value")
	})
}

func Test_AuthRepository_UpsertUserWithGrants_EmptyAttributesPreserveStoredValues(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		const userID = "sub-upsert-preserve"
		defer purge(env.Postgres, userID)
		repo := NewAuthRepository(database.PostgresDB{DB: env.Postgres})

		require.NoError(t, repo.UpsertUserWithGrants(t.Context(), userID, "keep@provisioning.test", "Keep", "Me", nil, ""))
		// Provisioning by sub alone hands over no attributes.
		require.NoError(t, repo.UpsertUserWithGrants(t.Context(), userID, "", "", "", nil, ""))

		var email, firstName, lastName string
		require.NoError(t, env.Postgres.Raw(
			"SELECT email, first_name, last_name FROM public.users WHERE user_id = ?", userID,
		).Row().Scan(&email, &firstName, &lastName))
		assert.Equal(t, "keep@provisioning.test", email, "empty email does not blank the stored one")
		assert.Equal(t, "Keep", firstName)
		assert.Equal(t, "Me", lastName)
	})
}

func Test_AuthRepository_UpsertUserWithGrants_GrantsActionAtOrg(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		const userID, role, tenant = "sub-grant", "cu_role_atorg", "zz_grant_at_org"
		defer purge(env.Postgres, userID)
		scratchTenant(t, env.Postgres, tenant)
		seedRole(t, env.Postgres, tenant, role)
		repo := NewAuthRepository(database.PostgresDB{DB: env.Postgres})

		require.NoError(t, repo.UpsertUserWithGrants(t.Context(), userID, "grant@provisioning.test", "First", "Last",
			[]types.Grant{{TenantCode: tenant, OrgCode: "ORG_X", RoleCode: role}}, "test-admin"))

		atOrg, err := repo.HasAction(t.Context(), userID, tenant, "ORG_X", "can_read_pii")
		require.NoError(t, err)
		assert.True(t, atOrg, "user holds can_read_pii at the granted org")

		atOther, err := repo.HasAction(t.Context(), userID, tenant, "ORG_Y", "can_read_pii")
		require.NoError(t, err)
		assert.False(t, atOther, "no grant at a different org")

		var grantedBy string
		require.NoError(t, env.Postgres.Raw(
			"SELECT granted_by FROM public.user_role WHERE user_id = ? AND tenant_code = ? AND role_code = ? AND org_code = 'ORG_X'",
			userID, tenant, role).Scan(&grantedBy).Error)
		assert.Equal(t, "test-admin", grantedBy, "granted_by records the caller-supplied attribution")
	})
}

func Test_AuthRepository_UpsertUserWithGrants_IsIdempotent(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		const userID, role, tenant = "sub-idem", "cu_role_idem", "zz_grant_idem"
		defer purge(env.Postgres, userID)
		scratchTenant(t, env.Postgres, tenant)
		seedRole(t, env.Postgres, tenant, role)
		repo := NewAuthRepository(database.PostgresDB{DB: env.Postgres})
		grants := []types.Grant{{TenantCode: tenant, OrgCode: "ORG_X", RoleCode: role}}

		require.NoError(t, repo.UpsertUserWithGrants(t.Context(), userID, "idem@provisioning.test", "First", "Last", grants, "createuser"))
		require.NoError(t, repo.UpsertUserWithGrants(t.Context(), userID, "idem@provisioning.test", "First", "Last", grants, "createuser")) // re-run

		var count int64
		require.NoError(t, env.Postgres.Raw(
			"SELECT count(*) FROM public.user_role WHERE user_id = ? AND tenant_code = ? AND role_code = ? AND org_code = 'ORG_X'",
			userID, tenant, role).Scan(&count).Error)
		assert.Equal(t, int64(1), count, "re-grant does not duplicate the row")
	})
}

func Test_AuthRepository_UpsertUserWithGrants_TenantWideStoresNullOrg(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		const userID, role, tenant = "sub-tw", "cu_role_tw", "zz_grant_tenant_wide"
		defer purge(env.Postgres, userID)
		scratchTenant(t, env.Postgres, tenant)
		seedRole(t, env.Postgres, tenant, role)
		repo := NewAuthRepository(database.PostgresDB{DB: env.Postgres})

		// An empty orgCode (tenant-wide grant) must store NULL, not the empty string.
		require.NoError(t, repo.UpsertUserWithGrants(t.Context(), userID, "tw@provisioning.test", "First", "Last",
			[]types.Grant{{TenantCode: tenant, RoleCode: role}}, "createuser"))

		var nullOrgCount int64
		require.NoError(t, env.Postgres.Raw(
			"SELECT count(*) FROM public.user_role WHERE user_id = ? AND role_code = ? AND org_code IS NULL",
			userID, role).Scan(&nullOrgCount).Error)
		assert.Equal(t, int64(1), nullOrgCount, "empty orgCode is stored as NULL, not the empty string")
	})
}

// Test_AuthRepository_HasActionInTenant_IgnoresOrgScope pins the rule the batch types that name
// no organization need: holding an org-scoped action ANYWHERE in the tenant is enough. The
// contrast with HasAction's empty-org behaviour (see EmptyOrgMatchesOnlyWildcard above) is the
// whole point, so both are asserted here.
func Test_AuthRepository_HasActionInTenant_IgnoresOrgScope(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewAuthRepository(database.PostgresDB{DB: env.Postgres})
		userID := "6f1e2d3c-4b5a-4098-8765-43210fedcba9"
		t.Cleanup(func() {
			env.Postgres.Exec(`DELETE FROM user_role WHERE user_id = ?`, userID)
			env.Postgres.Exec(`DELETE FROM users WHERE user_id = ?`, userID)
		})
		require.NoError(t, env.Postgres.Exec(`
			INSERT INTO users (user_id, email) VALUES (?, ?)`, userID, userID+"@test.authz").Error)
		require.NoError(t, env.Postgres.Exec(`
			INSERT INTO user_role (user_id, tenant_code, org_code, role_code, granted_by)
			VALUES (?, 'radiant', 'CHOP', 'data_manager', 'seed')`, userID).Error)

		atEmptyOrg, err := repo.HasAction(t.Context(), userID, types.DefaultTenantCode, "", types.ActionIngestData)
		require.NoError(t, err)
		assert.False(t, atEmptyOrg, "an empty org matches only '*' grants — this is the QA bug")

		inTenant, err := repo.HasActionInTenant(t.Context(), userID, types.DefaultTenantCode, types.ActionIngestData)
		require.NoError(t, err)
		assert.True(t, inTenant, "a grant at any org admits the caller when the org is not consulted")
	})
}

func Test_AuthRepository_DiagnosisLabForCases_KeysEachCaseByItsLab(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewAuthRepository(database.PostgresDB{DB: env.Postgres})

		labs, err := repo.DiagnosisLabForCases(t.Context(), "radiant", []int{1, 2})
		assert.NoError(t, err)
		assert.Equal(t, map[int]string{1: "CQGC", 2: "CQGC"}, labs)
	})
}

func Test_AuthRepository_DiagnosisLabForCases_UnknownCaseIsAbsent(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewAuthRepository(database.PostgresDB{DB: env.Postgres})

		labs, err := repo.DiagnosisLabForCases(t.Context(), "radiant", []int{1, 999999})
		assert.NoError(t, err)
		assert.Equal(t, map[int]string{1: "CQGC"}, labs)
	})
}

func Test_AuthRepository_DiagnosisLabForCases_OtherTenantCaseIsAbsent(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewAuthRepository(database.PostgresDB{DB: env.Postgres})

		labs, err := repo.DiagnosisLabForCases(t.Context(), "tenant_b", []int{1})
		assert.NoError(t, err)
		assert.Empty(t, labs)
	})
}

func Test_AuthRepository_DiagnosisLabForCases_NoCasesIsEmpty(t *testing.T) {
	testutils.RunTest(t, testutils.Need{Postgres: testutils.ReadPostgres}, func(t *testing.T, env *testutils.Env) {
		repo := NewAuthRepository(database.PostgresDB{DB: env.Postgres})

		labs, err := repo.DiagnosisLabForCases(t.Context(), "radiant", nil)
		assert.NoError(t, err)
		assert.Empty(t, labs)
	})
}
