-- LOYABLE N1 candidate, ONLY local qualification. No shared schema changes.
begin;
create table public.ly_auth_orgs(id uuid primary key, name text not null, active boolean not null default true);
create table public.ly_auth_accounts(id uuid primary key, auth_user_id uuid not null unique references auth.users(id), login_id text not null unique check(login_id ~ '^LY-[A-Z0-9]{4,12}$'), auth_alias text not null unique, org_id uuid not null references public.ly_auth_orgs(id), display_name text not null, role_code text not null check(role_code in ('owner','manager','concierge','tenant','publisher','support')), active boolean not null default true, password_change_required boolean not null default true, locale text not null default 'fr' check(locale in ('fr','en','ff-CM')), accepted_legal_documents text[] not null default '{}', unique(id,org_id));
create table public.ly_auth_sites(id uuid primary key, org_id uuid not null references public.ly_auth_orgs(id), name text not null, active boolean not null default true, unique(id,org_id));
create table public.ly_auth_scopes(account_id uuid not null, org_id uuid not null,site_id uuid not null, primary key(account_id,site_id), foreign key(account_id,org_id) references public.ly_auth_accounts(id,org_id), foreign key(site_id,org_id) references public.ly_auth_sites(id,org_id));
create table public.ly_auth_devices(id uuid primary key default gen_random_uuid(),account_id uuid not null references public.ly_auth_accounts(id),installation_id uuid not null,session_id uuid not null,refresh_hash text not null unique,remember_device boolean not null default false,revoked boolean not null default false,unique(account_id,installation_id));
create table public.ly_auth_rate(bucket text primary key,window_start timestamptz not null,attempts integer not null);
create table public.ly_auth_recovery(id uuid primary key default gen_random_uuid(),account_id uuid not null references public.ly_auth_accounts(id),note text not null,created_at timestamptz not null default now(),status text not null default 'pending' check(status in ('pending','resolved','rejected')));
do $$declare t text;begin foreach t in array array['ly_auth_orgs','ly_auth_accounts','ly_auth_sites','ly_auth_scopes','ly_auth_devices','ly_auth_rate','ly_auth_recovery'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select,insert,update,delete on public.%I to service_role',t);
end loop;end$$;
create function public.ly_auth_rate_limit(p_bucket text) returns boolean language sql security invoker set search_path=pg_catalog,public as $$
insert into public.ly_auth_rate as w values(p_bucket,now(),1) on conflict(bucket) do update set window_start=case when w.window_start<=now()-interval '15 minutes' then now() else w.window_start end,attempts=case when w.window_start<=now()-interval '15 minutes' then 1 else least(w.attempts+1,1000000) end returning attempts<=5
$$;
-- Compare-and-swap before calling GoTrue refresh. Failed/interrupted rotations require fresh login.
create function public.ly_auth_claim_refresh(p_hash text,p_installation uuid,p_claim text) returns uuid language sql security invoker set search_path=pg_catalog,public as $$
update public.ly_auth_devices d set refresh_hash=p_claim where d.refresh_hash=p_hash and d.installation_id=p_installation and not d.revoked and d.remember_device and exists(select 1 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id where a.id=d.account_id and a.active and o.active) returning d.id
$$;
revoke all on function public.ly_auth_rate_limit(text),public.ly_auth_claim_refresh(text,uuid,text) from public,anon,authenticated;
grant execute on function public.ly_auth_rate_limit(text),public.ly_auth_claim_refresh(text,uuid,text) to service_role;
commit;
