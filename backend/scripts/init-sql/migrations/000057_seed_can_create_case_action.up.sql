-- can_create_case gates the case creation form at the proband's organization. The default
-- prescriber role that grants it is seeded per tenant by create-tenant and refresh-tenants.
-- Data-safe and idempotent.

INSERT INTO public.action (code, scope, grantable, name_en, name_fr, description_en, description_fr) VALUES
    ('can_create_case', 'org', true,
     'Create cases',
     'Créer des cas',
     'Create cases and their drafts for the patients of the organization.',
     'Créer des cas et leurs brouillons pour les patients de l''organisation.')
ON CONFLICT (code) DO NOTHING;
