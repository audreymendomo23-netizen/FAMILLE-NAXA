\set ON_ERROR_STOP on
create extension if not exists pgcrypto;
do $$ begin if not exists(select 1 from pg_roles where rolname='anon') then create role anon nologin; end if; if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if; end $$;
create schema if not exists auth;
create table if not exists auth.users(id uuid primary key,email text unique);
create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;
create table if not exists auth.sessions(id uuid primary key,user_id uuid not null,tag text,created_at timestamptz default now());
create schema if not exists famille_test;

-- Test-only equivalent of Supabase auth.jwt(), reading simulated signed claims.
create or replace function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb)
$$;
grant execute on function auth.jwt() to authenticated;

-- Local test analogue of Auth-owned app_metadata (never client-writable in production).
alter table auth.users add column if not exists raw_app_meta_data jsonb not null default '{}'::jsonb;
