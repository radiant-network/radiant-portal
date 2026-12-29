# Backend - Claude Code Guide

## Overview

Go backend for the Radiant Portal — a medical/genomic data platform. Exposes a REST API and an async batch-processing worker. Go 1.27.

## Architecture

### Dual-database design
- **StarRocks** (MySQL-compatible, port 9030): analytical/genomic data — cases, variants (germline SNV/CNV), genes, gene panels, documents, Exomiser, ClinVar.
- **PostgreSQL** (port 5432): operational/clinical data — batches, patients, samples, sequencing experiments, interpretations, user preferences, saved filters, tasks, value sets.

### Package layout
```
cmd/
  api/         - API server entry point, router setup, integration tests
  worker/      - Batch validation worker, validation logic per entity type
  mysql-proxy/   - Loopback sidecar: Go/GORM clients log in to StarRocks as a JWT user
  mysql-gateway/ - Human-facing endpoint: any MySQL client logs in with a Keycloak
                   username + password (TLS required); it does the token exchange
  radiant-client/ - End-user CLI (cobra): `configure` + `download -m manifest.tsv`, Keycloak
                   device flow, presigned URL downloads. Released as standalone binaries
                   (test-and-release-cli.yml), not part of any docker image
internal/
  cli/         - radiant-client packages (config, keycloak device flow, api client, manifest,
                 pool, download, diskspace, prompt, style). MUST NOT import internal/types,
                 internal/utils or internal/client: they pull gorm/gin/aws into the binary.
                 The /config JSON shape is duplicated in cli/config and pinned by
                 Test_ClientConfig_MatchesCLIContract
  authorization/ - Keycloak authorization (RBAC middleware)
  mysqlproxy/  - MySQL wire-protocol translation shared by cmd/mysql-proxy and
                 cmd/mysql-gateway; the Authenticator seam is the only difference
  batchval/    - Batch validation context, caching, record validation
  bigwig/      - Minimal bigWig reader (chromosomes, full-resolution intervals, by region; no zoom
                 levels); reads only the blocks a query needs, so it works over S3 ranged reads
  cnvprofile/  - CNV profile tracks from the DRAGEN CNV files (tn.bw copy ratio, baf.bw, roh.bed) of
                 the variant calling task behind the CNVs, served by GET
                 .../germline/cnv/{case}/{seq}/{task}/profile: an exome reads the files whole (64 MB cap);
                 a genome gets a sampled overview, read by S3 ranges and cached in memory (LRU, 30 min),
                 and .../profile/region serves every point of up to 10 Mb
  client/      - External clients (PubMed, Keycloak admin, Ranger admin)
  database/    - DB connection setup (postgres.go, starrocks.go)
  provisioning/- Wires service.AdminDeps from env config; shared by cmd/api and cmd/create-user
  repository/  - Data access layer, split by DB target into postgres/ and starrocks/ subpackages
  server/      - HTTP handlers grouped by resource; middlewares
  service/     - Cross-system orchestration (user provisioning, tenant setup, Ranger policies)
  report/      - Transcript report (RAD-41): builds the tenant-independent TranscriptReport object of
                 N loci from the StarRocks report repository and the Postgres interpretations (rows rule:
                 MANE Select transcripts plus any interpreted one, RefSeq shown through the MANE pair, a
                 locus with neither gets no row), never served raw: the object is the template input only.
                 Somatic twin (`BuildSomatic`): tumor reads, normal sequencing, the COSMIC columns of the
                 variant (`cmc_*` of `snv__variant`, the id parsed out of `cmc_mutation_url` until the
                 ETL carries it), somatic interpretation. Excel engine:
                 per-tenant xlsx templates loaded at boot (`REPORT_TEMPLATE_DIR`, see the config table),
                 rendered with excelize (`Templates.Render`) and served by
                 GET .../{germline|somatic}/snv/{case}/{seq}/{task}/reports/transcripts?locus_ids=
  notification/- Lab manifest emails: per-tenant templates (manifest_<tenant>.tmpl, subject + HTML body),
                 TSV manifest writer (header = internal/cli/manifest columns, pinned by a contract
                 test), SMTP mailer (go-mail) and the Notify service behind /case_groups/{name}/notify
  types/       - Domain models, filters, facets, OpenAPI annotations
  utils/       - Auth, S3, mappers, env helpers, collection utilities
scripts/
  init-sql/migrations/ - PostgreSQL migrations (golang-migrate)
test/testutils/        - Shared test infrastructure (containers, fixtures, JWT, mocks)
```

### Repository layer (split by database target)

`internal/repository/` is split so a repository's target database is explicit and enforced at compile time:

- `postgres/` — repositories owning PostgreSQL data; constructors take `database.PostgresDB`.
- `starrocks/` — repositories reading StarRocks (federation / per-tenant views); constructors take `database.StarrocksDB`.

`database.PostgresDB` / `database.StarrocksDB` (in `internal/database/`) are named `*gorm.DB` wrappers — passing the wrong connection to a constructor is a compile error, not a runtime SQL failure.

Repositories whose data lives in both places are split into two types by role: e.g. `postgres.CasesRepository` (writes/CRUD) and `starrocks.CasesRepository` (search/reads); likewise for `documents` and `sequencing_experiment`. The API builds the StarRocks read variants; the worker/batchval build the PostgreSQL write variants — each side constructs only the variant it needs.

Shared JOIN SQL lives once in `internal/utils/joins` as methods on a `Joiner`; a repo picks `joins.Starrocks()` (resolves table names via `TenantQualifiedName` — federation / tenant views) or `joins.Postgres()` (`.Name`) in its constructor.

## Key Frameworks & Libraries
- **Gin** v1.10 — HTTP router/framework
- **GORM** v1.25 — ORM (MySQL driver for StarRocks, postgres driver for PG)
- **gin-keycloak** — Keycloak RBAC middleware
- **golang-jwt/jwt/v5** — JWT parsing
- **aws-sdk-go** + **minio-go** — S3/MinIO file storage
- **golang-migrate** — DB migrations
- **swaggo/swag v2** — OpenAPI 3.1 generation
- **testify** + **testcontainers-go** — Testing

## Common Commands

```bash
make install       # go mod tidy
make build         # Build API binary → bin/api/
make build-worker  # Build worker binary → bin/worker/
make build-cli     # Build radiant-client → bin/radiant-client/ (version from git describe)
make build-cli-all # Cross-compile radiant-client for linux/darwin/windows → dist/
make test-cli      # radiant-client tests only (cmd/radiant-client + internal/cli)
make run           # Run API server (port 8090)
make run-worker    # Run worker
make watch         # Live reload (air)
make docker-run    # docker compose up (all dependencies)
make docker-down   # docker compose down
make test          # Unit + integration tests
make itest         # Integration tests only (repository layer)
make fmt           # Format code (gofmt -w .)
make lint          # Run golangci-lint (same config/linters as CI)
make doc           # Generate OpenAPI v3.1 spec
make clean         # Remove binaries
make migrate       # Create new migration file
```

### Local stack data

`make docker-run` seeds a single data tenant, `cbtn`, from `scripts/seed/` (see its README):
- fake PCX 3.0 patients built from de-identified CSVs
- their portal patients, cases, occurrences and interpretations

The stack runs the multi-tenant layout, as QA does:
- Shared tables live in `radiant`, `PerTenant` tables in `cbtn_tenant`.
- `pg-migrate` and `pg-seed` run before the API.
- `provision` runs `create-tenant`, `refresh-tenants` and `create-user` with the toolbox image, as in QA.
- Reads go through `mysql-proxy` as the user, so Ranger and PHI masking apply locally.
- `scripts/seed/verify_phi.py` checks the PHI matrix per demo user.

`scripts/seed/README.md` has the recipe to add a fake tenant to an environment that already holds data (QA's `cbtn` was seeded this way). `build_seed.py --env qa` leaves the shared `radiant` database alone, except staging rows for its own cases:
- `--loci` takes the variants from an export of an existing tenant, so the environment's own annotations apply.
- `--like-tenant` copies that tenant's tables, so they get the pipeline's layout.

Things to know when changing the seed:
- `sql/starrocks_schema.sql` is the local stack's DDL, kept in sync with `test/data/sql`. It differs slightly from the pipeline's (`radiant-portal-pipeline`, `radiant/dags/sql/radiant/init`), for example the pipeline's `phased` is `NOT NULL` and it has extra `snv__variant` columns. Every column the seed inserts must exist there.
- The seed adds `[SHUFFLE]` to the JDBC patient join of the upstream PCX views when it renders them. StarRocks 4.0.16 fails with "slot_id not found" when it broadcasts that JDBC table against a `regexp_replace` join key; QA hits it.

Keycloak realm `radiant` (`scripts/init-keycloak/radiant.json`) holds the demo users (`cbtn-admin`, `cbtn-phi-chop`, `cbtn-phi-sch`, `cbtn-lab`, `cbtn-nophi`; password = username).

## API Server

**Entry point:** `cmd/api/main.go`

At each startup, before serving, the API recreates every tenant's StarRocks views (`cmd/api/view_refresh.go`: advisory-locked across replicas, fatal on error) and drops those named in `types.RemovedViewTables`: add a `ViewTables` entry there when its table is renamed or dropped. With the startup migrations, this means a local API must never point at QA or PRD databases: it would change them. Tenant *creation* stays in `cmd/create-tenant`.

Route groups:
- `GET /status` — health check (public, no auth): DB connections plus `notification_templates` and `report_templates` (`ok` / `warning` / `error`, the template load outcome; always HTTP 200)
- `GET /config` — public client configuration for CLI tools (Keycloak device-flow settings, no secret); handler `internal/server/handlers_config.go`
- `/cases`, `/documents`, `/genes`, `/hpo`, `/igv`, `/interpretations`, `/mondo`, `/occurrences`, `/sequencing`, `/users`, `/variants` — protected by JWT auth middleware
- `GET /{tenant}/occurrences/{germline|somatic}/snv/{case_id}/{seq_id}/{task_id}/reports/transcripts?locus_ids=a,b,c` (`can_search_case`) — the transcript report workbook (xlsx) of 1 to 100 loci (`internal/report` builds the object, the tenant's `transcripts_<kind>` template is filled per locus; the somatic `seq_id` is the tumor sequencing), one sheet per locus named after the hgvsg, `Content-Disposition` file name `<MRN>_<case id>_<UTC timestamp>.xlsx` (empty or masked MRN dropped). 400 outside the cap or on a malformed id, 404 when the task is not of that case or any locus is not an occurrence of it, 503 when the tenant has no template loaded (the explicit error the frontend turns into a toast). PubMed citations the client cannot resolve render empty (the report must not fail on PubMed), unlike the interpretation endpoints which fail the read
- `/batches`, `/patients/batch`, `/samples/batch`, `/sequencing/batch`, `/cases/batch` — additionally require the `can_ingest_data` action
- `GET /patients/lookup?organization_code=&submitter_patient_id=` — the patient (or `null`) read from the tenant `patient` view, gated by `can_read_pii` at the `organization_code` of the query (`OrgFromPatientLookupQuery`); `RequirePatientLookupParams` answers 400 to a missing parameter before that gate, which would answer 403. Registered whatever `PATIENT_VIEW_ENABLED` is
- `/patients/search`, `/patients/autocomplete`, `/patients/filters`, `/patients/{patient_key}` and its tabs `/treatments`, `/laboratory`, `/imaging`, `/genomics`, `/external_records`, `/trial_eligibilities`, `/tumor_board` (plus `/processing_report/download_url`, `/tumor_board/deck/download_url` and `/tumor_board/sessions/{session_id}/download_url`, presigned S3 URLs of PHI files: gated by `can_read_pii` (not `can_search_case`) at the patient's organization through `OrgFromPatientKeyParam`, which reads it from `v_pcx_30_patient_key`, and 404 unless the secured view shows the URL to the caller) — PCX 3.0 patient view (`can_search_case`), registered only when `PATIENT_VIEW_ENABLED` is on; they read the secured `v_pcx_30_*` views, whose PHI rule is the portal's `can_read_pii`. Each secured view re-runs its grant lookups on every read, and the list view joins eight of them, so the page is split per tab and never reads the list view: each patient page endpoint resolves the key through `v_pcx_30_patient_key`, then reads its views concurrently (errgroup; the per-request user pool allows 4 connections). The entity endpoint re-derives the header's diagnosis from the events as the list view does (`pcxInitialEvent`), and the overview shows the first initial event of `events`, so a change to that rule in `v_pcx_30_patient_list` must be mirrored in `pcxInitialEvent` and in the order of `pcxEvents`
- `/case_groups` — named sets of cases (one per pipeline run, the unit laboratories get notified about); `POST` creates or overwrites by name (`can_ingest_data`, checked in-tenant like the batches), `GET /{name}` reads (`can_search_case`, so the portal can turn a group into a case filter; the response carries `created_on`, kept across overwrites), `POST /{name}/notify` (`can_ingest_data`, no body) emails each diagnosis laboratory of the group its TSV manifest of output documents (index files included, the QC metrics.json left out): recipients from `organization.notification_emails`, subject/body from the tenant template, SMTP via `SMTP_*`. Stateless (a retry re-sends); 200 carries one report per lab (`sent` / `skipped_no_contact` / `skipped_no_documents` / `failed`) with the template context; 500 before any send when the tenant has no template or the settings are invalid. Documents are read Postgres-side along the same join path as the StarRocks document search (`CaseGroupsRepository.ListDocuments`); the API imports `internal/cli/manifest` for the column names, never the reverse. Tables `case_group` (header, `UNIQUE (tenant_code, name)`, integer id only keys the membership) and `case_group_case` (junction, cascade on group or case delete), both in `types.ViewTables` so StarRocks reads them. `POST /cases/search` filters on `case_group` (one or more names) like any other `CasesFields` entry: `prepareQuery` joins the two tables on demand, and list and count go DISTINCT because a case can belong to several groups; an unknown name simply matches nothing.
- **Case search filter on a many-to-many relation: join or case semi-join.** `case_group` (above) and `sequencing_experiment_id` join the rows and go `DISTINCT`: right for `in`, but `not-in` keeps a case through any other row. A **case semi-join field** (`types.Table.CaseSemiJoin`, e.g. `run_name` over every member's sequencings, `assignee_id` over `case_assignment`, where a case nobody is assigned to matches `types.NotAssignedValue`, the frontend's `not-assign`) joins nothing: `CasesRepository.prepareQuery` gives its `(case_id, column)` rows by table alias (`types.CaseSemiJoinRows`, the SQL from a `Joiner` method returning a string, such as `CaseMemberRuns`) to `utils.AddWhereWithCaseSearchSQL`, and `FilterNode.ToSQL(overrideTableAliases, semiJoinRows, computedColumns)` writes `c.id [NOT] IN (SELECT case_id FROM (<rows>) <alias> WHERE <condition>)`. Use it when `not-in` must exclude a case through any of its rows, or to avoid an aggregate over every case of the tenant. Rules:
  - Case-only: the rows hold `case_id` and the condition is on `c.id`.
  - Only `in`, `not-in` and single-value `contains` are accepted; anything else or an empty value list is refused when the criteria are read (400).
  - Plain `utils.AddWhere` (no rows) fails the query with an explicit error if such a field is filtered. A field list other than `CasesFields` must leave these fields out (`withoutCaseSearchOnlyFields`, as `VariantInterpretedCasesFields`); `Test_QueryConfigs_OnlyCasesHaveCaseSearchOnlyFields` guards it.
- **Case search filter or sort on a computed value** (e.g. `case_type`, the list's `Type` column): `CasesRepository` gives its SQL by field alias (`types.CaseComputedColumns`) to `utils.AddWhereWithCaseSearchSQL`, and its select alias to `utils.AddSortWithCaseSearchSQL` (a case group filter makes the list `DISTINCT`, whose `ORDER BY` must name a selected column); both write it in place of `<alias>.<name>`. The column selects the same expression, over joins the query already has, rather than a derived table that reads the tables again. Same field-list rule as the semi-join fields.
- **Integer values grouped into labels, on any field list** (e.g. CNV `cn`: `0`…`3`, `4+`): set `types.Field.Buckets`. The aggregation counts by label (`Field.BucketSQL`), `in` / `not-in` read a label as its range (`ComparisonNode.bucketsToSQL`), and the facet dictionary lists `BucketLabels()`. The computed columns above stay for the case search.
- **Case autocomplete contract** (`GET /{tenant}/cases/autocomplete`, `CasesRepository.SearchById`): the `type` of each result is the case search field the frontend filters on when the suggestion is picked; it is sent back unchanged as the `search_criteria` field. Every branch of the `UNION` returns a fixed field alias (`case_id`, `patient_id`, `submitter_patient_id`, `proband_submitter_sample_ids`, `run_name`; no `sequencing_experiment_id` since RAD-324, it stays a search field only), never a data value: typing patient ids with their `submitter_patient_id_type` made the pick filter on an unknown field (RAD-329). Order: exact matches first, then the types interleaved by rank within their type, then value.

Middleware stack (in order): request id → structured request logging (slog) → metrics → gzip → Keycloak logger → CORS → Keycloak authentication → locale → recovery.

**Localized labels:** `Locale` (private routes) binds `fr` or `en` (default) from `Accept-Language` to the context. A label read from a table with a `name_fr` column goes through `types.LocalizedName(ctx, alias)`, never `name_en` directly.

Logging uses stdlib `log/slog` with JSON output (see `internal/observability`). The `RequestID` middleware assigns each request a correlation id (reusing an inbound `X-Request-ID` or minting a UUID), echoes it on the response, and threads it through the request context so every `slog.*Context` line carries `request_id`. `HandleError` returns that same id as `X-Correlation-ID`. Prometheus metrics are exposed at public `GET /metrics`.

## Authorization

Keycloak is the sole authentication provider: JWT claims (`sub`, `azp`, `resource_access`). Authorization is the tenant/action model below — Keycloak roles no longer gate any route. Batch endpoints are gated by the `can_ingest_data` action.

Auth utilities live in `internal/utils/auth.go` (`KeycloakAuth` interface).

### Multi-tenancy authorization model (`auth_db`)

Authorization is **data**, not a separate service. Migration `000009_init_auth_multi_tenancy.up.sql` adds the model as 8 PostgreSQL tables (in `public`; the ADR's `auth_db.*` is the logical name, federated into StarRocks as `radiant_jdbc.public.*`). Migration `000011_rekey_users_by_user_id.up.sql` then re-keys identity to `user_id` (see below). See `docs/adr/multi-tenancy-security.md` §5.

Identifiers are **varchar `code` natural keys** — no integer surrogate ids — so every reference column is `*_code`. Users are keyed by **`user_id`** (the Keycloak `sub`), which is required and unique; `email` / `first_name` / `last_name` are optional attributes. `user_id` is the same column name used by `saved_filter` / `user_preference` / `user_set` / `occurrence_note`. **Consequence:** a user must exist in Keycloak (have a `sub`) before they can be granted roles — there is no pre-provisioning by email before first login. (Migration 000009 originally keyed users by email; 000011 reversed that.)

| Table | Key | Purpose |
|---|---|---|
| `tenant` | `code` | Tenant catalog (e.g. `radiant`) |
| `organization` | `(code, tenant_code)` | Orgs, each belonging to one tenant (pre-existing table; `id` dropped, `tenant_code` added) |
| `users` | `user_id` | Identity registry, keyed by the Keycloak `sub` (required, unique); `email` / `first_name` / `last_name` are optional attributes |
| `role` | `(tenant_code, code)` | Per-tenant role catalog; `is_default` marks a seeded role, which is locked (no edit, no delete) |
| `action` | `code` | Global action catalog; `scope` ∈ {`org`,`tenant`}; `grantable` = may a custom role map it (false for `can_manage_user` alone) |
| `role_action` | `(tenant_code, role_code, action_code)` | Role → action mapping; FK to `role` `ON DELETE CASCADE` |
| `user_role` | `(user_id, tenant_code, org_code, role_code)` | Single grant table (`user_id` FK → `users`); `org_code` is nullable — `NULL` = not org-scoped (tenant-wide grant), `'*'` = all orgs in tenant, specific code = that org. Uniqueness enforced by two partial indexes (one for non-NULL `org_code`, one for NULL). |

**Access audit log** (migration 000051): triggers copy every change of `users`, `tenant`, `organization`, `role`, `role_action` and `user_role` (cascades and `TRUNCATE` included) into the append-only `auth_audit_log`, in the writer's transaction. The actor and request id come from the transaction settings `app.actor` and `app.request_id` (`set_config(…, true)`); unset, the actor is `db:<session_user>`. **Every Go write to an access table runs inside `auditedTransaction`** (`repository/postgres/audit.go`), which copies them from the context: the actor set by `types.ContextWithActor` (`user:<sub>` by `RequireTenantAccess`, `cmd:<binary>` by `create-user`, `create-tenant` and `refresh-tenants`) and the request id of the `RequestID` middleware. A write outside it is logged as `db:<session_user>`; `Test_AuditedWrites_EveryAccessWriteRecordsTheActorAndRequestID` covers each write method. The log is kept forever, so it holds no name and no email: a `users` copy is its `user_id` alone, and an `organization` copy leaves out `notification_emails`.

The org-linked clinical tables (`cases`, `patient`, `sample`, `sequencing_experiment`) reference `organization(code, tenant_code)` via compound FKs; StarRocks federation joins are `ON x.<>_code = org.code AND x.tenant_code = org.tenant_code`.

The remaining tenant-scoped tables carry `tenant_code varchar(50) NOT NULL` with an FK to `tenant(code)` (added by migration `000013_tenant_scope_clinical_tables.up.sql`): `document`, `family`, `family_history`, `obs_categorical`, `obs_string`, `occurrence_note`, `occurrence_flag`, `study` (a case may have none), `task`, `batch`, `interpretation_germline`/`interpretation_somatic` (+ their `_history` twins — column-only, no FK; `tp_history_func` copies positionally via `$5.*`, so the column is appended last), plus the tenant-owned catalogs `analysis_catalog` and `panel` (plain column — their PK stays the integer `id`, so inbound FKs are untouched; their `UNIQUE(code)` widens to `UNIQUE(code, tenant_code)`) and `user_set` (holds tenant entity IDs). Migration `000020_add_fetus.up.sql` adds `fetus` to this list with the same `tenant_code` + FK + index pattern — the prenatal case's clinical subject, modeled as tissue of its mother (the case's proband) with no administrative identity of its own; see `project-tasks/radiant-migration/foetus-analysis.md` in the parent clin-localstack repo.

**Not** tenant-scoped (deployment-wide "instance" data): the 24 enum/reference dictionaries (`sex`, `status`, `sample_type`, `priority`, …); `saved_filter` + `user_preference` (`saved_filter` queries are tenant-agnostic); all pure junctions (`case_has_sequencing_experiment`, `task_context`, `task_has_document`, `user_set_*`), the versions of a panel (`panel_version`, `panel_version_gene`, scoped through `panel`); and the identity/global auth tables (`tenant`, `users`, `action`).

**No DB default — writes derive `tenant_code` from the active tenant.** 000013 deliberately omits a column `DEFAULT` (a default would silently route writes to one tenant). Existing rows are backfilled with an explicit `UPDATE … SET tenant_code = 'radiant'`. Writes resolve the tenant from the request:
- **API handlers** read the active tenant from the `/:tenant` path via `GetTenant(c)` (stored by `RequireTenantAccess`) and set it on the record — interpretations through `fillInterpretationCommonWithContext`, occurrence notes/flags in the handler, and the batch handlers pass it to `CreateBatch(tenantCode, …)`.
- **The worker** reads `tenant_code` from the batch it is processing (`ClaimNextBatch` returns it) and attaches every record it persists to that tenant (`StorageContext.TenantCode` / the per-entity `insert*Records` helpers in `cmd/worker`). A batch is stamped with the submitter's tenant at creation, so worker-persisted cases/patients/samples/etc. inherit it.

**Worker reads are scoped by an explicit `tenantCode` argument, not by `WithTenant(ctx)`.** The batch *endpoint* is tenant-scoped, but the batch *processing* is not the same request: `POST /:tenant/…/batch` only stamps `batch.tenant_code` and returns, and `cmd/worker` picks the row up later, in a different process. That process has no HTTP request and no middleware, so nothing ever calls `types.ContextWithTenant`, and `ClaimNextBatch` claims the oldest `PENDING` row of *any* tenant. The tenant is therefore data on the claimed batch (`batch.TenantCode`), not context state — `types.TenantFromContext` returns not-ok and `postgres.WithTenant` is a no-op throughout the worker. Every repository method the batch path resolves a **natural key** with therefore takes `tenantCode` and puts `tenant_code = ?` in its `WHERE` — patient, fetus, sample, sequencing experiment, organization, study, analysis catalog, case (by `submitter_case_id`, unique per tenant whatever the study) and document — as do the `Update*` methods that match on the same keys. `task_has_document` is an instance table, so it scopes by joining `task.tenant_code`. None of these keys is unique across tenants; an unscoped lookup resolves, and sometimes writes, another tenant's row. Lookups by internal id (`GetSampleById`, `GetFetusById`, …) need no tenant — the id was already resolved within one. `batchval.BatchValidationCache` keys every natural-key map by tenant for the same reason. **A new natural-key lookup on the batch path must take `tenantCode`**; see the `*_OtherTenantRow_NotReturned` / `*_TenantIsolation_*` tests for the shape of the regression guard. Two batches can pass the same "does it exist" check at once, so `sample`, `sequencing_experiment` (lab + aliquot) and `document` (URL) carry a unique index on the key the worker checks: the repository maps its violation to `types.ErrRecordExists`, and the insert loop to a `batchval.DuplicateRecordError`, which `ProcessUnexpectedError` reports instead of `GLOBAL-000`.

`types.DefaultTenantCode` ("radiant") remains the seed/launch tenant (migration backfill + the value test fixtures use); it is no longer a write-time fallback. Test seed fixtures and inline test inserts list `tenant_code` explicitly — there is no test-only default. Handler unit/integration tests that register `/:tenant` routes directly use a `tenantRouter()` helper that mirrors `RequireTenantAccess`'s context write.

**Seeded** (idempotent, `ON CONFLICT DO NOTHING`): the `radiant` default tenant + 15 actions (`can_read_pii`, `can_interpret_variant`, `can_comment_variant`, `can_flag_variant`, `can_download_file`, `can_ingest_data`, `can_search_case`, `can_view_kb`, `can_manage_user`, `can_manage_org`, `can_manage_role`, `can_edit_case`, `can_manage_analysis_catalog`, `can_see_auth_audit_log`, `can_create_case`). Default roles come from `postgres.DefaultRoles`, seeded by `create-tenant` and re-seeded add-only by `refresh-tenants`: a new default action needs only that template and a `refresh-tenants` run; a migration that seeds a new action may also grant it, so the grant is logged as the migration's. Removing one stays a migration. User backfill is out of scope.

#### Enforcement

Two `internal/server` middlewares enforce this model on `/:tenant/*` routes:

- `RequireTenantAccess` — group-level; verifies tenant membership (`HasTenantAccess`) and stores the tenant in context (`GetTenant`).
- `RequireAction(auth, repo, action)` — per-route; verifies the caller holds a specific action (`HasAction`). Wired in `cmd/api/main.go` via the `requireAction(...)` closure; action codes are `types.Action*` constants. On denial it returns a **generic 403** (the missing action is logged, never put in the body) and logs server-side.

**Org-scoped actions resolve to the diagnosis lab of the resource's case** (`cases.diagnosis_lab_code`). Gate them with `RequireActionAt(auth, repo, action, resolver)`, picking a resolver from `internal/server/org_resolvers.go`: `OrgFromCaseParam`, `OrgFromCaseBody`, `OrgFromNoteParam`, `OrgFromDocumentParam` (backed by `AuthRepository.OrgsFor{Case,Note,Document}`). Resolving no org → generic 403. `RequireActionAtEvery` is the all-of variant for the case-batch routes: the caller must hold the action at every lab a record states. A PUT or PATCH record must also name an existing case, whose current lab is checked too, so it cannot move another lab's case; a POST record is checked at its stated lab only (the worker refuses a case whose `submitter_case_id` already exists). `RequireAction` is for **tenant-scoped actions only**: it passes `TenantWideOrg`, which against an org-scoped action matches only `'*'` grants and refuses every specific-org grantee. An org-scoped route whose request names no organization at all — the patient/sample/sequencing batches, a batch read — uses `RequireActionInTenant` instead, which checks the action anywhere in the tenant.

`PATCH /cases/status` is the one route whose action depends on the payload: `RequireCaseStatusChangeActions` (`internal/server/middlewares_case_status.go`) checks each change at its own case's lab, `can_ingest_data` for a change involving a system status (`draft`/`submitted`/`processing`, the pipeline's) and `can_edit_case` for any other; one missing grant refuses the whole request.

Two guards in `cmd/api` cover every `/:tenant` route: `Test_TenantRoutesAreMappedToActions` (list the route in `expectedTenantActions`, `perChangeActionTenantRoutes` if its action depends on the payload, or `membershipOnlyTenantRoutes` if it is member-readable) and `Test_OrgScopedRoutesResolveTheirOrg` (an org-scoped route must be in `orgResolvedTenantRoutes`, or in `inTenantOrgActionRoutes` when its request names no org).

#### Read-path tenant isolation

`RequireTenantAccess` binds the tenant to the request context, which scopes reads in two places:

- **StarRocks (federated clinical reads):** repositories address the tenant's view database `<code>_tenant.*` via `types.TenantSchema(ctx)` / `types.Table.In(schema)`. With no tenant bound (routes outside `/:tenant`, the repository tests' single-database fixtures) they read `radiant_jdbc.public.*`, and `TenantQualifiedName` emits bare names.
- **PostgreSQL-direct reads:** repositories that read/update/delete a tenant-scoped table apply the `postgres.WithTenant(ctx)` GORM scope, which adds `WHERE tenant_code = ?` from the bound tenant. It is a **no-op when no tenant is bound**, so the worker (processes all tenants) is unaffected. A cross-tenant row is then invisible → repos return nil → handlers return 404 (no existence leak). **Any new read/update/delete against a tenant-scoped PG table (`interpretation_germline`/`interpretation_somatic`, `occurrence_note`, `occurrence_flag`, `batch`, `task`) must add `.Scopes(postgres.WithTenant(ctx))`.** The federated tables (cases, patient, documents, …) are isolated by the StarRocks views above, not here.

##### `snv__variant` is per-tenant (SJRA-1754)

The genomic pipeline writes `snv__variant` into each tenant's database rather than the shared base DB, so `types.VariantTable` carries `PerTenant: true` and a tenant's variant catalog holds **only the loci that tenant carries** (it previously held every annotated locus). `snv__consequence` / `snv__consequence_filter_partitioned` stay shared, so consequence→variant joins now cross databases. Three consequences, none of them visible from the code:

1. **Occurrence↔variant consistency is a load-bearing pipeline invariant.** Within a tenant, every locus in `germline__snv__occurrence` / `somatic__snv__occurrence` must have a row in that tenant's `snv__variant`, because the list / count / aggregation / statistics queries *inner*-JOIN it (`JoinSNVOccurrencesWithVariants`, `internal/repository/starrocks/snv_occurrences.go`). A missing row **silently drops the occurrence from results, counts and facets** rather than erroring — impossible before, when the variant catalog was global. Verify a backfill on this.
2. **Consequence-only reads are deliberately not gated on the tenant's catalog.** `GetVariantConsequences` (`variants.go`) and the gene-panel symbol lookup (`gene_panels.go`) read `snv__consequence` with no variant join, so for a locus the tenant does not carry they return annotations while the variant-driven endpoints (header, overview, frequencies) return 404. Accepted: consequence rows are non-PII reference annotation and reveal nothing about another tenant's cohort.
3. **Internal frequencies are single-tenant.** `germline_pc_*/pn_*/pf_*` and `somatic_pc_tn_*/pn_tn_*/pf_tn_*` are now the tenant's own cohort, not all tenants pooled, so displayed values drop and a tenant with no somatic experiments reads `somatic_pn_tn_* = 0`. Known follow-ups, not yet done: the route `/variants/germline/:locus_id/internal_frequencies/global` and `GetGermlineVariantGlobalInternalFrequencies` are misnamed (renaming the route is a breaking API change), the frontend tooltips still say "across all patients of the network" (`frontend/translations/common/en.json`), and saved filters carrying frequency thresholds (`germline_pf_wgs` is filterable and sortable) will match different variant sets.

`can_read_pii` has **two** paths: a grant at the patient's own organization, or at the diagnosis lab of a case the patient is in (proband via `cases.proband_id`, family member via `family.family_member_id`). The rule lives only in the `can_read_pii` column of `views/patient.sql.tmpl`, ORing `auth.pii_grant` with `auth.pii_lab_patient`; the Ranger masks just branch on it, so changing the rule means editing the view and running `cmd/refresh-tenants`.

**A patient's identity (JHN, names, sex, date of birth) lives in `person`**, which the patients of several organizations of a tenant share: `PatientsRepository.CreatePatient` links a new patient to the person with the same JHN and date of birth, and nothing in a response tells it apart from a creation. `UpdatePatient` never writes the person: a change there would reach every organization that shares it. The tenant view `patient` joins `person` and leaves out `person_id` (`hiddenViewColumns`), which would tell which patients of different organizations are the same person; so no tenant view of `person` either. With no tenant bound, `PatientTable` reads the same join (`Table.FederationSource`). A process running a template from before migration 000055 (an older API pod or toolbox, a rolled-back image) rebuilds the view from the `patient` columns alone: every case read fails and `person_id` is exposed. So the API, the worker and the toolbox deploy together, and no image rolls back past that migration.

**Per-tenant gene panel MV.** `<code>_tenant.gene_panel_mv(panel, symbol, hgnc_id)` (`types.TenantGenePanelMV`, `panel` is the panel code) is an async MV over `radiant_jdbc.public.panel` ⋈ `panel_has_genes`, left-joined to the shared `ensembl_gene` on the Ensembl ID for `hgnc_id` (that table, with its `hgnc_id` column, must exist before `create-tenant` / `refresh-tenants`), filtered to the tenant, over panels of every type (the upload fills the genes of the analysis catalog's panels too). `StarrocksTenantRepository.EnsureGenePanelMV` creates it (`IF NOT EXISTS`, `REFRESH DEFERRED MANUAL`), drops and re-creates it when its `COMMENT`, a hash of the DDL, is not the one it sends (StarRocks 3.4 rewrites the stored query, so it cannot be compared), then refreshes it; it runs in `CreateTenant` and, through `service.EnsureAllGenePanelMVs`, in `cmd/refresh-tenants`. The re-create is a `DROP` then a `CREATE`: until its refresh ends (about a second per tenant), the « My Network » facet and filter and the CNV genes overlap find no panel and a gene panel upload fails, so any edit of the DDL brings that outage to every tenant at the next `refresh-tenants`. It is deliberately **not** in `RefreshAllTenantViews`: the API startup refresh calls that and exits on error, so a JDBC refresh failure would crash-loop every replica. StarRocks does not detect changes in a PostgreSQL JDBC table, so **every write to `panel` or to the genes of a version must call `RefreshGenePanelMV`** (`FORCE WITH SYNC MODE`) on the admin connection. The MV backs the germline / somatic SNV and CNV SQON field `tenant_gene_panel` (`types.TenantGenePanelField`, in `GenePanelsTables`, so it reuses the public panel join: on `geneKey` for SNV, on `cnvPanelJoinCondition` for CNV). Genes join on `geneKey` (`gene_annotations.go`), `COALESCE(hgnc_id, symbol)` as in the ETL, never on the symbol alone; `omim_gene_panel` has one row per alias with the same `hgnc_id`, so deduplicate what you list or count from it. The CNV `genes_overlap` endpoints also read it for `CNVGeneOverlap.tenant_gene_panels`. Panel names are read from `panel` (`types.LocalizedName`), never from the MV: names are entered directly in the database, with no MV refresh.

**Gene panel versions** (migration 000060). `panel_version` (number, note, author, date) and `panel_version_gene` (`ensembl_id`, `symbol`, `hgnc_id` as they were saved) hold every gene list a panel has had; a version is never updated, and the current one is the highest number. **`panel_has_genes` is a view of the current versions**: read it, never write it. A panel may have no version yet: it then has no genes.

**Gene panel admin.** `/{tenant}/gene_panels/*` (`internal/server/handlers_gene_panels_admin.go`, `service.GenePanelAdmin`, `internal/repository/postgres/gene_panels_admin.go`). Writes need `can_manage_analysis_catalog`; reads and the Excel export accept `can_view_kb` too. The list and the details are read from PostgreSQL, never from the MV. A publication names its `base_version` and gets a 409 when it is no longer the current one. A write whose MV refresh fails is saved: the response is a success with `filters_refreshed: false`, so a client must not retry it. A gene already in the panel that `ensembl_gene` no longer knows is carried over as saved; an unknown new gene is refused.

**Gene panel upload.** `PUT /{tenant}/gene_panels` (`can_manage_analysis_catalog`) takes one `.tsv` part named `file` (10 MiB body limit; columns `symbol` and `panels`, the comma-separated panel codes of each gene; other columns such as `version` are ignored) and, in one transaction, publishes a version of each panel of the file whose genes change. A code the tenant already has (any type, case-insensitive) keeps its row; a new code is created as `uploaded` (`types.PanelTypeUploaded`), named by its code. A panel missing from the file, or whose genes are all unknown, is left as it is. The case list panel filter (`CasesRepository.GetCasesFilters`) leaves `uploaded` panels out: they are gene lists, not prescriptions. `service.GenePanelUploader` parses the file (`ParseGenePanelTSV`), resolves symbols against `ensembl_gene`, then the current and previous symbols of `hgnc_gene_lookup`, on the root pool (`GenesRepository.ResolveGenes`), writes through `GenePanelsRepository.PublishGenePanels` (per-tenant advisory lock), then calls `RefreshGenePanelMV`, which is pinned to the root pool. Tests that write `panel` rows in StarRocks or API packages use `ExclusivePostgres`: with no tenant bound, the case filters list the panels of every tenant.

**File upload routes in OpenAPI.** swag v2 does not name the part of a `@Param … formData file` in an OpenAPI 3 spec, so the generated clients cannot send the file. Declare `@Accept multipart/form-data` **before** a `@Param request body <Form> true`, where `<Form>` is a docs-only struct with a `format:"binary"` string field per part (see `types.GenePanelUploadForm`).

**Per-tenant materialized views and Ranger.** A `materialized_view` is a third Ranger resource, sibling of `table` / `view`, so neither of their policies reaches it. `EnsureTenantRangerConfig` upserts `sr_access_<code>_mvs`: SELECT on every MV (`*`) of `<code>_tenant` for `<code>_user`. Any new per-tenant MV is covered with no Ranger change; it only needs `cmd/refresh-tenants` to have run once for the policy to exist. The deployed StarRocks service-def must list `select` in the `materialized_view` `accessTypeRestrictions` (upstream does not; ours adds it, see SJRA-1919).

**Adding an `auth` view is a two-sided deploy**: the API's startup refresh creates views but never touches Ranger, so a patient view referencing an uncovered `auth` view fails every patient read with access-denied. Hence `sr_access_auth` grants the whole `auth` database, and `cmd/refresh-tenants` must run before or with the API rollout.

Schema scoping (above) decides *which* database a read targets; it does not by itself enforce PII masking or access — that is **Ranger**, and Ranger only sees a per-user identity if the query runs **as that user**. `server.BindStarrocksUserPool` (group middleware on `/:tenant`) opens a per-request StarRocks pool through `mysql-proxy` authenticated with the caller's JWT (default DB `<code>_tenant`) and binds it to the request context. The shared StarRocks `*gorm.DB` is backed by `database.routingConnPool`, which routes each query to that per-request pool — so repositories are unchanged, yet their reads run as the user and Ranger applies masking / row-filter / DB access. **The root fallback is unmasked and fail-open**, safe only because the middleware sits at the group level (every `/:tenant` read has a user pool bound, or the request was aborted); never read tenant StarRocks data off a context that skipped it. See `internal/database/routing.go` and `internal/server/middlewares_starrocks.go`.

## Worker

**Entry point:** `cmd/worker/main.go`

Polls PostgreSQL for PENDING batches; processes Patient, Sample, Sequencing Experiment, and Case batch types. Validation logic per type lives alongside `main.go` in `cmd/worker/`.

- `POLL_INTERVAL_MS` — polling interval (default 1000ms)
- `CLEAN_UP_INTERVAL_POLL_HOUR` — cleanup interval for stuck batches (default 24h)
- Health probe: `GET /status` on port `PROBE_PORT` (default 9999)

## Configuration

Copy `.env.template` → `.env`. Key variables:

| Variable | Purpose | Default |
|---|---|---|
| `DB_HOST/PORT/NAME/USERNAME/PASSWORD` | StarRocks | localhost:9030 |
| `DB_SSL_CA` | Path to CA bundle to enable TLS to StarRocks; unset = plaintext | — |
| `PGHOST/PGPORT/PGDATABASE/PGUSER/PGPASSWORD` | PostgreSQL | localhost:5432 |
| `API_PORT` | API listen port | 8090 |
| `LOG_LEVEL` | slog level for JSON logs (`debug`/`info`/`warn`/`error`) | info |
| `KEYCLOAK_HOST/REALM/CLIENT` | Keycloak | localhost:8080 |
| `KEYCLOAK_CLI_CLIENT_ID` | Public Keycloak client (device authorization grant, no secret) advertised by `GET /config` to CLI tools, together with `KEYCLOAK_HOST` / `KEYCLOAK_REALM` | radiant-client-cli |
| `KEYCLOAK_ADMIN_CLIENT_ID/SECRET` | Service-account client (needs realm-management roles) the Keycloak **admin** client authenticates with via client_credentials. Required by any process that provisions users — `cmd/create-user`, `cmd/create-tenant`, and `POST /{tenant}/users` in the API. Read lazily, so a deployment that never provisions is unaffected. | — |
| `KEYCLOAK_DEFAULT_GROUP` | Keycloak group every newly provisioned user joins (all paths go through `service.ProvisionUser`). Empty = no group assignment; a configured group that does not exist is an error, not a silent skip. | — (none) |
| `RANGER_URL/ADMIN_USER/ADMIN_PASSWORD` | Ranger admin API used to create the user and add them to the tenant's `<code>_user` role during provisioning, and to drop that membership again on `DELETE /{tenant}/users/{user_id}`. Same lazy-read note as the Keycloak admin credentials. Ranger rewrites a role's whole member list on every edit (its grant/revoke endpoints too), so membership edits hold a Postgres advisory lock per role (`postgres.RangerRoleLocker`): build every `RangerAdminClient` that edits roles with `WithRoleLocker`. | — |
| `STARROCKS_JWT_JWKS_URL/REQUIRED_ISSUER/REQUIRED_AUDIENCE` | `authentication_jwt` parameters baked into each StarRocks user created during provisioning. | — |
| `STARROCKS_PROXY_ADDR` | Address of `mysql-proxy` (`host:port`) the per-user StarRocks pool of the `/:tenant` routes dials (see Read-path tenant isolation). Required: the API does not start without it. | — |
| `PATIENT_VIEW_ENABLED` | Registers the PCX 3.0 patient view routes (`/{tenant}/patients/search`, `/autocomplete`, `/filters`, `/{patient_key}` and its tab routes), gated by `can_search_case`. Off → not registered (404); the `/patients/batch` routes are unaffected. On, the case entity also gives each member its `patient_key` (`CasesRepository.WithPcxPatientKeys`, read from `v_pcx_30_patient_key` by `radiant_patient_id`, so a deployment needs the view re-rendered with that column); a tenant without the PCX views logs a warning and leaves it out, it never fails the case. Likewise the patient routes read a tenant without them (StarRocks error 5502 on the view read, `pcxViewMissing`) as one without patients: empty list, filters and autocomplete, 404 on a key (403 on the download routes), and one warning per tenant and process. Read once in `main` and passed to `setupRouter`, so tests choose it per router instead of racing on the environment. | false |
| `SHARED_DATABASE` | StarRocks base database holding cross-tenant reference/annotation tables (`snv__consequence`, `snv__consequence_filter_partitioned`, gene panels, population frequencies, ensembl/cytoband, hpo/mondo terms, sequencing staging). `types.SharedDatabase` resolves it once at load; when a tenant is bound, shared tables qualify as `<SHARED_DATABASE>.<table>` (bare otherwise). Rename the base DB without code changes. Note `snv__variant` is **not** here — it is per-tenant (see Read-path tenant isolation). | radiant |
| `AWS_ENDPOINT_URL/REGION/ACCESS_KEY_ID/SECRET_ACCESS_KEY` | S3/MinIO | — |
| `S3_PRESIGNED_URL_EXPIRE` | URL TTL | 60m |
| `IGV_PUBLIC_TRACKS_PREFIX` | S3 prefix (e.g. `s3://<bucket>/igv/`) of the public IGV reference tracks written by the ETL DAG `radiant-import-igv-tracks`. `GET /{tenant}/igv/public_tracks` (`can_search_case`, apart from the case route so that a user who cannot download the case files still gets them) returns each file of `utils.igvPublicTrackFiles` and its `.tbi` presigned, keyed by file id. Empty → `{}`. A value that is not an `s3://` URL stops the API at startup. The API role needs read access on the prefix. | — (disabled) |
| `PUBMED_BASE_URL` | PubMed API | ncbi.nlm.nih.gov |
| `POLL_INTERVAL_MS` | Worker poll interval | 1000 |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASSWORD` / `SMTP_TLS` / `SMTP_FROM` | Relay for the lab notification emails. Read at each send (no restart on a relay change); `SMTP_HOST` and `SMTP_FROM` required, port defaults to 587, `SMTP_TLS` ∈ `none` (plain, the prod relay on port 25) / `starttls` (default) / `tls` (implicit), auth only when `SMTP_USER` is set. | — |
| `NOTIFICATION_CC` / `NOTIFICATION_BCC` | Comma-separated addresses copied on every lab notification. | — |
| `NOTIFICATION_TIMEZONE` | Timezone of the manifest filename date and the `GeneratedOn` template value. | America/Montreal |
| `PORTAL_URL` | Portal base URL exposed to templates as `.PortalURL`. | — |
| `NOTIFICATION_TEMPLATE_DIR` | Directory of lab notification templates, one `manifest_<tenant>.tmpl` per tenant with `{{define "subject"}}` (text, one line) and `{{define "body"}}` (HTML: markup written in the template passes as-is, only `{{.Var}}` values are escaped). Parsed once at boot by `notification.LoadTemplates`: unset dir, unreadable dir, a file missing a define or failing to parse all **warn and skip**, never fatal; an `info` line lists the tenants loaded and `GET /status` reports `notification_templates` as `ok` (all files loaded), `warning` (at least one file skipped or ignored) or `error` (nothing loaded). No embedded default: a tenant without a template can't be notified (`ErrTemplateMissing`). `TemplateData` is the template contract, new variables are API-only changes and templates branch with `{{if}}` (`HasStat`, `HasAnalysis "CODE"`). Deployed as a volume (ConfigMap); a ConfigMap edit alone does not restart pods. | — (disabled) |
| `REPORT_TEMPLATE_DIR` | Directory of transcript report templates, one `transcripts_<kind>_<tenant>.xlsx` per tenant and report kind (`germline`, `somatic`). Same loader shape as the notification templates (`report.LoadTemplates`, warn and skip, `GET /status` reports `report_templates`), plus a boot **dry run** (`dryrun.go`) on a fully populated report and on the zero report so every cell branch of the deployed files runs once. Template contract: one sheet whose tab name is a template, row 1 header, row 2 placeholder row duplicated per transcript, nothing below; every cell is a Go `text/template` over the row context (`.Case .Variant .Occurrence .Genes .Transcripts` of the report, `.Transcript` the row, `.Gene *ReportGene` of that transcript or nil); no formula, merged cell or conditional format. Rendered text takes a `**bold**` / `_italic_` run markup (underscore only at a word boundary, so `NM_000546.6` stays literal) applied over the cell's own font; everything else (widths, heights, wrap, borders, autofilter) comes from the file. Helpers (`internal/report/helpers.go`) are the clin-arranger formatters ported: `lines`, `join`, `exon`, `score`, `af`, `zygosity`, `gnomad`, `clinvar`, `omim`, `classification`, `mane`, `citations`, and for somatic `percent`, `clinicalUtility` (AMP `category_*` codes), `oncogenicity` (the five germline LOINC codes the somatic form stores, plus the arranger strings `oncogenic`, `likely_oncogenic`, `uncertain_significance`, `likely_benign`, `benign` found in older rows and the seed), `cosmicTier`; fixed French labels (`Non répertorié`, `ND`…) belong in the template cells, not in helpers. The translated values come from the tenant's label file `transcripts_<tenant>.json` in the same directory (flat JSON, keys listed in `labels.go`, lower case except codes: `clinvar.benign`, `zygosity.HOM`, `classification.LA6668-3`, `oncogenicity.LA6668-3`, `cosmic_tier.other`); the API embeds `transcripts_radiant.json` (English) as the `radiant` tenant's file, the test fixture and the per-key fallback of every tenant. A missing or incomplete tenant file still renders (defaults fill the holes) but logs a warning and turns `report_templates` to `warning`; a broken one skips that tenant's templates. A data value no file knows (a new ClinVar term, an odd zygosity code) renders raw, logs `report label unknown value` once per key and process, and flips `report_templates` to `warning` at runtime, so a boot that was `ok` can degrade. No French in Go code or tests: wording lives in the label files and the template cells. `transcripts_germline_qlin.xlsx` and `transcripts_somatic_qlin.xlsx` are the QLIN layouts, generated by a script kept out of the repo and then edited in Excel; copies in `internal/report/testdata/` back the golden tests on the arranger mock cases. | — (disabled) |

## Testing

Tests use **testcontainers** for isolated DB instances — no manual setup required.

```bash
make test   # all tests
make itest  # integration tests (repository layer)
```

Test utilities in `test/testutils/`: DB container setup, fixtures, JWT generation, mock auth, object store setup.

**Prefer `testutils.RunTest`** (in `test/testutils/fixtures.go`) for new tests. Declare what you need via `Need`; the framework derives parallel vs serial and cleanup behavior:

```go
testutils.RunTest(t, testutils.Need{Starrocks: "simple", Postgres: testutils.WritePostgres}, func(t *testing.T, env *testutils.Env) {
    repo := starrocks.NewGenesRepository(database.StarrocksDB{DB: env.Starrocks})
    ...
})
```

PostgresMode controls both cleanup and isolation:
- `ReadPostgres` — read-only, no cleanup, parallel.
- `WritePostgres` — writes with unique keys, cleanup after test, parallel.
- `ExclusivePostgres` — writes to shared state (seed data, count assertions on shared keys), cleanup after test, forces serial. Use only when the test can't use unique keys.

Serial is also forced when `ObjectStore: true` (t.Setenv incompatibility).

`ObjectStore: true` starts an **S3-compatible object store container — RustFS**
(`rustfs/rustfs:latest`, Apache-2.0, S3 API on port 9000). It was MinIO until MinIO's images
stopped being anonymously pullable from every public registry (Docker Hub returns 401, quay.io
requires authentication, no public mirror), which a clean CI runner cannot work around; a locally
cached image is the only reason the old setup still worked on a developer machine. The flag, the
`ObjectStoreEnv` type and the container helpers are named for the role rather than the product so
the next swap touches one file. The `minio-go` client stays — it is a plain S3 client and talks to
RustFS fine. Presigned URLs, which the IGV and document download paths depend on, are exercised
by `Test_GetDocumentsDownloadUrl` and `Test_GetIGVByCaseIdHandler`. **The production S3
configuration is unrelated**: the `AWS_ENDPOINT_URL` settings and the storage a deployment points
at are not this container.

`RunTest` is the only entry point — the legacy `ParallelTestWith*` / `SequentialTestWith*` shims have been removed. Every test declares its resources via `Need`.

To make a Postgres write test parallel-safe (`WritePostgres` instead of `ExclusivePostgres`):
- Use IDs/keys that `cleanUp` preserves (e.g., `case_id=1` or `case_id=71` for `occurrence_note`). Check `test/testutils/setup_postgres.go:cleanUp` for the full list of preserved ranges.
- Use a unique identifier per test (e.g., a distinct `occurrence_id`) so count/list assertions don't see rows from other tests.

StarRocks fixtures (`test/data/<folder>/*.tsv`) are loaded once per process per folder and shared across tests; the StarRocks test database is treated as read-only. This invariant is enforced at runtime by a GORM read-only guard (`test/testutils/setup_starrocks.go`): any attempt to INSERT, UPDATE, DELETE, DROP, ALTER, or TRUNCATE through a test StarRocks connection will fail immediately with `testutils.ErrStarrocksReadOnly`, except `DROP MATERIALIZED VIEW` (the fixtures hold no MV; `EnsureGenePanelMV` drops a scratch tenant's outdated one). This applies to both ORM operations (`db.Create`, `db.Save`, `db.Delete`) and raw SQL (`db.Exec`).

### Multi-tenant StarRocks fixtures

By default a fixture folder is loaded into a single flat StarRocks database, and tests run with no tenant bound — so `types.Table.TenantQualifiedName` yields bare names. To exercise the real multi-database deployment (shared `types.SharedDatabase` + one `<code>_tenant` database per tenant for `PerTenant` tables), set `Need.Tenants`:

```go
testutils.RunTest(t, testutils.Need{Starrocks: "simple", Tenants: []string{"tenant1", "tenant2"}},
    func(t *testing.T, env *testutils.Env) {
        ctx := env.TenantCtx("tenant1")            // bind the tenant
        db := env.Starrocks.WithContext(ctx)       // reads resolve to tenant1_tenant.* / radiant.*
        ...
    })
```

The loader (`initStarrocksMultiTenant`) puts shared/reference tables in `radiant` and the five `PerTenant` tables (germline/somatic SNV, germline CNV, exomiser, `snv__variant`) in each `<code>_tenant` database. `PerTenant`-vs-shared is derived from the `types.Table` defs (`perTenantTables`), so it can't drift. Each tenant's `PerTenant` rows are offset by `testutils.TenantKeyOffset * <tenant index>` on the columns named in `Need.TenantKeyColumns`, so the tenants' data is disjoint and isolation is observable in executed queries (see `Test_SNVOccurrences_TenantIsolation_Executes`, which offsets `seq_id`). `Need.TenantKeyColumns` is per test and has no default: leave it empty and both tenants get identical rows (no isolation), so a test that asserts isolation must name its key column(s). Whatever you offset here must match how the query filters — if you offset `task_id`, the query's `task_id` filter has to use the offset value for the non-zero-index tenant too. The returned connection is not pinned to one database, so fully-qualified cross-database names resolve. Bind the tenant with `env.TenantCtx(code)`; use this mode for tests that assert on `PerTenant`-table behavior. Note: the shared database name is global (`types.SharedDatabase`, resolved once at load), so multi-tenant tests should use a single fixture folder. The same trap applies to `Need` itself: the loader caches per `(folder, tenants, keyColumns)` but the databases it builds (`radiant`, `<code>_tenant`) are globally named, so **two multi-tenant tests whose `Need` differs in any of those three will each run a load and `DROP`/`CREATE` those databases underneath each other** — they run in parallel, so it surfaces as a confusing `Can't create database 'radiant'; database exists` or a vanished table. Until the loader guards against this, every multi-tenant test in a package must declare an identical `Need` (see `Test_SNVOccurrences_TenantIsolation_Executes` and `Test_VariantOverview_CrossDatabaseJoin_Executes`, which share `Tenants` *and* `TenantKeyColumns` for exactly this reason). Of the federated views (`<code>_tenant` views over `radiant_jdbc`), the loader builds only `panel`, over the `radiant` fixture tenant's panels: other queries that touch federated tables under a bound tenant need their views (a follow-up).

## Adding a New API Endpoint

Follow the [add-endpoint skill](.claude/skills/add-endpoint/SKILL.md). It covers DB schema, types, repository + tests, handler + tests, route + integration test, swagger + client regeneration, Postman, and updating this file when patterns change.

Universal coding/testing rules that apply to every backend change live in [.claude/rules/universal.md](.claude/rules/universal.md). Go style conventions (naming, errors, interface placement — a project-annotated copy of the Go Code Review Comments) live in [.claude/rules/go-code-review.md](.claude/rules/go-code-review.md).

## Adding a DB Migration

```bash
make migrate   # creates a new timestamped migration file in scripts/init-sql/migrations/
```

Migrations run automatically on startup (`internal/database/postgres.go`).

A migration that writes an access table (see Access audit log) starts with `SELECT set_config('app.actor', 'migration', true);`, else its log entries read `db:<session_user>`. `Test_AuthAuditLog_MigrationsSnapshotEveryRowAndSetTheirActor` fails when one forgets it.

A new value-set code comes with its English and French translations in `frontend/translations/common/{en,fr}.json`, in the same PR: the frontend labels value sets from their code.
