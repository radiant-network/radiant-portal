package client

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// fakeRanger is a minimal stateful stand-in for the Ranger REST API.
type fakeRanger struct {
	mu           sync.Mutex
	roles        map[string]*rangerRole // by name
	ensureStatus int                    // override ensure-user status (0 => 200)
	ensuredUsers []string
	lastPutRole  *rangerRole
	getDelay     time.Duration // between reading a role and answering, to widen a read-modify-write
	events       []string      // role reads and writes, and the fake lock's acquire/release, in order
}

func (f *fakeRanger) record(event string) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.events = append(f.events, event)
}

// fakeRoleLocker is a RoleLocker backed by one in-process mutex per role.
type fakeRoleLocker struct {
	fake  *fakeRanger
	mu    sync.Mutex
	locks map[string]*sync.Mutex
	err   error
}

func (l *fakeRoleLocker) LockRole(_ context.Context, role string) (func(), error) {
	if l.err != nil {
		return nil, l.err
	}
	l.mu.Lock()
	if l.locks == nil {
		l.locks = map[string]*sync.Mutex{}
	}
	m, ok := l.locks[role]
	if !ok {
		m = &sync.Mutex{}
		l.locks[role] = m
	}
	l.mu.Unlock()
	m.Lock()
	l.fake.record("lock " + role)
	return func() {
		l.fake.record("unlock " + role)
		m.Unlock()
	}, nil
}

func newFakeRanger() *fakeRanger {
	return &fakeRanger{roles: map[string]*rangerRole{}}
}

func (f *fakeRanger) server() *httptest.Server {
	mux := http.NewServeMux()

	mux.HandleFunc("/service/xusers/secure/users", func(w http.ResponseWriter, r *http.Request) {
		var u map[string]any
		_ = json.NewDecoder(r.Body).Decode(&u)
		f.ensuredUsers = append(f.ensuredUsers, u["name"].(string))
		if f.ensureStatus != 0 {
			w.WriteHeader(f.ensureStatus)
			return
		}
		w.WriteHeader(http.StatusOK)
	})

	mux.HandleFunc("/service/roles/roles/name/", func(w http.ResponseWriter, r *http.Request) {
		name := strings.TrimPrefix(r.URL.Path, "/service/roles/roles/name/")
		f.mu.Lock()
		role, ok := f.roles[name]
		var snapshot []byte
		if ok {
			snapshot, _ = json.Marshal(role)
			f.events = append(f.events, "GET "+name)
		}
		f.mu.Unlock()
		if !ok {
			w.WriteHeader(http.StatusNotFound)
			return
		}
		time.Sleep(f.getDelay)
		_, _ = w.Write(snapshot)
	})

	mux.HandleFunc("/service/roles/roles/", func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		var role rangerRole
		_ = json.Unmarshal(body, &role)
		f.mu.Lock()
		defer f.mu.Unlock()
		f.lastPutRole = &role
		f.events = append(f.events, "PUT "+role.Name)
		idStr := strings.TrimPrefix(r.URL.Path, "/service/roles/roles/")
		if id, err := strconv.ParseInt(idStr, 10, 64); err == nil {
			for _, existing := range f.roles {
				if existing.ID == id {
					existing.Users = role.Users
					existing.Roles = role.Roles
				}
			}
		}
		w.WriteHeader(http.StatusOK)
	})

	return httptest.NewServer(mux)
}

func (f *fakeRanger) client(url string) *RangerAdminClient {
	return NewRangerAdminClient(RangerConfig{BaseURL: url, AdminUser: "admin", AdminPass: "pw"})
}

func Test_RangerAdminClient_EnsureUser_Creates(t *testing.T) {
	fake := newFakeRanger()
	srv := fake.server()
	defer srv.Close()

	err := fake.client(srv.URL).EnsureUser(context.Background(), "the-sub")

	require.NoError(t, err)
	assert.Equal(t, []string{"the-sub"}, fake.ensuredUsers)
}

func Test_RangerAdminClient_EnsureUser_AlreadyExistsIsNotAnError(t *testing.T) {
	fake := newFakeRanger()
	fake.ensureStatus = http.StatusBadRequest // Ranger returns 400 when the user exists
	srv := fake.server()
	defer srv.Close()

	err := fake.client(srv.URL).EnsureUser(context.Background(), "the-sub")

	assert.NoError(t, err)
}

func Test_RangerAdminClient_EnsureUser_ServerErrorIsReported(t *testing.T) {
	fake := newFakeRanger()
	fake.ensureStatus = http.StatusInternalServerError
	srv := fake.server()
	defer srv.Close()

	err := fake.client(srv.URL).EnsureUser(context.Background(), "the-sub")

	require.Error(t, err)
	assert.Contains(t, err.Error(), "ensure user")
}

func Test_RangerAdminClient_AddUserToRole_AddsNewMember(t *testing.T) {
	fake := newFakeRanger()
	fake.roles["tenant_a_user"] = &rangerRole{ID: 7, Name: "tenant_a_user", Users: []rangerRoleMember{}}
	srv := fake.server()
	defer srv.Close()

	err := fake.client(srv.URL).AddUserToRole(context.Background(), "tenant_a_user", "the-sub")

	require.NoError(t, err)
	require.NotNil(t, fake.lastPutRole)
	assert.Equal(t, []rangerRoleMember{{Name: "the-sub", IsAdmin: false}}, fake.lastPutRole.Users)
}

func Test_RangerAdminClient_AddUserToRole_PreservesExistingMembers(t *testing.T) {
	fake := newFakeRanger()
	fake.roles["tenant_a_user"] = &rangerRole{
		ID: 7, Name: "tenant_a_user",
		Users: []rangerRoleMember{{Name: "wendy-sub"}},
	}
	srv := fake.server()
	defer srv.Close()

	err := fake.client(srv.URL).AddUserToRole(context.Background(), "tenant_a_user", "the-sub")

	require.NoError(t, err)
	require.NotNil(t, fake.lastPutRole)
	names := []string{fake.lastPutRole.Users[0].Name, fake.lastPutRole.Users[1].Name}
	assert.Equal(t, []string{"wendy-sub", "the-sub"}, names, "existing member kept, new one appended")
}

func Test_RangerAdminClient_AddUserToRole_IsIdempotent(t *testing.T) {
	fake := newFakeRanger()
	fake.roles["tenant_a_user"] = &rangerRole{
		ID: 7, Name: "tenant_a_user",
		Users: []rangerRoleMember{{Name: "the-sub"}},
	}
	srv := fake.server()
	defer srv.Close()

	err := fake.client(srv.URL).AddUserToRole(context.Background(), "tenant_a_user", "the-sub")

	require.NoError(t, err)
	assert.Nil(t, fake.lastPutRole, "no PUT when the user is already a member")
}

func Test_RangerAdminClient_AddUserToRole_MissingRoleIsReported(t *testing.T) {
	fake := newFakeRanger()
	srv := fake.server()
	defer srv.Close()

	err := fake.client(srv.URL).AddUserToRole(context.Background(), "no_such_role", "the-sub")

	require.Error(t, err)
	assert.Contains(t, err.Error(), "get role")
}

func Test_RangerAdminClient_RemoveUserFromRole_DropsTheMember(t *testing.T) {
	fake := newFakeRanger()
	fake.roles["tenant_a_user"] = &rangerRole{
		ID: 7, Name: "tenant_a_user",
		Users: []rangerRoleMember{{Name: "the-sub"}},
	}
	srv := fake.server()
	defer srv.Close()

	err := fake.client(srv.URL).RemoveUserFromRole(context.Background(), "tenant_a_user", "the-sub")

	require.NoError(t, err)
	require.NotNil(t, fake.lastPutRole)
	assert.Empty(t, fake.lastPutRole.Users)
}

func Test_RangerAdminClient_RemoveUserFromRole_PreservesTheOtherMembers(t *testing.T) {
	fake := newFakeRanger()
	fake.roles["tenant_a_user"] = &rangerRole{
		ID: 7, Name: "tenant_a_user",
		Users: []rangerRoleMember{{Name: "wendy-sub"}, {Name: "the-sub"}, {Name: "grace-sub"}},
	}
	srv := fake.server()
	defer srv.Close()

	err := fake.client(srv.URL).RemoveUserFromRole(context.Background(), "tenant_a_user", "the-sub")

	require.NoError(t, err)
	require.NotNil(t, fake.lastPutRole)
	assert.Equal(t, []rangerRoleMember{{Name: "wendy-sub"}, {Name: "grace-sub"}}, fake.lastPutRole.Users)
}

func Test_RangerAdminClient_RemoveUserFromRole_IsIdempotent(t *testing.T) {
	fake := newFakeRanger()
	fake.roles["tenant_a_user"] = &rangerRole{
		ID: 7, Name: "tenant_a_user",
		Users: []rangerRoleMember{{Name: "wendy-sub"}},
	}
	srv := fake.server()
	defer srv.Close()

	err := fake.client(srv.URL).RemoveUserFromRole(context.Background(), "tenant_a_user", "the-sub")

	require.NoError(t, err)
	assert.Nil(t, fake.lastPutRole, "no PUT when the user is not a member — a retried revoke must not rewrite the role")
}

func Test_RangerAdminClient_RemoveUserFromRole_MissingRoleIsReported(t *testing.T) {
	fake := newFakeRanger()
	srv := fake.server()
	defer srv.Close()

	err := fake.client(srv.URL).RemoveUserFromRole(context.Background(), "no_such_role", "the-sub")

	require.Error(t, err)
	assert.Contains(t, err.Error(), "no_such_role")
	assert.Nil(t, fake.lastPutRole)
}

func Test_RangerAdminClient_AddRoleToRole_NestsNewChild(t *testing.T) {
	fake := newFakeRanger()
	fake.roles["user_role"] = &rangerRole{ID: 3, Name: "user_role", Roles: []rangerRoleMember{}}
	srv := fake.server()
	defer srv.Close()

	err := fake.client(srv.URL).AddRoleToRole(context.Background(), "user_role", "demo_user")

	require.NoError(t, err)
	require.NotNil(t, fake.lastPutRole)
	assert.Equal(t, []rangerRoleMember{{Name: "demo_user", IsAdmin: false}}, fake.lastPutRole.Roles)
}

func Test_RangerAdminClient_AddRoleToRole_PreservesExistingSubRoles(t *testing.T) {
	fake := newFakeRanger()
	fake.roles["user_role"] = &rangerRole{ID: 3, Name: "user_role", Roles: []rangerRoleMember{{Name: "cbtn_user"}}}
	srv := fake.server()
	defer srv.Close()

	err := fake.client(srv.URL).AddRoleToRole(context.Background(), "user_role", "demo_user")

	require.NoError(t, err)
	require.NotNil(t, fake.lastPutRole)
	names := []string{fake.lastPutRole.Roles[0].Name, fake.lastPutRole.Roles[1].Name}
	assert.Equal(t, []string{"cbtn_user", "demo_user"}, names, "existing sub-role kept, new one appended")
}

func Test_RangerAdminClient_AddRoleToRole_IsIdempotent(t *testing.T) {
	fake := newFakeRanger()
	fake.roles["user_role"] = &rangerRole{ID: 3, Name: "user_role", Roles: []rangerRoleMember{{Name: "demo_user"}}}
	srv := fake.server()
	defer srv.Close()

	err := fake.client(srv.URL).AddRoleToRole(context.Background(), "user_role", "demo_user")

	require.NoError(t, err)
	assert.Nil(t, fake.lastPutRole, "no PUT when the child is already nested")
}

func Test_RangerAdminClient_AddRoleToRole_MissingParentIsReported(t *testing.T) {
	fake := newFakeRanger()
	srv := fake.server()
	defer srv.Close()

	err := fake.client(srv.URL).AddRoleToRole(context.Background(), "no_such_role", "demo_user")

	require.Error(t, err)
	assert.Contains(t, err.Error(), "get role")
}

func Test_RangerAdminClient_RoleEdits_HoldTheRoleLockFromReadToWrite(t *testing.T) {
	edits := map[string]func(c *RangerAdminClient) error{
		"AddUserToRole":      func(c *RangerAdminClient) error { return c.AddUserToRole(context.Background(), "r", "new-sub") },
		"RemoveUserFromRole": func(c *RangerAdminClient) error { return c.RemoveUserFromRole(context.Background(), "r", "old-sub") },
		"AddRoleToRole":      func(c *RangerAdminClient) error { return c.AddRoleToRole(context.Background(), "r", "child") },
	}
	for name, edit := range edits {
		fake := newFakeRanger()
		fake.roles["r"] = &rangerRole{ID: 1, Name: "r", Users: []rangerRoleMember{{Name: "old-sub"}}}
		srv := fake.server()

		err := edit(fake.client(srv.URL).WithRoleLocker(&fakeRoleLocker{fake: fake}))

		srv.Close()
		require.NoError(t, err, name)
		assert.Equal(t, []string{"lock r", "GET r", "PUT r", "unlock r"}, fake.events, name)
	}
}

// Without the lock, both edits read {old-sub} and the last write wins: old-sub comes back, or new-sub is lost.
func Test_RangerAdminClient_ConcurrentRemoveAndAdd_KeepsBothChanges(t *testing.T) {
	fake := newFakeRanger()
	fake.roles["r"] = &rangerRole{ID: 1, Name: "r", Users: []rangerRoleMember{{Name: "old-sub"}}}
	fake.getDelay = 50 * time.Millisecond
	srv := fake.server()
	defer srv.Close()
	c := fake.client(srv.URL).WithRoleLocker(&fakeRoleLocker{fake: fake})

	var wg sync.WaitGroup
	errs := make([]error, 2)
	wg.Add(2)
	go func() { defer wg.Done(); errs[0] = c.RemoveUserFromRole(context.Background(), "r", "old-sub") }()
	go func() { defer wg.Done(); errs[1] = c.AddUserToRole(context.Background(), "r", "new-sub") }()
	wg.Wait()

	require.NoError(t, errs[0])
	require.NoError(t, errs[1])
	assert.Equal(t, []rangerRoleMember{{Name: "new-sub"}}, fake.roles["r"].Users)
}

func Test_RangerAdminClient_RoleLockError_StopsBeforeRanger(t *testing.T) {
	fake := newFakeRanger()
	fake.roles["r"] = &rangerRole{ID: 1, Name: "r"}
	srv := fake.server()
	defer srv.Close()
	c := fake.client(srv.URL).WithRoleLocker(&fakeRoleLocker{fake: fake, err: errors.New("postgres down")})

	err := c.AddUserToRole(context.Background(), "r", "new-sub")

	assert.EqualError(t, err, `lock role "r": postgres down`)
	assert.Empty(t, fake.events)
}
