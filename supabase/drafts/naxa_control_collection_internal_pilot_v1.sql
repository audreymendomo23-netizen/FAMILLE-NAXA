-- Internal payment pilot: dedicated NAXA beneficiary identity and per-product account allowlist.
-- No activation of a destination, no credit evidence, no native payment mutation.
begin;
set local lock_timeout='2s';
set local statement_timeout='30s';
do $guard$ begin
 if exists(select 1 from naxa_control_private.collection_naxa_binding)
 or exists(select 1 from naxa_control_private.collection_receiver_versions where purpose='subscription') then
 raise exception 'EXISTING_RECEIVER_CONFIGURATION';end if;
 if (select count(*) from naxa_control_private.operators o join auth.users u on u.id=o.user_id where o.active and o.role_code='administrator' and u.email_confirmed_at is not null and u.raw_app_meta_data->>'app_code'='naxa-control')<>1 then raise exception 'ADMIN_IDENTITY_NOT_UNIQUE';end if;
end $guard$;
create table naxa_control_private.collection_internal_receivers(
 id uuid primary key default gen_random_uuid(),
 code text not null unique check(code='naxa-subscriptions'),
 created_by uuid not null references auth.users(id) on delete restrict,
 created_at timestamptz not null default now()
);
alter table naxa_control_private.collection_internal_receivers enable row level security;
alter table naxa_control_private.collection_internal_receivers force row level security;
revoke all on naxa_control_private.collection_internal_receivers from public,anon,authenticated,service_role;
alter table naxa_control_private.collection_naxa_binding drop constraint collection_naxa_binding_receiver_id_fkey;
alter table naxa_control_private.collection_naxa_binding add constraint collection_naxa_binding_receiver_id_fkey foreign key(receiver_id) references naxa_control_private.collection_internal_receivers(id) on delete restrict;
create table naxa_control_private.collection_pilot_accounts(
 product text not null check(product in ('loyable','bootik','naxa-services','grillad','zipple')),
 actor_id uuid not null references auth.users(id) on delete restrict,
 org_id uuid not null,
 approved_by uuid not null references auth.users(id) on delete restrict,
 approved_at timestamptz not null default now(),
 expires_at timestamptz not null,
 revoked_at timestamptz,
 check(expires_at>approved_at and expires_at<=approved_at+interval '7 days'),
 primary key(product,actor_id,org_id)
);
alter table naxa_control_private.collection_pilot_accounts enable row level security;
alter table naxa_control_private.collection_pilot_accounts force row level security;
revoke all on naxa_control_private.collection_pilot_accounts from public,anon,authenticated,service_role;
-- The existing operator_role and staff_password_session implement the native, fresh-password admin policy.
create or replace function naxa_control_private.collection_admin_receiver() returns uuid
language plpgsql stable security definer set search_path=pg_catalog as $$
declare r uuid; s uuid;
begin
 if auth.uid() is null or naxa_control_private.operator_role() is distinct from 'administrator' then raise exception 'COLLECTION_ACCESS_DENIED' using errcode='42501';end if;
 if auth.jwt()->>'aal' is distinct from 'aal2' then
  if auth.jwt()->>'aal' is distinct from 'aal1' or coalesce(auth.jwt()->>'session_id','') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then raise exception 'COLLECTION_ACCESS_DENIED' using errcode='42501';end if;
  s:=(auth.jwt()->>'session_id')::uuid;
  if not naxa_control_private.staff_password_session(auth.uid(),s) then raise exception 'COLLECTION_ACCESS_DENIED' using errcode='42501';end if;
 end if;
 select receiver_id into r from naxa_control_private.collection_naxa_binding where singleton;
 if r is null then raise exception 'COLLECTION_NOT_CONFIGURED' using errcode='55000';end if;
 return r;
end $$;
-- Native account membership: no role is granted or modified by pilot enrollment.
create function naxa_control_private.collection_pilot_native_member(p_product text,p_actor uuid,p_org uuid) returns boolean
language sql stable set search_path=pg_catalog as $$
 select case p_product
 when 'loyable' then exists(select 1 from public.ly_auth_accounts a where a.auth_user_id=p_actor and a.org_id=p_org and a.active and not a.reset_pending and not a.password_change_required and a.role_code in ('owner','landlord'))
 when 'bootik' then exists(select 1 from bootik.bk_members m join famille_core.applications a on a.id=m.app_id where m.user_id=p_actor and m.organization_id=p_org and m.active and a.code='bootik')
 when 'zipple' then exists(select 1 from public.zp_members m where m.auth_user_id=p_actor and m.org_id=p_org and m.active and not m.reset_pending)
 when 'naxa-services' then exists(select 1 from public.ns_accounts a join public.ns_members m on m.account_id=a.id where a.auth_user_id=p_actor and m.org_id=p_org and a.status='active' and not a.password_change_required and m.status='active')
 when 'grillad' then exists(select 1 from famille_core.memberships m join famille_core.applications a on a.id=m.app_id where m.user_id=p_actor and m.organization_id=p_org and m.status='active' and a.code='grillad')
 else false end
$$;
create function naxa_control_private.collection_pilot_allowed(p_product text,p_actor uuid,p_org uuid) returns boolean
language sql stable set search_path=pg_catalog as $$
 select exists(select 1 from naxa_control_private.collection_pilot_accounts p join naxa_control_private.operators o on o.user_id=p.approved_by where p.product=p_product and p.actor_id=p_actor and p.org_id=p_org and p.revoked_at is null and p.expires_at>now() and o.active and o.role_code='administrator')
 and naxa_control_private.collection_pilot_native_member(p_product,p_actor,p_org)
$$;
create function naxa_control_private.collection_admin_pilot_enroll(p_product text,p_actor uuid,p_org uuid,p_days integer) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
begin
 perform naxa_control_private.collection_admin_receiver();
 if p_product is null or p_actor is null or p_org is null or p_days is null or p_days not between 1 and 7 or not naxa_control_private.collection_pilot_native_member(p_product,p_actor,p_org) then raise exception 'PILOT_ACCOUNT_NOT_ELIGIBLE' using errcode='22023';end if;
 insert into naxa_control_private.collection_pilot_accounts(product,actor_id,org_id,approved_by,expires_at) values(p_product,p_actor,p_org,auth.uid(),now()+make_interval(days=>p_days))
 on conflict(product,actor_id,org_id) do update set approved_by=excluded.approved_by,approved_at=now(),expires_at=excluded.expires_at,revoked_at=null;
 return true;
end $$;
create function naxa_control_private.collection_admin_pilot_revoke(p_product text,p_actor uuid,p_org uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
begin
 perform naxa_control_private.collection_admin_receiver();
 update naxa_control_private.collection_pilot_accounts set revoked_at=now() where product=p_product and actor_id=p_actor and org_id=p_org and revoked_at is null;
 return found;
end $$;
create function public.naxa_control_collection_pilot_enroll(p_product text,p_actor uuid,p_org uuid,p_days integer) returns boolean
language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.collection_admin_pilot_enroll(p_product,p_actor,p_org,p_days)$$;
create function public.naxa_control_collection_pilot_revoke(p_product text,p_actor uuid,p_org uuid) returns boolean
language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.collection_admin_pilot_revoke(p_product,p_actor,p_org)$$;
revoke all on function naxa_control_private.collection_pilot_native_member(text,uuid,uuid),naxa_control_private.collection_pilot_allowed(text,uuid,uuid),naxa_control_private.collection_admin_pilot_enroll(text,uuid,uuid,integer),naxa_control_private.collection_admin_pilot_revoke(text,uuid,uuid),public.naxa_control_collection_pilot_enroll(text,uuid,uuid,integer),public.naxa_control_collection_pilot_revoke(text,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.collection_admin_pilot_enroll(text,uuid,uuid,integer),naxa_control_private.collection_admin_pilot_revoke(text,uuid,uuid),public.naxa_control_collection_pilot_enroll(text,uuid,uuid,integer),public.naxa_control_collection_pilot_revoke(text,uuid,uuid) to authenticated;
-- Existing destination configuration is imported only after all three native products agree.
-- No personal values are committed in this file; no 'verified' event or active pointer is created.
do $seed$
declare a uuid; r uuid; n integer;
begin
 select o.user_id into strict a from naxa_control_private.operators o join auth.users u on u.id=o.user_id where o.active and o.role_code='administrator' and u.email_confirmed_at is not null and u.raw_app_meta_data->>'app_code'='naxa-control';
 insert into naxa_control_private.collection_internal_receivers(code,created_by) values('naxa-subscriptions',a) returning id into r;
 insert into naxa_control_private.collection_naxa_binding(singleton,receiver_id) values(true,r);
 insert into naxa_control_private.collection_receiver_versions(purpose,receiver_id,provider,version,mode,beneficiary,phone,merchant_code,created_by)
 select 'subscription',r,d.channel,1,'merchant',btrim(d.beneficiary),d.destination_reference,d.merchant_code,a
 from public.ns_subscription_destinations d
 where d.channel in ('orange_money','mtn_momo') and not d.active and d.destination_reference~'^6[0-9]{8}$' and d.merchant_code~'^[0-9]{6}$'
 and exists(select 1 from bootik.bk_payment_destinations b where b.channel=d.channel and not b.active and b.reference in(d.destination_reference,d.merchant_code) and upper(btrim(b.beneficiary))=upper(btrim(d.beneficiary)))
 and exists(select 1 from grillad_private.subscription_destinations g where g.channel=d.channel and not g.enabled and g.reference in(d.destination_reference,d.merchant_code) and upper(btrim(g.beneficiary))=upper(btrim(d.beneficiary)));
 get diagnostics n=row_count;
 if n<>2 then raise exception 'DESTINATION_CONFIG_DISAGREEMENT';end if;
 if (select count(distinct provider) from naxa_control_private.collection_receiver_versions where receiver_id=r)<>2 then raise exception 'PROVIDERS_NOT_UNIQUE';end if;
end $seed$;
commit;
