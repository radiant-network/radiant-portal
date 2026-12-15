INSERT INTO public.sample_type (code, name_en) VALUES ('cns', 'Central Nervous System') ON CONFLICT (code) DO NOTHING;
