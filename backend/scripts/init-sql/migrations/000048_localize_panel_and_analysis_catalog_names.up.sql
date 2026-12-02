-- name stays, nullable, so pods still reading it keep working during the rolling deploy.
-- name_fr is nullable: names are entered by hand per deployment, and name_en stays the fallback.
ALTER TABLE public.panel ADD COLUMN name_en text;
UPDATE public.panel SET name_en = name;
ALTER TABLE public.panel ALTER COLUMN name_en SET NOT NULL;
ALTER TABLE public.panel ALTER COLUMN name DROP NOT NULL;
ALTER TABLE public.panel ADD COLUMN name_fr text;

ALTER TABLE public.analysis_catalog ADD COLUMN name_en text;
UPDATE public.analysis_catalog SET name_en = name;
ALTER TABLE public.analysis_catalog ALTER COLUMN name_en SET NOT NULL;
ALTER TABLE public.analysis_catalog ALTER COLUMN name DROP NOT NULL;
ALTER TABLE public.analysis_catalog ADD COLUMN name_fr text;
