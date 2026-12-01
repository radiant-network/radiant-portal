-- The worker checks that a sample, a sequencing experiment or a document is new before it inserts
-- it, but two batches running at once both pass that check. These indexes back it with the same
-- keys the worker looks up:
--   * sample: one per submitter sample id and organization;
--   * sequencing_experiment: one per aliquot and sequencing lab, whatever the sample;
--   * document: one per URL, since an output document belongs to a single task.
--
-- The duplicates found are only counted: their keys hold sample identifiers and file paths.

DO $$
DECLARE
    samples     bigint;
    experiments bigint;
    documents   bigint;
BEGIN
    SELECT count(*) INTO samples FROM (
        SELECT 1 FROM public.sample
        GROUP BY organization_code, submitter_sample_id, tenant_code HAVING count(*) > 1
    ) d;
    SELECT count(*) INTO experiments FROM (
        SELECT 1 FROM public.sequencing_experiment
        GROUP BY sequencing_lab_code, aliquot, tenant_code HAVING count(*) > 1
    ) d;
    SELECT count(*) INTO documents FROM (
        SELECT 1 FROM public.document
        GROUP BY url, tenant_code HAVING count(*) > 1
    ) d;

    IF samples + experiments + documents > 0 THEN
        RAISE EXCEPTION
            'cannot enforce unique keys: duplicated keys already exist (sample: %, sequencing_experiment: %, document: %). Merge each set of duplicates, then run migrate force 47 to clear the dirty version before restarting.',
            samples, experiments, documents;
    END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS sample_submitter_sample_key
    ON public.sample (organization_code, submitter_sample_id, tenant_code);
CREATE UNIQUE INDEX IF NOT EXISTS sequencing_experiment_lab_aliquot_key
    ON public.sequencing_experiment (sequencing_lab_code, aliquot, tenant_code);
CREATE UNIQUE INDEX IF NOT EXISTS document_url_key
    ON public.document (url, tenant_code);
