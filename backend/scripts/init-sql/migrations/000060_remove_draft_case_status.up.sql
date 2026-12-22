-- Fails rather than remap a row still in `draft`.

DO $$
DECLARE
    n_cases  bigint;
    n_seqexp bigint;
BEGIN
    SELECT count(*) INTO n_cases  FROM public.cases                 WHERE status_code = 'draft';
    SELECT count(*) INTO n_seqexp FROM public.sequencing_experiment WHERE status_code = 'draft';
    IF n_cases > 0 OR n_seqexp > 0 THEN
        RAISE EXCEPTION
            'cannot remove status code draft: still referenced by % cases row(s) and % sequencing_experiment row(s)',
            n_cases, n_seqexp;
    END IF;
END $$;

DELETE FROM public.status WHERE code = 'draft';
