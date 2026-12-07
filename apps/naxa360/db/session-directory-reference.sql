-- Server-only session directory, disposable reference.
begin;
create role n360_session_reader nologin;
grant usage on schema naxa360_ref to n360_session_reader;
create table naxa360_ref.identity_session(
 subject_id text not null, session_id text not null, tenant_id text not null, device_id text not null,
 active boolean not null, expires_at timestamptz not null check(isfinite(expires_at)),
 primary key(subject_id,session_id)
);
-- Dedicated trusted verifier login, not a browser/user role. No public grants.
alter table naxa360_ref.identity_session enable row level security;
create policy session_lookup on naxa360_ref.identity_session for select to n360_session_reader using(true);
grant select on naxa360_ref.identity_session to n360_session_reader;
revoke all on naxa360_ref.identity_session from public;
commit;
