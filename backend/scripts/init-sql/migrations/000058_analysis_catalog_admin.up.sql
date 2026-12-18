-- Analysis catalog administration: the case defaults an analysis carries (case type, priority,
-- primary condition, diagnosis labs and suggested phenotypes). Data-safe and idempotent.

-- primary_condition is a MONDO id, like cases.primary_condition.
ALTER TABLE public.analysis_catalog
    ADD COLUMN IF NOT EXISTS case_type_code text REFERENCES public.case_type (code),
    ADD COLUMN IF NOT EXISTS primary_condition text,
    ADD COLUMN IF NOT EXISTS priority_code text NOT NULL DEFAULT 'routine' REFERENCES public.priority (code);

-- tenant_code lets the StarRocks tenant views filter these rows, and the compound FKs keep each row,
-- and its laboratory, in the tenant of its analysis.
CREATE TABLE IF NOT EXISTS public.analysis_catalog_diagnosis_lab (
    analysis_catalog_id integer     NOT NULL,
    tenant_code         varchar(50) NOT NULL,
    organization_code   text        NOT NULL,
    PRIMARY KEY (analysis_catalog_id, organization_code),
    FOREIGN KEY (analysis_catalog_id, tenant_code) REFERENCES public.analysis_catalog (id, tenant_code) ON DELETE CASCADE,
    FOREIGN KEY (organization_code, tenant_code) REFERENCES public.organization (code, tenant_code)
);

CREATE TABLE IF NOT EXISTS public.analysis_catalog_phenotype (
    analysis_catalog_id integer     NOT NULL,
    tenant_code         varchar(50) NOT NULL,
    hpo_id              text        NOT NULL,
    position            integer     NOT NULL,
    PRIMARY KEY (analysis_catalog_id, hpo_id),
    UNIQUE (analysis_catalog_id, position),
    FOREIGN KEY (analysis_catalog_id, tenant_code) REFERENCES public.analysis_catalog (id, tenant_code) ON DELETE CASCADE
);

-- Migration 000001 seeds ids 1-4 explicitly and leaves the identity at 1, so the first insert
-- without an id would collide with them.
SELECT setval(pg_get_serial_sequence('public.analysis_catalog', 'id'), COALESCE(max(id), 0) + 1, false)
FROM public.analysis_catalog;

UPDATE public.action
SET description_en = 'Manage the analysis catalog and upload the gene panels of the tenant.',
    description_fr = 'Gérer le catalogue d''analyses et téléverser les panels de gènes du réseau.'
WHERE code = 'can_manage_analysis_catalog';
