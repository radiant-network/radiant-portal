package service

import (
	"context"
	"errors"
	"testing"

	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// maskingRecorder captures the masking bootstrap calls with their arguments.
type maskingRecorder struct {
	roles            []string
	accessNames      []string
	accessTables     map[string][]string // policy name -> tables
	viewNames        []string
	viewDBs          map[string][]string // policy name -> databases
	viewObjects      map[string][]string // policy name -> views
	viewRoles        map[string][]string // policy name -> roles
	rowFilters       map[string]string   // policy name -> filterExpr
	masks            map[string][]string // policy name -> columns
	maskExprs        map[string]string   // policy name -> mask expr
	nested           []string            // "parent/child" from AddRoleToRole
	failAtMask       string
	mvNames          []string
	mvDBs            map[string][]string // policy name -> databases
	mvObjects        map[string][]string // policy name -> materialized views
	failAtViewPolicy string              // EnsureViewAccessPolicy returns an error for this policy name
	failAtMVPolicy   string              // EnsureMaterializedViewAccessPolicy returns an error for this policy name
	failRole         string              // EnsureRole returns an error for this role name
}

func newMaskingRecorder() *maskingRecorder {
	return &maskingRecorder{accessTables: map[string][]string{}, viewDBs: map[string][]string{}, viewObjects: map[string][]string{}, viewRoles: map[string][]string{}, mvDBs: map[string][]string{}, mvObjects: map[string][]string{}, rowFilters: map[string]string{}, masks: map[string][]string{}, maskExprs: map[string]string{}}
}

func (m *maskingRecorder) EnsureRole(ctx context.Context, name string) error {
	m.roles = append(m.roles, name)
	if m.failRole == name {
		return errors.New("boom")
	}
	return nil
}
func (m *maskingRecorder) EnsureAccessPolicy(ctx context.Context, name string, databases, tables, roles []string) error {
	m.accessNames = append(m.accessNames, name)
	m.accessTables[name] = tables
	return nil
}
func (m *maskingRecorder) EnsureViewAccessPolicy(ctx context.Context, name string, databases, views, roles []string) error {
	if m.failAtViewPolicy == name {
		return errors.New("boom")
	}
	m.viewNames = append(m.viewNames, name)
	m.viewDBs[name] = databases
	m.viewObjects[name] = views
	m.viewRoles[name] = roles
	return nil
}
func (m *maskingRecorder) EnsureMaterializedViewAccessPolicy(ctx context.Context, name string, databases, mvs, roles []string) error {
	if m.failAtMVPolicy == name {
		return errors.New("boom")
	}
	m.mvNames = append(m.mvNames, name)
	m.mvDBs[name] = databases
	m.mvObjects[name] = mvs
	return nil
}
func (m *maskingRecorder) EnsureRowFilterPolicy(ctx context.Context, name, database, table, filterExpr string, roles []string) error {
	m.rowFilters[name] = filterExpr
	return nil
}
func (m *maskingRecorder) EnsureMaskPolicy(ctx context.Context, name string, databases []string, table string, columns []string, maskExpr string, roles []string) error {
	if m.failAtMask == name {
		return errors.New("boom")
	}
	m.masks[name] = columns
	m.maskExprs[name] = maskExpr
	return nil
}
func (m *maskingRecorder) AddRoleToRole(ctx context.Context, parent, child string) error {
	m.nested = append(m.nested, parent+"/"+child)
	return nil
}

func Test_BootstrapMaskingPolicies_CreatesMarkerRoleAuthGrantRowFilterAndMasks(t *testing.T) {
	m := newMaskingRecorder()

	require.NoError(t, BootstrapMaskingPolicies(context.Background(), m))

	assert.Equal(t, []string{RangerMaskingRole}, m.roles, "the masking-subject marker role is ensured")
	assert.Equal(t, []string{authAccessPolicy, sharedAccessPolicy}, m.accessNames, "SELECT on the auth views + the shared base DB is granted")
	assert.Equal(t, []string{authAllObjects}, m.accessTables[authAccessPolicy],
		"the whole auth database is granted, so a new auth view can't fail every patient read by being left out of the policy")
	assert.Equal(t, "user_id = "+currentUserLogin, m.rowFilters[authRowFilterPolicy], "row-filter keys pii_grant on the caller's sub")
	assert.Equal(t, "user_id = "+currentUserLogin, m.rowFilters[authLabPatientRowFilterPol],
		"pii_lab_patient is filtered explicitly, not by assuming the filter propagates through pii_grant")
	assert.Equal(t, []string{"submitter_patient_id", "first_name", "last_name", "jhn"}, m.masks[maskRedactPolicy])
	assert.Equal(t, []string{"date_of_birth"}, m.masks[maskDobPolicy])
	assert.Contains(t, m.maskExprs[maskRedactPolicy], "can_read_pii", "mask branches on the can_read_pii flag")
}

func Test_BootstrapMaskingPolicies_WrapsFailureWithPolicyName(t *testing.T) {
	m := newMaskingRecorder()
	m.failAtMask = maskDobPolicy

	err := BootstrapMaskingPolicies(context.Background(), m)

	require.Error(t, err)
	assert.Contains(t, err.Error(), maskDobPolicy)
}

func Test_RefreshMaskingPolicies_BootstrapsThenReconcilesEveryTenant(t *testing.T) {
	m := newMaskingRecorder()

	require.NoError(t, RefreshMaskingPolicies(context.Background(), m, []string{"cbtn", "udp"}))

	// Bootstrap ensures the marker role once, then each tenant's role is ensured before
	// nesting — this is the self-heal: a tenant whose role never existed gets created.
	assert.Equal(t, []string{RangerMaskingRole, "cbtn_user", "udp_user"}, m.roles)
	assert.Equal(t, []string{
		RangerMaskingRole + "/cbtn_user",
		RangerMaskingRole + "/udp_user",
	}, m.nested, "each tenant role nested under the marker")
}

func Test_RefreshMaskingPolicies_ContinuesPastAFailingTenant(t *testing.T) {
	m := newMaskingRecorder()
	m.failRole = "cbtn_user" // cbtn's per-tenant reconcile fails at EnsureRole

	err := RefreshMaskingPolicies(context.Background(), m, []string{"cbtn", "udp"})

	require.Error(t, err)
	assert.Contains(t, err.Error(), "cbtn_user")
	assert.Equal(t, []string{RangerMaskingRole + "/udp_user"}, m.nested,
		"udp still reconciled despite cbtn failing")
}

func Test_BootstrapMaskingPolicies_GrantsSelectOnTheAuthViews(t *testing.T) {
	m := newMaskingRecorder()

	require.NoError(t, BootstrapMaskingPolicies(context.Background(), m))

	assert.Equal(t, []string{authViewAccessPolicy, gnomadLegacyViewAccessPolicy}, m.viewNames,
		"pii_grant/pii_lab_patient are views: the auth table policy does not reach them")
	assert.Equal(t, []string{authGrantDatabase}, m.viewDBs[authViewAccessPolicy])
}

func Test_BootstrapMaskingPolicies_GrantsSelectOnlyOnTheGnomadLegacyViewOfTheSharedDatabase(t *testing.T) {
	m := newMaskingRecorder()

	require.NoError(t, BootstrapMaskingPolicies(context.Background(), m))

	assert.Equal(t, []string{types.SharedDatabase}, m.viewDBs[gnomadLegacyViewAccessPolicy])
	assert.Equal(t, []string{"gnomad_genomes_v3"}, m.viewObjects[gnomadLegacyViewAccessPolicy],
		"never *: the other views of the shared database read the clinical catalog of every tenant")
	assert.Equal(t, []string{RangerMaskingRole}, m.viewRoles[gnomadLegacyViewAccessPolicy], "same roles as sr_access_shared")
}

func Test_EnsureTenantRangerConfig_GrantsSelectOnTenantTablesAndViews(t *testing.T) {
	m := newMaskingRecorder()

	require.NoError(t, EnsureTenantRangerConfig(context.Background(), m, "cbtn"))

	assert.Equal(t, []string{TenantAccessPolicy("cbtn")}, m.accessNames,
		"the table policy covers the tenant's base tables (snv__variant, …)")
	assert.Equal(t, []string{TenantViewAccessPolicy("cbtn")}, m.viewNames,
		"every object in types.ViewTables is a view and needs its own policy")
	assert.Equal(t, []string{"cbtn_tenant"}, m.viewDBs[TenantViewAccessPolicy("cbtn")])
}

func Test_EnsureTenantRangerConfig_WrapsViewPolicyFailureWithPolicyName(t *testing.T) {
	m := newMaskingRecorder()
	m.failAtViewPolicy = TenantViewAccessPolicy("cbtn")

	err := EnsureTenantRangerConfig(context.Background(), m, "cbtn")

	require.Error(t, err)
	assert.Contains(t, err.Error(), TenantViewAccessPolicy("cbtn"))
	assert.Empty(t, m.nested, "a failed view grant must not leave the role nested as if access were complete")
}

func Test_EnsureTenantRangerConfig_GrantsSelectOnTenantMaterializedViews(t *testing.T) {
	m := newMaskingRecorder()

	require.NoError(t, EnsureTenantRangerConfig(context.Background(), m, "cbtn"))

	assert.Equal(t, []string{TenantMaterializedViewAccessPolicy("cbtn")}, m.mvNames,
		"materialized views need their own policy: the table and view policies do not reach them")
	assert.Equal(t, []string{"cbtn_tenant"}, m.mvDBs[TenantMaterializedViewAccessPolicy("cbtn")])
	assert.Equal(t, []string{"*"}, m.mvObjects[TenantMaterializedViewAccessPolicy("cbtn")])
}

func Test_EnsureTenantRangerConfig_WrapsMaterializedViewPolicyFailureWithPolicyName(t *testing.T) {
	m := newMaskingRecorder()
	m.failAtMVPolicy = TenantMaterializedViewAccessPolicy("cbtn")

	err := EnsureTenantRangerConfig(context.Background(), m, "cbtn")

	require.Error(t, err)
	assert.Contains(t, err.Error(), TenantMaterializedViewAccessPolicy("cbtn"))
	assert.Empty(t, m.nested, "a failed MV grant must not leave the role nested as if access were complete")
}
