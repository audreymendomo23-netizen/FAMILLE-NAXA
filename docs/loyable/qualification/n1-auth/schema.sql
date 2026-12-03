-- LOYABLE N1 candidate, ONLY local qualification. No shared schema changes.
begin;
create table public.ly_auth_orgs(id uuid primary key, name text not null, active boolean not null default true);
create table public.ly_auth_accounts(id uuid primary key, auth_user_id uuid not null unique references auth.users(id), login_id text not null unique check(login_id ~ '^LY-[A-Z0-9]{4,12}$'), auth_alias text not null unique, org_id uuid not null references public.ly_auth_orgs(id), display_name text not null, role_code text not null check(role_code in ('owner','manager','concierge','associate','tenant','publisher','support')), active boolean not null default true, password_change_required boolean not null default true, locale text not null default 'fr' check(locale in ('fr','en','ff-CM','ar')), accepted_legal_documents text[] not null default '{}', unique(id,org_id));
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

alter table public.ly_auth_accounts add column legal_test_until timestamptz, add column legal_test_ack_at timestamptz;
alter table public.ly_auth_accounts add column reset_pending boolean not null default false,add column discovery_completed boolean not null default false,add column tour_completed boolean not null default false;
create table public.ly_auth_operators(account_id uuid primary key references public.ly_auth_accounts(id),active boolean not null default true);
create table public.ly_auth_legal_documents(kind text not null check(kind in ('terms','privacy')),version text not null,locale text not null check(locale in ('fr','en','ff-CM','ar')),body text not null check(length(body)>0),approved boolean not null default false,primary key(kind,version,locale));
create table public.ly_auth_legal_acceptances(account_id uuid not null references public.ly_auth_accounts(id),kind text not null,version text not null,locale text not null,accepted_at timestamptz not null default now(),primary key(account_id,kind,version,locale),foreign key(kind,version,locale) references public.ly_auth_legal_documents(kind,version,locale));
alter table public.ly_auth_recovery drop constraint ly_auth_recovery_status_check;
alter table public.ly_auth_recovery add constraint ly_auth_recovery_status_check check(status in ('pending','processing','resolved','rejected','failed'));
alter table public.ly_auth_recovery add column operator_id uuid references public.ly_auth_accounts(id),add column identity_check_note text,add column attempt_id uuid;
create table public.ly_auth_audit(id uuid primary key default gen_random_uuid(),actor_id uuid not null references public.ly_auth_accounts(id),target_id uuid not null references public.ly_auth_accounts(id),action text not null,created_at timestamptz not null default now());
do $$declare t text;begin foreach t in array array['ly_auth_operators','ly_auth_legal_documents','ly_auth_legal_acceptances','ly_auth_audit'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select,insert,update,delete on public.%I to service_role',t);
end loop;end$$;
create function public.ly_auth_accept(p_account uuid,p_kind text,p_version text,p_locale text) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $$
begin
 if not exists(select 1 from public.ly_auth_accounts where id=p_account and active and not reset_pending and not password_change_required) or not exists(select 1 from public.ly_auth_legal_documents where kind=p_kind and version=p_version and locale=p_locale and approved) then return false; end if;
 insert into public.ly_auth_legal_acceptances(account_id,kind,version,locale) values(p_account,p_kind,p_version,p_locale) on conflict do nothing;
 update public.ly_auth_accounts set accepted_legal_documents=array(select distinct unnest(accepted_legal_documents||array[p_kind||':'||p_version])) where id=p_account;
 return true;
end$$;
create function public.ly_auth_recovery_begin(p_actor uuid,p_request uuid,p_attempt uuid,p_note text) returns uuid language plpgsql security invoker set search_path=pg_catalog,public as $$
declare target uuid; authid uuid;
begin
 select r.account_id,a.auth_user_id into target,authid from public.ly_auth_recovery r join public.ly_auth_accounts a on a.id=r.account_id join public.ly_auth_accounts op on op.id=p_actor where r.id=p_request and r.status='pending' and a.active and op.active and not op.password_change_required and not op.reset_pending and op.id<>a.id and ((op.role_code='support' and exists(select 1 from public.ly_auth_operators x where x.account_id=op.id and x.active)) or (op.role_code='owner' and op.org_id=a.org_id and a.role_code in ('manager','concierge','associate'))) for update of r,a;
 if target is null or length(trim(p_note))<10 or length(p_note)>500 then return null;end if;
 update public.ly_auth_recovery set status='processing',operator_id=p_actor,attempt_id=p_attempt,identity_check_note=p_note where id=p_request;
 update public.ly_auth_accounts set reset_pending=true,password_change_required=true where id=target;
 update public.ly_auth_devices set revoked=true,remember_device=false where account_id=target;
 insert into public.ly_auth_audit(actor_id,target_id,action) values(p_actor,target,'recovery.begin');
 return authid;
end$$;
create function public.ly_auth_recovery_finish(p_actor uuid,p_request uuid,p_attempt uuid,p_success boolean) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $$
declare target uuid;
begin
 update public.ly_auth_recovery set status=case when p_success then 'resolved' else 'failed' end where id=p_request and operator_id=p_actor and attempt_id=p_attempt and status='processing' returning account_id into target;
 if target is null then return false;end if;
 if p_success then update public.ly_auth_accounts set reset_pending=false where id=target;end if;
 insert into public.ly_auth_audit(actor_id,target_id,action) values(p_actor,target,case when p_success then 'recovery.resolved' else 'recovery.failed' end);
 return true;
end$$;
revoke all on function public.ly_auth_accept(uuid,text,text,text),public.ly_auth_recovery_begin(uuid,uuid,uuid,text),public.ly_auth_recovery_finish(uuid,uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.ly_auth_accept(uuid,text,text,text),public.ly_auth_recovery_begin(uuid,uuid,uuid,text),public.ly_auth_recovery_finish(uuid,uuid,uuid,boolean) to service_role;

-- Bootstrap is restricted to the server, after verified AAL2 and operator allowlist.
alter table public.ly_auth_audit add column verification_note text;
create function public.ly_auth_bootstrap_owner(p_actor uuid,p_org uuid,p_org_name text,p_id uuid,p_auth_id uuid,p_login text,p_alias text,p_name text,p_note text) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $$
begin
 if not exists(select 1 from public.ly_auth_accounts a join public.ly_auth_operators op on op.account_id=a.id join public.ly_auth_orgs o on o.id=a.org_id where a.id=p_actor and a.role_code='support' and a.active and o.active and op.active and not a.password_change_required and not a.reset_pending and a.discovery_completed and a.tour_completed and (a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'] or (a.role_code='owner' and a.legal_test_until>now() and a.legal_test_ack_at is not null))) or length(trim(p_org_name)) not between 1 and 160 or length(trim(p_name)) not between 1 and 120 or length(trim(p_note)) not between 10 and 500 then return false;end if;
 insert into public.ly_auth_orgs(id,name) values(p_org,p_org_name);
 insert into public.ly_auth_accounts(id,auth_user_id,login_id,auth_alias,org_id,display_name,role_code) values(p_id,p_auth_id,p_login,p_alias,p_org,p_name,'owner');
 insert into public.ly_auth_audit(actor_id,target_id,action,verification_note) values(p_actor,p_id,'provision.owner',p_note);
 return true;
end$$;
revoke all on function public.ly_auth_bootstrap_owner(uuid,uuid,text,uuid,uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function public.ly_auth_bootstrap_owner(uuid,uuid,text,uuid,uuid,text,text,text,text) to service_role;

-- N1 universal tenant identity. The personal auth namespace is never a landlord organization.
create table public.ly_auth_personal_tenants(account_id uuid primary key,personal_org_id uuid not null unique,foreign key(account_id,personal_org_id) references public.ly_auth_accounts(id,org_id));
create table public.ly_auth_tenant_memberships(id uuid primary key default gen_random_uuid(),tenant_id uuid not null references public.ly_auth_personal_tenants(account_id),landlord_org_id uuid not null references public.ly_auth_orgs(id),site_id uuid not null,created_by uuid not null references public.ly_auth_accounts(id),state text not null default 'pending' check(state in ('pending','active','declined','ended')),created_at timestamptz not null default now(),changed_at timestamptz not null default now(),foreign key(site_id,landlord_org_id) references public.ly_auth_sites(id,org_id));
create unique index ly_auth_tenant_membership_open on public.ly_auth_tenant_memberships(tenant_id,landlord_org_id,site_id) where state in ('pending','active');
create index ly_auth_tenant_membership_owner on public.ly_auth_tenant_memberships(landlord_org_id,state);
do $$declare t text;begin foreach t in array array['ly_auth_personal_tenants','ly_auth_tenant_memberships'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select,insert,update on public.%I to service_role',t);end loop;end$$;
create function public.ly_auth_tenant_invite(p_actor uuid,p_site uuid,p_login text) returns uuid language plpgsql security invoker set search_path=pg_catalog,public as $$
declare o uuid;t uuid;mid uuid;
begin
 select org_id into o from public.ly_auth_accounts where id=p_actor and role_code='owner' and active and not password_change_required and not reset_pending and discovery_completed and tour_completed and (accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'] or (role_code='owner' and legal_test_until>now() and legal_test_ack_at is not null));
 if o is null or not public.ly_bill_active(o) or not exists(select 1 from public.ly_auth_sites where id=p_site and org_id=o and active) then return null;end if;
 select a.id into t from public.ly_auth_accounts a join public.ly_auth_personal_tenants p on p.account_id=a.id and p.personal_org_id=a.org_id join public.ly_auth_orgs z on z.id=a.org_id where a.login_id=p_login and a.role_code='tenant' and a.active and z.active;
 if t is null then return null;end if;
 insert into public.ly_auth_tenant_memberships(tenant_id,landlord_org_id,site_id,created_by) values(t,o,p_site,p_actor) on conflict(tenant_id,landlord_org_id,site_id) where state in ('pending','active') do nothing returning id into mid;
 if mid is null then select id into mid from public.ly_auth_tenant_memberships where tenant_id=t and landlord_org_id=o and site_id=p_site and state in ('pending','active');else insert into public.ly_auth_audit(actor_id,target_id,action) values(p_actor,t,'tenant.membership.invited');end if;
 return mid;
end$$;
create function public.ly_auth_tenant_bootstrap(p_actor uuid,p_site uuid,p_org uuid,p_id uuid,p_auth uuid,p_login text,p_alias text,p_name text) returns uuid language plpgsql security invoker set search_path=pg_catalog,public as $$
declare m uuid;
begin
 if length(trim(p_name)) not between 1 and 120 then return null;end if;
 insert into public.ly_auth_orgs(id,name) values(p_org,'Espace personnel locataire');
 insert into public.ly_auth_accounts(id,auth_user_id,login_id,auth_alias,org_id,display_name,role_code) values(p_id,p_auth,p_login,p_alias,p_org,trim(p_name),'tenant');
 insert into public.ly_auth_personal_tenants(account_id,personal_org_id) values(p_id,p_org);
 m=public.ly_auth_tenant_invite(p_actor,p_site,p_login);
 if m is null then raise exception 'TENANT_PROVISION_DENIED';end if;
 return m;
end$$;
create function public.ly_auth_tenant_transition(p_actor uuid,p_membership uuid,p_action text) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $$
declare a public.ly_auth_accounts%rowtype;m public.ly_auth_tenant_memberships%rowtype;next_state text;
begin
 select * into a from public.ly_auth_accounts where id=p_actor and active and not password_change_required and not reset_pending and discovery_completed and tour_completed and (accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'] or (role_code='owner' and legal_test_until>now() and legal_test_ack_at is not null));
 if not found then return false;end if;
 select * into m from public.ly_auth_tenant_memberships where id=p_membership for update;
 if not found then return false;end if;
 if a.role_code='tenant' and m.tenant_id=a.id and exists(select 1 from public.ly_auth_personal_tenants where account_id=a.id and personal_org_id=a.org_id) then
  if p_action='accept' and m.state='pending' and public.ly_bill_active(m.landlord_org_id) and exists(select 1 from public.ly_auth_sites where id=m.site_id and org_id=m.landlord_org_id and active) then next_state='active';
  elsif p_action='decline' and m.state='pending' then next_state='declined';
  elsif p_action='end' and m.state='active' then next_state='ended';else return false;end if;
 elsif a.role_code='owner' and m.landlord_org_id=a.org_id and public.ly_bill_active(a.org_id) and p_action='end' and m.state in ('pending','active') then next_state='ended';else return false;end if;
 update public.ly_auth_tenant_memberships set state=next_state,changed_at=now() where id=m.id;
 insert into public.ly_auth_audit(actor_id,target_id,action) values(a.id,m.tenant_id,'tenant.membership.'||next_state);
 return true;
end$$;
revoke all on function public.ly_auth_tenant_invite(uuid,uuid,text),public.ly_auth_tenant_bootstrap(uuid,uuid,uuid,uuid,uuid,text,text,text),public.ly_auth_tenant_transition(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.ly_auth_tenant_invite(uuid,uuid,text),public.ly_auth_tenant_bootstrap(uuid,uuid,uuid,uuid,uuid,text,text,text),public.ly_auth_tenant_transition(uuid,uuid,text) to service_role;
-- Public orientation QR, not a credential or invitation. One active code per landlord.
create table public.ly_auth_landlord_qr(org_id uuid primary key references public.ly_auth_orgs(id),code uuid not null unique default gen_random_uuid(),active boolean not null default true,changed_at timestamptz not null default now());
alter table public.ly_auth_landlord_qr enable row level security;
revoke all on public.ly_auth_landlord_qr from public,anon,authenticated;
grant select,insert,update on public.ly_auth_landlord_qr to service_role;
create function public.ly_auth_landlord_qr_change(p_actor uuid,p_action text) returns uuid language plpgsql security invoker set search_path=pg_catalog,public as $$
declare o uuid;c uuid;
begin
 select a.org_id into o from public.ly_auth_accounts a join public.ly_auth_orgs z on z.id=a.org_id where a.id=p_actor and a.role_code='owner' and a.active and z.active and not a.password_change_required and not a.reset_pending and a.discovery_completed and a.tour_completed and (a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'] or (a.role_code='owner' and a.legal_test_until>now() and a.legal_test_ack_at is not null));
 if o is null then return null;end if;
 if p_action='revoke' then
  update public.ly_auth_landlord_qr set active=false,changed_at=now() where org_id=o and active returning code into c;
  if c is not null then insert into public.ly_auth_audit(actor_id,target_id,action) values(p_actor,p_actor,'landlord.qr.revoked');end if;
  return c;
 end if;
 if p_action not in ('generate','rotate') or not public.ly_bill_active(o) then return null;end if;
 if p_action='generate' then
  insert into public.ly_auth_landlord_qr(org_id) values(o) on conflict(org_id) do update set code=case when public.ly_auth_landlord_qr.active then public.ly_auth_landlord_qr.code else gen_random_uuid() end,active=true,changed_at=now() returning code into c;
 else
  insert into public.ly_auth_landlord_qr(org_id) values(o) on conflict(org_id) do update set code=gen_random_uuid(),active=true,changed_at=now() returning code into c;
 end if;
 insert into public.ly_auth_audit(actor_id,target_id,action) values(p_actor,p_actor,'landlord.qr.'||p_action);
 return c;
end$$;
revoke all on function public.ly_auth_landlord_qr_change(uuid,text) from public,anon,authenticated;
grant execute on function public.ly_auth_landlord_qr_change(uuid,text) to service_role;
-- Sticker funding is a verified administrative attestation, not a payment transaction.
create table public.ly_auth_sticker_funding(org_id uuid primary key references public.ly_auth_orgs(id),mode text not null check(mode in ('owner','naxa')),verified_by uuid not null references public.ly_auth_accounts(id),verified_at timestamptz not null default now());
alter table public.ly_auth_sticker_funding enable row level security;
revoke all on public.ly_auth_sticker_funding from public,anon,authenticated;
grant select,insert,update on public.ly_auth_sticker_funding to service_role;
create function public.ly_auth_sticker_funding_set(p_actor uuid,p_login text,p_mode text,p_note text) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $$
declare t public.ly_auth_accounts%rowtype;
begin
 if p_mode not in ('owner','naxa') or length(trim(p_note)) not between 10 and 500 or not exists(select 1 from public.ly_auth_accounts a join public.ly_auth_operators o on o.account_id=a.id join public.ly_auth_orgs z on z.id=a.org_id where a.id=p_actor and a.role_code='support' and a.active and o.active and z.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and (a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'] or (a.role_code='owner' and a.legal_test_until>now() and a.legal_test_ack_at is not null))) then return false;end if;
 select a.* into t from public.ly_auth_accounts a join public.ly_auth_orgs z on z.id=a.org_id where a.login_id=p_login and a.role_code='owner' and a.active and z.active;
 if not found then return false;end if;
 insert into public.ly_auth_sticker_funding(org_id,mode,verified_by) values(t.org_id,p_mode,p_actor) on conflict(org_id) do update set mode=excluded.mode,verified_by=excluded.verified_by,verified_at=now();
 insert into public.ly_auth_audit(actor_id,target_id,action,verification_note) values(p_actor,t.id,'sticker.funding.'||p_mode,trim(p_note));
 return true;
end$$;
revoke all on function public.ly_auth_sticker_funding_set(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.ly_auth_sticker_funding_set(uuid,text,text,text) to service_role;
commit;
