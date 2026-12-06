-- Isolated synthetic data; never run on production.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
create schema auth;
create schema naxa_control_private;
create table auth.users(id uuid primary key,email_confirmed_at timestamptz,raw_app_meta_data jsonb);
create table auth.sessions(id uuid primary key,user_id uuid,aal text,created_at timestamptz,not_after timestamptz);
create table auth.mfa_amr_claims(session_id uuid,authentication_method text,created_at timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$select current_setting('request.jwt.claims',true)::jsonb$$;
create function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
create table naxa_control_private.operators(user_id uuid primary key,role_code text,active boolean,sessions_valid_after timestamptz);
create table naxa_control_private.password_lifecycle(user_id uuid primary key,state text,generation uuid,expires_at timestamptz,changed_at timestamptz);
create table naxa_control_private.client_provision_requests(id uuid,actor uuid,state text);
create function naxa_control_private.operator_eligible(p_user uuid) returns boolean language sql stable as $$select exists(select 1 from naxa_control_private.operators where user_id=p_user and active)$$;
create function naxa_control_private.session_allowed() returns boolean language sql stable as $$select exists(select 1 from naxa_control_private.operators o join auth.sessions s on s.user_id=o.user_id where o.user_id=auth.uid() and o.active and auth.jwt()->>'aal' in ('aal1','aal2') and s.id::text=auth.jwt()->>'session_id' and (o.sessions_valid_after is null or s.created_at>o.sessions_valid_after))$$;
