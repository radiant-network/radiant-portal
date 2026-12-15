-- Second pass of 000052, for the rows an old UI tab wrote after the deploy that renamed the key.
-- The quotes match a whole JSON string (key or value), so a longer one that contains gnomad_v3_af is left alone.
UPDATE public.saved_filter
SET queries = replace(queries::text, '"gnomad_v3_af"', '"gnomad_af"')::jsonb
WHERE queries::text LIKE '%"gnomad_v3_af"%';

UPDATE public.user_preference
SET content = replace(content::text, '"gnomad_v3_af"', '"gnomad_af"')::jsonb
WHERE content::text LIKE '%"gnomad_v3_af"%';
