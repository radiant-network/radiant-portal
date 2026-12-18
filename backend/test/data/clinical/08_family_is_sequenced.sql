-- Loaded after the migrations, like every seed file: set is_sequenced as the migration backfill does.
SELECT public.refresh_family_is_sequenced(NULL);
