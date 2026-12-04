-- Release candidate. Apply only with the approved document catalogue and matching gateway.
begin;
create schema if not exists ly_entry_private;
revoke all on schema ly_entry_private from public, anon, authenticated, service_role;

create table ly_entry_private.notices (
 account_id uuid not null references public.ly_auth_accounts(id),
 version text not null,
 locale text not null,
 terms_accepted_at timestamptz not null,
 privacy_acknowledged_at timestamptz not null,
 primary key(account_id,version,locale)
);
alter table ly_entry_private.notices enable row level security;
revoke all on ly_entry_private.notices from public, anon, authenticated, service_role;

create function public.ly_auth_record_entry_notice(p_account uuid,p_auth_user uuid,p_session uuid,p_version text,p_locale text)
returns boolean language plpgsql security definer set search_path=pg_catalog as $$
declare approved_count integer;
begin
 if p_version is distinct from '2026-11-v1' or p_locale is null or p_locale not in ('fr','en','ff-CM','ar') then return false;end if;
 if not exists(
  select 1 from public.ly_auth_accounts a
  join auth.sessions s on s.user_id=a.auth_user_id
  where a.id=p_account and a.auth_user_id=p_auth_user and a.active and not a.reset_pending
   and s.id=p_session and (s.not_after is null or s.not_after>now())
 ) then return false;end if;
 select count(*) into approved_count from (
  select kind from public.ly_auth_legal_documents
  where kind in ('terms','privacy') and version=p_version and locale=p_locale
   and approved and body ~ '[^[:space:]]' and length(body)<=100000
  for share
 ) documents;
 if approved_count<>2 then return false;end if;
 insert into ly_entry_private.notices(account_id,version,locale,terms_accepted_at,privacy_acknowledged_at)
 values(p_account,p_version,p_locale,transaction_timestamp(),transaction_timestamp())
 on conflict do nothing;
 return true;
end
$$;
revoke all on function public.ly_auth_record_entry_notice(uuid,uuid,uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.ly_auth_record_entry_notice(uuid,uuid,uuid,text,text) to service_role;
commit;
