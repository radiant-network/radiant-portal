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

1. The API is deployed. Until step 3 the MV still holds panel names: the « My Network » filter, which sends codes,
   matches nothing, and the CNV genes overlap lists no panel for any gene.
2. On each tenant, drop the MV, whose definition changed: `DROP MATERIALIZED VIEW IF EXISTS <code>_tenant.gene_panel_mv`.
   `refresh-tenants` only creates it when missing.
3. `refresh-tenants`: recreates the MV on panel codes and refreshes it. It fails for a tenant whose MV was not dropped
   and still holds names: drop it, then run it again.
4. `convert-panel-filters -dry-run`, check the report, then `convert-panel-filters`. Until then, saved filters and
   preferences that hold names match nothing.
5. Run `convert-panel-filters` again the next day: a query builder left open since before step 4 saves its active query
   back with the names.

Run steps 2 and 3 right after the deploy, and no gene panel upload (`PUT /{tenant}/gene_panels`) between them: with no
MV, the upload's refresh fails after the genes are saved.

Run the command again if names are entered by hand afterwards: a value it could not map may match then.
