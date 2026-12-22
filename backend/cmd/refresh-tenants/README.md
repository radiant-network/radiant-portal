# refresh-tenants

A control-plane CLI that re-applies a tenant's derived Postgres, StarRocks and Ranger
configuration (or every tenant's) after a schema or policy change. Idempotent; touches
**PostgreSQL** (default roles), **StarRocks** (view DDL), and **Ranger** (PII-masking
policies), in that order. It is not part of the request-serving API.

```bash
go run ./cmd/refresh-tenants            # every tenant
go run ./cmd/refresh-tenants -code demo # one tenant
```

## What it refreshes

1. **Default role catalog.** Each tenant gets the default roles (`DefaultRoles` in
   `internal/repository/postgres/tenant.go`) and the actions it lacks, so a new default action
   needs only that change and a run of this command. Add-only: an action the template no
   longer lists is not revoked (that stays a migration), labels are not updated, and a custom
   role (`is_default = false`) with a default code is left unchanged. A tenant that fails does
   not stop the others; the command then exits non-zero before the StarRocks step.
2. **Per-tenant StarRocks views.** A StarRocks view freezes its column list at creation
   time, so a migration that adds, drops, or renames a column on a federated table requires
   the per-tenant views to be recreated. (See [`create-tenant`](../create-tenant) for how
   the views are built — this command re-runs that same view DDL.) Recreating is safe: each
   view is `DROP` + `CREATE`, and a missing tenant database is created on the fly.
3. **Per-tenant gene panel MV.** `<code>_tenant.gene_panel_mv` is created if missing, dropped and
   re-created if its definition changed (its `COMMENT` holds a hash of the DDL), then refreshed
   synchronously from Postgres. It reads `hgnc_id` from `ensembl_gene` in `SHARED_DATABASE` (default
   `radiant`): set it as for the API. Run this once for existing tenants before the gene panel
   filter is exposed: without the MV the filter fails with "unknown table". Only this
   command (and `create-tenant`) does it, never the API startup refresh.
4. **Global Ranger PII-masking policies.** The masking-subject marker role, SELECT on the
   `auth` database + a row-filter per `auth` view, and the `patient` column masks — plus re-nesting each
   tenant role under the marker so its members are masking subjects. These are static
   (independent of tenant count) and idempotently upserted. The per-tenant reconcile also
   upserts `sr_access_<code>_mvs` (SELECT on the tenant's materialized views).

The view refresh also happens **automatically in the API on every startup** (serialized
across replicas by a Postgres advisory lock, fatal on error — see
[`cmd/api/view_refresh.go`](../api/view_refresh.go)).
That path deliberately **excludes the Ranger masking** (no Ranger creds at API runtime), so
this command is the entry point for the masking policies and the break-glass tool for views.

## Configuration

Reads the same environment as the API:

| Vars | System |
|------|--------|
| `DB_HOST` / `DB_PORT` / `DB_NAME` / `DB_USERNAME` / `DB_PASSWORD` / `DB_SSL_MODE` | StarRocks (privileged / `root`) |
| `PGHOST` / `PGPORT` / `PGDATABASE` / `PGUSER` / `PGPASSWORD` / `PGSSLMODE` | PostgreSQL |
| `RANGER_URL` / `RANGER_ADMIN_USER` / `RANGER_ADMIN_PASSWORD` | Ranger (admin) |

Against the local `compose` stack, set `DB_SSL_MODE=skip-verify` (StarRocks runs with
TLS enabled).
