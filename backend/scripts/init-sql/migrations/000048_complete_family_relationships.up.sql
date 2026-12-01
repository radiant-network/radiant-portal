-- Codes are stored as the QLIN bridge sends them, typo 'daugther' included.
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
    ('daugther', 'Daughter'),
    ('grandson', 'Grandson'),
    ('granddaughter', 'Granddaughter'),
    ('other', 'Other')
ON CONFLICT (code) DO NOTHING;

-- Older family histories may hold an English label ('maternal grandmother') or a miscased code: store the code.
UPDATE public.family_history fh
SET family_member_code = fr.code
FROM public.family_relationship fr
WHERE fh.family_member_code <> fr.code
  AND lower(trim(fh.family_member_code)) IN (lower(fr.code), lower(fr.name_en));

ALTER TABLE public.family_history
    ADD CONSTRAINT family_history_family_member_code_fkey
        FOREIGN KEY (family_member_code) REFERENCES public.family_relationship(code);
