-- Access audit log: every change of users, tenant, organization, role, role_action and user_role.
-- A migration that writes one of these tables sets app.actor to 'migration', as below: without it,
-- its entries read 'db:<session_user>'. The whole file runs in one transaction, so no change can
-- fall between the snapshot and the first recorded change.
SELECT set_config('app.actor', 'migration', true);

-- Seeded before the triggers exist, so the new grants enter the log once, in the snapshot.
INSERT INTO public.action (code, scope, grantable, name_en, name_fr, description_en, description_fr) VALUES
    ('can_see_auth_audit_log', 'tenant', true,
     'See access history',
     'Consulter l''historique des accès',
     'See the history of the network''s access changes: members, roles and organizations.',
     'Consulter l''historique des changements d''accès du réseau : membres, rôles et organisations.')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.role_action (tenant_code, role_code, action_code)
SELECT r.tenant_code, r.code, 'can_see_auth_audit_log'
FROM public.role r
WHERE r.code = 'tenant_admin' AND r.is_default
ON CONFLICT (tenant_code, role_code, action_code) DO NOTHING;

-- No foreign key: an entry outlives its tenant.
CREATE TABLE public.auth_audit_log (
    id             bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    changed_at     timestamptz NOT NULL DEFAULT now(),
    transaction_id bigint      NOT NULL DEFAULT txid_current(),
    tenant_code    varchar(50),
    table_name     text        NOT NULL,
    operation      text        NOT NULL CHECK (operation IN ('insert', 'update', 'delete', 'snapshot')),
    row_key        jsonb       NOT NULL,
    actor          text        NOT NULL,
    request_id     text,
    old_row        jsonb,
    new_row        jsonb
);

CREATE INDEX ix_auth_audit_log_tenant_changed_at ON public.auth_audit_log (tenant_code, changed_at);

CREATE FUNCTION public.auth_audit_write(tbl text, op text, old_row jsonb, new_row jsonb) RETURNS void
    LANGUAGE plpgsql
AS $$
DECLARE
    r jsonb;
BEGIN
    -- The log is kept forever, so it holds no name and no email address.
    IF tbl = 'users' THEN
        old_row := CASE WHEN old_row IS NOT NULL THEN jsonb_build_object('user_id', old_row -> 'user_id') END;
        new_row := CASE WHEN new_row IS NOT NULL THEN jsonb_build_object('user_id', new_row -> 'user_id') END;
    ELSIF tbl = 'organization' THEN
        old_row := old_row - 'notification_emails';
        new_row := new_row - 'notification_emails';
    END IF;
    IF op = 'update' AND old_row = new_row THEN
        RETURN;
    END IF;
    r := COALESCE(new_row, old_row);
    INSERT INTO public.auth_audit_log (tenant_code, table_name, operation, row_key, actor, request_id, old_row, new_row)
    VALUES (
        CASE tbl WHEN 'users' THEN NULL WHEN 'tenant' THEN r ->> 'code' ELSE r ->> 'tenant_code' END,
        tbl,
        op,
        CASE tbl
            WHEN 'users' THEN jsonb_build_object('user_id', r -> 'user_id')
            WHEN 'tenant' THEN jsonb_build_object('code', r -> 'code')
            WHEN 'role_action' THEN jsonb_build_object('tenant_code', r -> 'tenant_code', 'role_code', r -> 'role_code',
                                                       'action_code', r -> 'action_code')
            -- user_role has no primary key: its key is the columns of its two unique indexes.
            WHEN 'user_role' THEN jsonb_build_object('user_id', r -> 'user_id', 'tenant_code', r -> 'tenant_code',
                                                     'org_code', r -> 'org_code', 'role_code', r -> 'role_code')
            ELSE jsonb_build_object('tenant_code', r -> 'tenant_code', 'code', r -> 'code')
        END,
        COALESCE(NULLIF(current_setting('app.actor', true), ''), 'db:' || session_user),
        NULLIF(current_setting('app.request_id', true), ''),
        old_row,
        new_row);
END;
$$;

CREATE FUNCTION public.auth_audit_row() RETURNS trigger
    LANGUAGE plpgsql
AS $$
BEGIN
    PERFORM public.auth_audit_write(TG_TABLE_NAME, lower(TG_OP),
                                    CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) END,
                                    CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) END);
    RETURN NULL;
END;
$$;

-- TRUNCATE fires no row trigger: record each row about to go.
CREATE FUNCTION public.auth_audit_truncate() RETURNS trigger
    LANGUAGE plpgsql
AS $$
DECLARE
    r jsonb;
BEGIN
    FOR r IN EXECUTE format('SELECT to_jsonb(t) FROM %I.%I t', TG_TABLE_SCHEMA, TG_TABLE_NAME) LOOP
        PERFORM public.auth_audit_write(TG_TABLE_NAME, 'delete', r, NULL);
    END LOOP;
    RETURN NULL;
END;
$$;

CREATE FUNCTION public.auth_audit_log_guard() RETURNS trigger
    LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'auth_audit_log is append only: % refused', TG_OP;
END;
$$;

CREATE TRIGGER trg_auth_audit AFTER INSERT OR UPDATE OR DELETE ON public.users FOR EACH ROW EXECUTE FUNCTION public.auth_audit_row();
CREATE TRIGGER trg_auth_audit AFTER INSERT OR UPDATE OR DELETE ON public.tenant FOR EACH ROW EXECUTE FUNCTION public.auth_audit_row();
CREATE TRIGGER trg_auth_audit AFTER INSERT OR UPDATE OR DELETE ON public.organization FOR EACH ROW EXECUTE FUNCTION public.auth_audit_row();
CREATE TRIGGER trg_auth_audit AFTER INSERT OR UPDATE OR DELETE ON public.role FOR EACH ROW EXECUTE FUNCTION public.auth_audit_row();
CREATE TRIGGER trg_auth_audit AFTER INSERT OR UPDATE OR DELETE ON public.role_action FOR EACH ROW EXECUTE FUNCTION public.auth_audit_row();
CREATE TRIGGER trg_auth_audit AFTER INSERT OR UPDATE OR DELETE ON public.user_role FOR EACH ROW EXECUTE FUNCTION public.auth_audit_row();

CREATE TRIGGER trg_auth_audit_truncate BEFORE TRUNCATE ON public.users FOR EACH STATEMENT EXECUTE FUNCTION public.auth_audit_truncate();
CREATE TRIGGER trg_auth_audit_truncate BEFORE TRUNCATE ON public.tenant FOR EACH STATEMENT EXECUTE FUNCTION public.auth_audit_truncate();
CREATE TRIGGER trg_auth_audit_truncate BEFORE TRUNCATE ON public.organization FOR EACH STATEMENT EXECUTE FUNCTION public.auth_audit_truncate();
CREATE TRIGGER trg_auth_audit_truncate BEFORE TRUNCATE ON public.role FOR EACH STATEMENT EXECUTE FUNCTION public.auth_audit_truncate();
CREATE TRIGGER trg_auth_audit_truncate BEFORE TRUNCATE ON public.role_action FOR EACH STATEMENT EXECUTE FUNCTION public.auth_audit_truncate();
CREATE TRIGGER trg_auth_audit_truncate BEFORE TRUNCATE ON public.user_role FOR EACH STATEMENT EXECUTE FUNCTION public.auth_audit_truncate();

-- Statement level, so that an UPDATE or DELETE matching no row fails too.
CREATE TRIGGER trg_auth_audit_log_guard BEFORE UPDATE OR DELETE OR TRUNCATE ON public.auth_audit_log
    FOR EACH STATEMENT EXECUTE FUNCTION public.auth_audit_log_guard();

SELECT public.auth_audit_write('users', 'snapshot', NULL, to_jsonb(t)) FROM public.users t;
SELECT public.auth_audit_write('tenant', 'snapshot', NULL, to_jsonb(t)) FROM public.tenant t;
SELECT public.auth_audit_write('organization', 'snapshot', NULL, to_jsonb(t)) FROM public.organization t;
SELECT public.auth_audit_write('role', 'snapshot', NULL, to_jsonb(t)) FROM public.role t;
SELECT public.auth_audit_write('role_action', 'snapshot', NULL, to_jsonb(t)) FROM public.role_action t;
SELECT public.auth_audit_write('user_role', 'snapshot', NULL, to_jsonb(t)) FROM public.user_role t;
