-- A case's study is optional and its submitter_case_id is unique per tenant, whatever the study.
-- Migrations run in one transaction: when the guard raises, nothing below is applied.
DO $$
DECLARE
    duplicates text;
BEGIN
    SELECT string_agg(format('%s/%s', tenant_code, submitter_case_id), ', ' ORDER BY tenant_code, submitter_case_id)
    INTO duplicates
    FROM (
        SELECT tenant_code, submitter_case_id
        FROM public.cases
        WHERE submitter_case_id IS NOT NULL AND submitter_case_id <> ''
        GROUP BY tenant_code, submitter_case_id
        HAVING count(*) > 1
    ) d;
    IF duplicates IS NOT NULL THEN
        RAISE EXCEPTION 'submitter_case_id held by more than one case of a tenant (tenant/submitter_case_id): %. Give each case its own submitter_case_id, then run migrate force 55 to clear the dirty version before restarting.', duplicates;
    END IF;
END $$;

ALTER TABLE public.project RENAME TO study;
ALTER SEQUENCE public.project_id_seq RENAME TO study_id_seq;
ALTER TABLE public.study RENAME CONSTRAINT project_pkey TO study_pkey;
ALTER TABLE public.study RENAME CONSTRAINT project_code_key TO study_code_key;
ALTER TABLE public.study RENAME CONSTRAINT project_id_tenant_key TO study_id_tenant_key;
ALTER TABLE public.study RENAME CONSTRAINT project_tenant_code_fkey TO study_tenant_code_fkey;
ALTER INDEX public.project_code_ci_key RENAME TO study_code_ci_key;
ALTER INDEX public.ix_project_tenant_code RENAME TO ix_study_tenant_code;

ALTER TABLE public.cases RENAME COLUMN project_id TO study_id;
ALTER TABLE public.cases ALTER COLUMN study_id DROP NOT NULL;
ALTER TABLE public.cases RENAME CONSTRAINT case_project_id_fkey TO case_study_id_fkey;
ALTER TABLE public.cases RENAME CONSTRAINT cases_project_tenant_fkey TO cases_study_tenant_fkey;
ALTER INDEX public.idx_case_project_id RENAME TO idx_case_study_id;

DROP INDEX public.uc_cases_submitter_case_id_filtered;
CREATE UNIQUE INDEX uc_cases_submitter_case_id_filtered
    ON public.cases (tenant_code, submitter_case_id)
    WHERE (submitter_case_id IS NOT NULL AND submitter_case_id <> '');

-- The case list's saved columns. The quotes match a whole JSON string (key or value).
UPDATE public.user_preference
SET content = replace(replace(content::text, '"project_code"', '"study_code"'), '"project_name"', '"study_name"')::jsonb
WHERE key = 'data-table-case-exploration'
  AND (content::text LIKE '%"project_code"%' OR content::text LIKE '%"project_name"%');

-- The saved columns of the variant's My Network study tab, whose table id follows the split.
UPDATE public.user_preference SET key = 'data-table-study_tab' WHERE key = 'data-table-project_tab';
