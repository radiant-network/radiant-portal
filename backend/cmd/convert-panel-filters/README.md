# convert-panel-filters

Rewrites the `tenant_gene_panel` values of the saved filters and of the user preferences (the query builder's
active query, its selected saved filter) from panel names to panel codes.

One-off: run during the RAD-339 deploy in each environment, then deleted once it has run in prod (RAD-502).

The « My Network » filter reads the gene panel MV, whose `panel` column holds the panel code. Filters and
preferences written before it hold panel names, and match nothing until they are converted.

- A value is matched against the panels of every tenant the owner holds a role in, by the legacy name (`name`, the
  value saved filters hold), the English name (`name_en`) or the French name (`name_fr`). Saved filters and
  preferences are not tied to a tenant.
- A value designating exactly one panel, by its code (any case) or one of its names, becomes that panel's code.
  A value already equal to that code is kept.
- A value designating no panel or several, such as a name equal to another panel's code, is kept and listed in
  the report (`unmapped`).
- Only the values of `tenant_gene_panel` leaves change. The rest of the stored JSON is kept.
- Saved filters and preferences are written in two transactions. One changed since it was read (a user saved it
  meanwhile) is left as is and reported (`skipped`). A rerun converts what is left: codes are kept.

```bash
go run ./cmd/convert-panel-filters -dry-run   # report only
go run ./cmd/convert-panel-filters            # write
```

In the toolbox image: `convert-panel-filters -dry-run`. Reads the same Postgres env as the API (`PG*`).

## Deploy

The deploy that moves the gene panel MV to panel codes, in this order:

1. The API is deployed. Until step 2 the MV still holds panel names: the « My Network » facet lists names and its
   filter on them still works, but the CNV genes overlap, which joins on the code, lists only the panels named by
   their code.
2. `refresh-tenants`, right after the deploy: it drops each tenant's MV, whose definition changed, re-creates it on
   panel codes and refreshes it. For the few seconds until the refresh ends, the « My Network » facet and filter and
   the CNV genes overlap fail with "unknown table" then find no panel, and a gene panel upload
   (`PUT /{tenant}/gene_panels`) saves its genes but returns an error: upload nothing during this step. If it fails
   for a tenant, that tenant may be left with no MV: run it again. Then check each tenant's MV:

   ```sql
   SHOW CREATE MATERIALIZED VIEW <code>_tenant.gene_panel_mv;  -- COMMENT "definition <hash>"
   SELECT DISTINCT panel FROM <code>_tenant.gene_panel_mv;     -- panel codes
   ```
3. `convert-panel-filters -dry-run`, check the report, then `convert-panel-filters`. Until then, saved filters and
   preferences that hold names match nothing.
4. Run `convert-panel-filters` again the next day: a query builder left open since before step 3 saves its active query
   back with the names.

Run the command again if names are entered by hand afterwards: a value it could not map may match then.
