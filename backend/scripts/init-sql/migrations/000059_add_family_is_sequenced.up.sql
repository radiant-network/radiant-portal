-- The default keeps working the inserts that do not name the column (the ETL sandbox seeds).
ALTER TABLE public.family
    ADD COLUMN is_sequenced BOOLEAN NOT NULL DEFAULT false;

-- The only place of the rule: the worker calls it for one case after each case batch, this
-- migration for every case. A NULL case id means every case.
CREATE FUNCTION public.refresh_family_is_sequenced(p_case_id integer) RETURNS void
LANGUAGE sql AS $$
UPDATE public.family f
SET is_sequenced = f.fetus_id IS NOT NULL
    OR (f.family_member_id = c.proband_id AND c.case_category_code <> 'prenatal')
    OR EXISTS (
        SELECT 1
        FROM public.case_has_sequencing_experiment chse
        JOIN public.sequencing_experiment se ON se.id = chse.sequencing_experiment_id
        JOIN public.sample s ON s.id = se.sample_id
        WHERE chse.case_id = f.case_id
          AND ((s.fetus_id IS NULL AND f.family_member_id = s.patient_id)
            OR (s.fetus_id IS NOT NULL AND f.fetus_id = s.fetus_id))
    )
FROM public.cases c
WHERE c.id = f.case_id
  AND (p_case_id IS NULL OR f.case_id = p_case_id);
$$;

SELECT public.refresh_family_is_sequenced(NULL);
