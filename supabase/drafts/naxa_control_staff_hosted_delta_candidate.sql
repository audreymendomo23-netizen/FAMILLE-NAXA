-- RELEASE CANDIDATE ONLY — DO NOT APPLY before final CI, backup, rollback and preview approval.
-- Generated from existing qualified drafts at a47bec04. No unrelated product migration.
-- The operator must explicitly set the session approval flag; baseline hashes are mandatory.
begin;
do $release$
declare e record; oid0 oid;
begin
 if current_setting('naxa_control.staff_release_approved',true) is distinct from 'yes' then raise exception 'CONTROL_RELEASE_NOT_APPROVED';end if;
 perform pg_advisory_xact_lock(21439,4201);
 lock table naxa_control_private.operators,naxa_control_private.staff_requests in share row exclusive mode;
 if exists(select 1 from naxa_control_private.operators where role_code in ('finance','support')) or exists(select 1 from naxa_control_private.staff_requests where role_code in ('finance','support')) then raise exception 'CONTROL_RELEASE_BASELINE_DATA_CHANGED';end if;
 if to_regclass('naxa_control_private.scoped_staff_password_grants') is not null then raise exception 'CONTROL_RELEASE_ALREADY_INSTALLED';end if;
 for e in select * from (values
 ('naxa_control_private.ba_commissions(uuid)','6e20cfb1b11b032f758330ef3b12763c'),
 ('naxa_control_private.billing_reconciliation(uuid)','e098da2d5bc6624d7ad3d979cef1d305'),
 ('naxa_control_private.chat_agent(text,uuid,uuid,text)','aab59f7e66c10126ca227cb1c674fac3'),
 ('naxa_control_private.operator_role()','2f49567b8831f9aa06565d5683652dc4'),
 ('naxa_control_private.password_pending_identity(uuid)','f4b64c59df95e299f46473027028a97d'),
 ('naxa_control_private.password_status()','9a738d573d35fa829173c38c4136b0e5'),
 ('naxa_control_private.scoped_active_app(uuid)','969e9d715b00715f77010619ef526b18'),
 ('naxa_control_private.staff_bind(uuid,uuid,text)','171684ec1ca3f31a9d576a719f71b030'),
 ('naxa_control_private.staff_dashboard(uuid)','4f4fc1d9e0bb5fe7beb22127b242dce4'),
 ('naxa_control_private.staff_password_session(uuid,uuid)','d31707486dff5d2830350eac5206c0af'),
 ('naxa_control_private.ticket_transition(uuid,text,text,text)','f1643387702008824bce6f353f79fcd0')) v(signature,expected_hash) loop
  oid0:=to_regprocedure(e.signature);
  if oid0 is null or md5(pg_get_functiondef(oid0)) is distinct from e.expected_hash then raise exception 'CONTROL_RELEASE_BASELINE_DRIFT: %',e.signature;end if;
  if has_function_privilege('anon',oid0,'EXECUTE') then raise exception 'CONTROL_RELEASE_UNEXPECTED_ANON: %',e.signature;end if;
 end loop;
end $release$;
create or replace function naxa_control_private.scoped_active_app(p_app uuid) returns boolean
language sql stable security definer set search_path=pg_catalog as $$
 select p_app is not null and naxa_control_private.operator_role() in ('finance','support') and exists(
 select 1 from naxa_control_private.operator_app_scopes s join famille_core.applications a on a.id=s.app_id
 where s.user_id=auth.uid() and s.app_id=p_app and s.revoked_at is null and a.status='active')
 -- Product-wide records cannot enforce a territorial subdivision. Fail closed for
 -- explicitly restricted Finance/Support operators; preserve legacy unpartitioned
 -- operators only when they already have an explicit active product assignment.
 and not exists(select 1 from naxa_control_private.operator_territories t
 where t.user_id=auth.uid() and (t.region_code is distinct from 'ALL' or t.territory is not null))
$$;
create or replace function naxa_control_private.chat_agent(p_action text,p_thread uuid,p_message uuid,p_body text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if naxa_control_private.operator_role() is distinct from 'support' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_action='list' then
  return coalesce((select jsonb_agg(to_jsonb(t) order by t.updated_at desc,t.id) from
   (select c.id,c.product,c.updated_at from naxa_control_private.chat_threads c
    join famille_core.applications a on a.code=c.product
    where c.expires_at>now() and naxa_control_private.scoped_active_app(a.id)
    order by c.updated_at desc,c.id limit 100)t),'[]'::jsonb);
 end if;
 -- Serialize against scope governance changes using the existing boundary lock.
 perform pg_advisory_xact_lock(21439,4201);
 if naxa_control_private.operator_role() is distinct from 'support' or not exists(
  select 1 from naxa_control_private.chat_threads c join famille_core.applications a on a.code=c.product
  where c.id=p_thread and c.expires_at>now() and naxa_control_private.scoped_active_app(a.id)
 ) then raise exception 'CHAT_DENIED' using errcode='42501';end if;
 if p_action='read' then return naxa_control_private.chat_transcript(p_thread);
 elsif p_action='reply' then return naxa_control_private.chat_add(p_thread,p_message,p_body,'support',auth.uid());
 else raise exception 'CHAT_INVALID' using errcode='22023';end if;
end $$;
create or replace function naxa_control_private.billing_reconciliation(p_app uuid default null) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare r text:=naxa_control_private.operator_role();
begin
 if r is null or r not in ('administrator','finance') then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_app is not null and not exists(select 1 from famille_core.applications a where a.id=p_app and a.status='active' and (r='administrator' or naxa_control_private.scoped_active_app(a.id))) then raise exception 'CONTROL_SCOPE_DENIED' using errcode='42501';end if;
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc,x.intent_id) from (
 select i.id as intent_id,s.id as subscription_id,a.id as app_id,a.display_name as product,i.expected_amount_fcfa,i.status as intent_status,s.status as subscription_status,s.ends_at,i.created_at,m.confirmed_count,
 case when i.status in ('cancelled','rejected') then 'closed_intent'
 when m.confirmed_count>1 then 'ambiguous_payment'
 when m.confirmed_count=0 then 'payment_unconfirmed'
 when m.valid_count<>1 then 'payment_mismatch'
 when i.status<>'matched' then 'reconciliation_pending'
 else 'canonical_activation_unverified' end as reconciliation_status
 from famille_core.payment_intents i join famille_core.subscriptions s on s.id=i.subscription_id
 join famille_core.applications a on a.id=s.app_id and a.status='active'
 join lateral (
 select count(*) filter(where p.status='confirmed') as confirmed_count,
 count(*) filter(where p.status='confirmed' and p.amount_fcfa=i.expected_amount_fcfa and p.verified_at is not null and p.verified_by is not null and p.occurred_at is not null and p.occurred_at<=p.verified_at and p.verified_at<=now()) as valid_count
 from famille_core.payment_matches p where p.payment_intent_id=i.id
 )m on true
 where (p_app is null or a.id=p_app) and (r='administrator' or naxa_control_private.scoped_active_app(a.id))
 order by i.created_at desc,i.id limit 200)x),'[]'::jsonb);
end $$;
create or replace function naxa_control_private.ba_commissions(p_app uuid default null) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare r text:=naxa_control_private.operator_role(); u uuid:=auth.uid();
begin
 if u is null or r is null or r not in ('administrator','finance','brand_ambassador') then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_app is not null and not exists(select 1 from famille_core.applications a where a.id=p_app and a.status='active' and (r='administrator' or (r='finance' and naxa_control_private.scoped_active_app(a.id)) or (r='brand_ambassador' and exists(select 1 from naxa_control_private.operator_app_scopes g where g.user_id=u and g.app_id=a.id and g.revoked_at is null)))) then raise exception 'CONTROL_SCOPE_DENIED' using errcode='42501';end if;
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.recorded_at desc,x.intent_id) from (
 select l.intent_id,a.display_name as product,q.tier,q.base_fcfa::text as base_fcfa,q.discount_fcfa::text as discount_fcfa,l.received_fcfa::text as received_fcfa,l.commission_fcfa::text as commission_fcfa,l.recorded_at,
 case when r in ('administrator','finance') then l.ambassador_id else null end as ambassador_id,
 'recorded_not_payout_verified'::text as status
 from naxa_control_private.ba_commission_ledger l
 join naxa_control_private.ba_renewal_quotes q on q.intent_id=l.intent_id and q.app_id=l.app_id and q.ambassador_id=l.ambassador_id
 join famille_core.applications a on a.id=l.app_id and a.status='active'
 where (p_app is null or a.id=p_app)
 and (r='administrator' or (r='finance' and naxa_control_private.scoped_active_app(a.id)) or (r='brand_ambassador' and exists(select 1 from naxa_control_private.operator_app_scopes g where g.user_id=u and g.app_id=a.id and g.revoked_at is null)))
 and (r<>'brand_ambassador' or l.ambassador_id=u)
 order by l.recorded_at desc,l.intent_id limit 200)x),'[]'::jsonb);
end $$;

-- Isolated qualification candidate only; never apply to hosted without explicit release gate.
-- National Finance/Support only; active explicit apps; managed identities; AAL policy unchanged.

create function naxa_control_private.staff_scoped_provisionable(p_request uuid) returns boolean
language sql stable security definer set search_path=pg_catalog as $gate$
 select coalesce(naxa_control_private.operator_role()='administrator' and exists(
 select 1 from naxa_control_private.staff_requests r
 where r.id=p_request and r.provisioned_user is null and r.role_code in ('finance','support')
 and r.region_code='ALL' and r.territory is null and cardinality(r.app_ids)>0
 and cardinality(r.app_ids)=(select count(*) from famille_core.applications a where a.id=any(r.app_ids) and a.status='active')
 ),false)
$gate$;
revoke all on function naxa_control_private.staff_scoped_provisionable(uuid) from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.staff_scoped_provisionable(uuid) to authenticated;
create function public.naxa_control_staff_scoped_provisionable(p_request uuid) returns boolean
language sql stable security invoker set search_path=pg_catalog as $gate$
 select naxa_control_private.staff_scoped_provisionable(p_request)
$gate$;
revoke all on function public.naxa_control_staff_scoped_provisionable(uuid) from public,anon,authenticated,service_role;
grant execute on function public.naxa_control_staff_scoped_provisionable(uuid) to authenticated;
create or replace function naxa_control_private.staff_bind(p_request uuid,p_user uuid,p_reason text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare r naxa_control_private.staff_requests%rowtype;
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_user is null or p_user=auth.uid() or length(coalesce(btrim(p_reason),'')) not between 10 and 300 then raise exception 'CONTROL_INVALID_BIND' using errcode='22023';end if;
 select * into r from naxa_control_private.staff_requests where id=p_request for update;
 if not found or r.provisioned_user is not null then raise exception 'CONTROL_STALE_REQUEST' using errcode='40001';end if;
 if r.role_code not in ('commercial','technical','brand_ambassador') and not (naxa_control_private.staff_scoped_provisionable(r.id) and exists(select 1 from auth.users u where u.id=p_user and u.raw_app_meta_data->>'control_password_managed'='true')) then raise exception 'CONTROL_SCOPE_QUALIFICATION_REQUIRED' using errcode='42501';end if;
 if not exists(select 1 from auth.users u where u.id=p_user and lower(u.email)=r.email and u.email_confirmed_at is not null and u.raw_app_meta_data->>'app_code'='naxa-control' and u.raw_app_meta_data->>'control_request_id'=r.id::text)
 or exists(select 1 from famille_core.client_app_access where user_id=p_user)
 or exists(select 1 from famille_core.memberships where user_id=p_user)
 or exists(select 1 from naxa_control_private.operators where user_id=p_user)
 or (select count(*) from famille_core.applications a where a.id=any(r.app_ids) and a.status in ('active','planned'))<>cardinality(r.app_ids)
 then raise exception 'CONTROL_DEDICATED_IDENTITY_REQUIRED' using errcode='42501';end if;
 insert into naxa_control_private.operators(user_id,role_code) values(p_user,r.role_code);
 insert into naxa_control_private.operator_app_scopes(user_id,app_id) select p_user,unnest(r.app_ids);
 insert into naxa_control_private.operator_territories(user_id,region_code,territory) values(p_user,r.region_code,r.territory);
 update naxa_control_private.staff_requests set provisioned_user=p_user,provisioned_at=now() where id=r.id;
 insert into naxa_control_private.action_log(actor,action_code,target,reason) values(auth.uid(),'staff.bind',p_user,btrim(p_reason));
 return true;
end $$;
create or replace function naxa_control_private.password_pending_identity(p_request uuid) returns uuid
language plpgsql stable security definer set search_path=pg_catalog as $$
declare candidate uuid;
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 select u.id into strict candidate from naxa_control_private.staff_requests r join auth.users u on lower(u.email)=r.email
 where r.id=p_request and r.provisioned_user is null and (r.role_code in ('commercial','technical','brand_ambassador') or naxa_control_private.staff_scoped_provisionable(r.id))
 and u.email_confirmed_at is not null and u.raw_app_meta_data->>'app_code'='naxa-control'
 and u.raw_app_meta_data->>'control_password_managed'='true' and u.raw_app_meta_data->>'control_request_id'=r.id::text
 and not exists(select 1 from naxa_control_private.operators o where o.user_id=u.id)
 and not exists(select 1 from famille_core.memberships m where m.user_id=u.id)
 and not exists(select 1 from famille_core.client_app_access c where c.user_id=u.id);
 return candidate;
exception when no_data_found then return null;
end $$;

-- Candidate only: no automatic grants and no hosted activation.
-- Reuse the per-user fresh password session pattern; preserve existing AAL2 and all other roles.

create table naxa_control_private.scoped_staff_password_grants(
 user_id uuid primary key references naxa_control_private.operators(user_id),
 granted_at timestamptz not null default clock_timestamp(),
 active boolean not null default true
);
alter table naxa_control_private.scoped_staff_password_grants enable row level security;
revoke all on naxa_control_private.scoped_staff_password_grants from public,anon,authenticated,service_role;
create function naxa_control_private.scoped_staff_password_session() returns boolean
language sql stable security definer set search_path=pg_catalog as $gate$
 select exists(
 select 1 from naxa_control_private.scoped_staff_password_grants g
 join naxa_control_private.operators o on o.user_id=g.user_id
 join auth.users u on u.id=o.user_id
 join auth.sessions s on s.user_id=u.id
 join naxa_control_private.password_lifecycle p on p.user_id=u.id
 join naxa_control_private.operator_territories t on t.user_id=u.id
 where g.user_id=auth.uid() and g.active and o.active and o.role_code in ('finance','support')
 and t.region_code='ALL' and t.territory is null
 and u.email_confirmed_at is not null and u.raw_app_meta_data->>'app_code'='naxa-control'
 and u.raw_app_meta_data->>'control_password_managed'='true' and p.state='ready'
 and auth.jwt()->>'aal'='aal1' and s.aal::text='aal1' and s.id::text=auth.jwt()->>'session_id'
 and naxa_control_private.session_allowed()
 and s.created_at>=greatest(g.granted_at,now()-interval '15 minutes')
 and (s.not_after is null or s.not_after>now())
 and exists(select 1 from auth.mfa_amr_claims m where m.session_id=s.id and m.authentication_method='password' and m.created_at>=now()-interval '15 minutes')
 and not exists(select 1 from auth.mfa_factors f where f.user_id=u.id and f.status='verified')
 and exists(select 1 from naxa_control_private.operator_app_scopes a join famille_core.applications b on b.id=a.app_id and b.status='active' where a.user_id=u.id and a.revoked_at is null)
 )
$gate$;
revoke all on function naxa_control_private.scoped_staff_password_session() from public,anon,authenticated,service_role;
create or replace function naxa_control_private.operator_role() returns text
language sql stable security definer set search_path=pg_catalog as $$
 select o.role_code from naxa_control_private.operators o
 join auth.users u on u.id=o.user_id
 left join naxa_control_private.password_lifecycle p on p.user_id=o.user_id
 where o.user_id=auth.uid() and naxa_control_private.session_allowed()
 and u.raw_app_meta_data->>'app_code'='naxa-control'
 and (
  (p.state='ready' and (auth.jwt()->>'aal'='aal2' or (auth.jwt()->>'aal'='aal1' and (o.role_code in ('commercial','technical','brand_ambassador') or naxa_control_private.scoped_staff_password_session()))))
  or (p.user_id is null and u.raw_app_meta_data->>'control_password_managed' is distinct from 'true' and auth.jwt()->>'aal'='aal2')
 )
$$;
create or replace function naxa_control_private.password_status() returns jsonb
language sql stable security definer set search_path=pg_catalog as $$
 select jsonb_build_object('state',case when p.state='temporary' and p.expires_at<=now() then 'expired' else coalesce(p.state,case when u.raw_app_meta_data->>'control_password_managed'='true' then 'blocked' else 'legacy' end) end,
 'mfa_required',(o.role_code not in ('commercial','technical','brand_ambassador') and not naxa_control_private.scoped_staff_password_session()) or p.user_id is null,
 'generation',p.generation)
 from naxa_control_private.operators o join auth.users u on u.id=o.user_id
 left join naxa_control_private.password_lifecycle p on p.user_id=o.user_id
 where o.user_id=auth.uid() and naxa_control_private.session_allowed() and u.raw_app_meta_data->>'app_code'='naxa-control'
$$;

-- Local candidate: auditable administrator-only explicit password access grants.

create function naxa_control_private.scoped_staff_grant_snapshot(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $gate$
declare result jsonb;
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' or auth.jwt()->>'aal' is distinct from 'aal2' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 select jsonb_build_object('active',coalesce(g.active,false),'revision',g.granted_at,'eligible',
 o.active and u.email_confirmed_at is not null and u.raw_app_meta_data->>'app_code'='naxa-control'
 and u.raw_app_meta_data->>'control_password_managed'='true' and coalesce(p.state='ready',false)
 and coalesce(t.region_code='ALL' and t.territory is null,false)
 and exists(select 1 from naxa_control_private.operator_app_scopes a join famille_core.applications b on b.id=a.app_id and b.status='active' where a.user_id=o.user_id and a.revoked_at is null)
 and not exists(select 1 from auth.mfa_factors f where f.user_id=o.user_id and f.status='verified')
 and not exists(select 1 from famille_core.memberships m where m.user_id=o.user_id)
 and not exists(select 1 from famille_core.client_app_access c where c.user_id=o.user_id))
 into result from naxa_control_private.operators o join auth.users u on u.id=o.user_id
 left join naxa_control_private.password_lifecycle p on p.user_id=o.user_id
 left join naxa_control_private.operator_territories t on t.user_id=o.user_id
 left join naxa_control_private.scoped_staff_password_grants g on g.user_id=o.user_id
 where o.user_id=p_user and o.role_code in ('finance','support');
 if result is null then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 return result;
end $gate$;
create function naxa_control_private.scoped_staff_grant_change(p_user uuid,p_expected jsonb,p_active boolean,p_reason text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $gate$
declare old jsonb; changed timestamptz;
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' or auth.jwt()->>'aal' is distinct from 'aal2' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_user is null or p_user=auth.uid() or p_active is null or length(coalesce(btrim(p_reason),'')) not between 10 and 300 then raise exception 'CONTROL_INVALID_GRANT' using errcode='22023';end if;
 perform pg_advisory_xact_lock(21439,4201);
 perform 1 from naxa_control_private.operators where user_id=p_user for update;
 old:=naxa_control_private.scoped_staff_grant_snapshot(p_user);
 if old is distinct from p_expected or (old->>'active')::boolean=p_active then raise exception 'CONTROL_STALE_GRANT' using errcode='40001';end if;
 if p_active and not coalesce((old->>'eligible')::boolean,false) then raise exception 'CONTROL_GRANT_INELIGIBLE' using errcode='42501';end if;
 changed:=clock_timestamp();
 insert into naxa_control_private.scoped_staff_password_grants(user_id,granted_at,active)
 values(p_user,changed,p_active) on conflict(user_id) do update set granted_at=excluded.granted_at,active=excluded.active;
 update naxa_control_private.operators set sessions_valid_after=changed where user_id=p_user;
 insert into naxa_control_private.action_log(actor,action_code,target,reason) values(auth.uid(),case when p_active then 'staff.password_grant' else 'staff.password_revoke' end,p_user,btrim(p_reason));
 return true;
end $gate$;
create function public.naxa_control_scoped_staff_grant_snapshot(p_user uuid) returns jsonb
language sql stable security invoker set search_path=pg_catalog as $gate$select naxa_control_private.scoped_staff_grant_snapshot(p_user)$gate$;
create function public.naxa_control_scoped_staff_grant_change(p_user uuid,p_expected jsonb,p_active boolean,p_reason text) returns boolean
language sql security invoker set search_path=pg_catalog as $gate$select naxa_control_private.scoped_staff_grant_change(p_user,p_expected,p_active,p_reason)$gate$;
revoke all on function naxa_control_private.scoped_staff_grant_snapshot(uuid),naxa_control_private.scoped_staff_grant_change(uuid,jsonb,boolean,text),public.naxa_control_scoped_staff_grant_snapshot(uuid),public.naxa_control_scoped_staff_grant_change(uuid,jsonb,boolean,text) from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.scoped_staff_grant_snapshot(uuid),naxa_control_private.scoped_staff_grant_change(uuid,jsonb,boolean,text),public.naxa_control_scoped_staff_grant_snapshot(uuid),public.naxa_control_scoped_staff_grant_change(uuid,jsonb,boolean,text) to authenticated;

-- Candidate overlay only; never apply directly to hosted without an exact baseline review.
-- Must follow V9 AND an existing qualified V8 staff_password_session helper.
-- Preserve established password-only behavior for non-Finance/Support roles.
-- Finance/Support must not fall through the broad historical V8 helper.
-- V10 grant mutations continue to require AAL2; this does not grant new admin powers.

do $gate$
begin
 if to_regprocedure('naxa_control_private.staff_password_session(uuid,uuid)') is null
 or to_regprocedure('naxa_control_private.scoped_staff_password_session()') is null
 then raise exception 'CONTROL_RELEASE_BASELINE_REQUIRED';end if;
end $gate$;
create or replace function naxa_control_private.operator_role() returns text
language sql stable security definer set search_path=pg_catalog as $$
 select o.role_code from naxa_control_private.operators o
 join auth.users u on u.id=o.user_id
 left join naxa_control_private.password_lifecycle p on p.user_id=o.user_id
 where o.user_id=auth.uid() and naxa_control_private.session_allowed()
 and u.raw_app_meta_data->>'app_code'='naxa-control'
 and (
  (p.state='ready' and (auth.jwt()->>'aal'='aal2' or (auth.jwt()->>'aal'='aal1' and (o.role_code in ('commercial','technical','brand_ambassador') or naxa_control_private.scoped_staff_password_session()))))
  or (p.user_id is null and u.raw_app_meta_data->>'control_password_managed' is distinct from 'true' and auth.jwt()->>'aal'='aal2')
  or (auth.jwt()->>'aal'='aal1' and o.role_code not in ('finance','support') and naxa_control_private.staff_password_session(auth.uid(),case when auth.jwt()->>'session_id' ~ '^[0-9a-fA-F-]{36}$' then (auth.jwt()->>'session_id')::uuid else null end))
 )
$$;
create or replace function naxa_control_private.password_status() returns jsonb
language sql stable security definer set search_path=pg_catalog as $$
 select jsonb_build_object('state',case when p.state='temporary' and p.expires_at<=now() then 'expired' else coalesce(p.state,case when u.raw_app_meta_data->>'control_password_managed'='true' then 'blocked' else 'legacy' end) end,
 'mfa_required',case when (auth.jwt()->>'aal'='aal1' and o.role_code not in ('finance','support') and naxa_control_private.staff_password_session(auth.uid(),case when auth.jwt()->>'session_id' ~ '^[0-9a-fA-F-]{36}$' then (auth.jwt()->>'session_id')::uuid else null end)) then false else (o.role_code not in ('commercial','technical','brand_ambassador') and not naxa_control_private.scoped_staff_password_session()) or p.user_id is null end,
 'generation',p.generation)
 from naxa_control_private.operators o join auth.users u on u.id=o.user_id
 left join naxa_control_private.password_lifecycle p on p.user_id=o.user_id
 where o.user_id=auth.uid() and naxa_control_private.session_allowed() and u.raw_app_meta_data->>'app_code'='naxa-control'
$$;

do $post$
begin
 if not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='naxa_control_private' and c.relname='scoped_staff_password_grants' and c.relrowsecurity) then raise exception 'CONTROL_RELEASE_RLS_REQUIRED';end if;
 if has_function_privilege('anon','public.naxa_control_scoped_staff_grant_change(uuid,jsonb,boolean,text)','EXECUTE') or has_function_privilege('anon','public.naxa_control_staff_scoped_provisionable(uuid)','EXECUTE') or has_function_privilege('authenticated','naxa_control_private.scoped_staff_password_session()','EXECUTE') then raise exception 'CONTROL_RELEASE_ACL_DENIED';end if;
 if exists(select 1 from naxa_control_private.scoped_staff_password_grants) then raise exception 'CONTROL_RELEASE_UNEXPECTED_GRANT';end if;
end $post$;
notify pgrst, 'reload schema';
commit;
