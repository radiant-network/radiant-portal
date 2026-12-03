-- HL7 v3 RoleCode (FamilyMember) codes in lower case; matmem, patmem and other have no HL7 equivalent.
INSERT INTO public.family_relationship (code, name_en) VALUES
    ('mgrmth', 'Maternal Grandmother'),
    ('mgrfth', 'Maternal Grandfather'),
    ('pgrmth', 'Paternal Grandmother'),
    ('pgrfth', 'Paternal Grandfather'),
    ('maunt', 'Maternal Aunt'),
    ('muncle', 'Maternal Uncle'),
    ('paunt', 'Paternal Aunt'),
    ('puncle', 'Paternal Uncle'),
    ('mcousn', 'Maternal Cousin'),
    ('pcousn', 'Paternal Cousin'),
    ('matmem', 'Maternal Family Member'),
    ('patmem', 'Paternal Family Member'),
    ('hbro', 'Half-Brother'),
    ('hsis', 'Half-Sister'),
    ('ftwinbro', 'Fraternal Twin Brother'),
    ('ftwinsis', 'Fraternal Twin Sister'),
    ('itwinbro', 'Identical Twin Brother'),
    ('itwinsis', 'Identical Twin Sister'),
    ('nephew', 'Nephew'),
    ('niece', 'Niece'),
    ('child', 'Child'),
    ('sonc', 'Son'),
    ('dauc', 'Daughter'),
    ('grndson', 'Grandson'),
    ('grnddau', 'Granddaughter'),
    ('other', 'Other')
ON CONFLICT (code) DO NOTHING;

ALTER TABLE public.family_relationship
    ADD COLUMN allowed_as_relation_to_proband BOOLEAN NOT NULL DEFAULT false;

-- The ETL builds the pedigree and the QC samplesheet from these roles only: teach it a role before allowing it.
UPDATE public.family_relationship
SET allowed_as_relation_to_proband = true
WHERE code IN ('proband', 'mother', 'father', 'brother', 'sister', 'sibling');

-- Older family histories may hold an English label ('maternal grandmother') or a miscased code: store the code.
UPDATE public.family_history fh
SET family_member_code = fr.code
FROM public.family_relationship fr
WHERE fh.family_member_code <> fr.code
  AND lower(trim(fh.family_member_code)) IN (lower(fr.code), lower(fr.name_en));

ALTER TABLE public.family_history
    ADD CONSTRAINT family_history_family_member_code_fkey
        FOREIGN KEY (family_member_code) REFERENCES public.family_relationship(code);
