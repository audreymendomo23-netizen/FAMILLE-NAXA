-- KIOSKO candidate; local qualification only. Requires famille_core 0001/0002/0003.
-- Not a production migration. No Data API exposure or operator payment execution.
begin;
create schema kiosko_private;
revoke all on schema kiosko_private from public,anon,authenticated;
grant usage on schema kiosko_private to authenticated;
create table kiosko_private.treasury(
 org_id uuid not null, app_id uuid not null, site_id uuid not null,
 cash bigint not null check(cash between 0 and 9007199254740991),
 om bigint not null check(om between 0 and 9007199254740991),
 mtn bigint not null check(mtn between 0 and 9007199254740991),
 version bigint not null default 0 check(version between 0 and 9007199254740991),
 shift_open boolean not null default false,
 primary key(org_id,app_id,site_id),
 foreign key(org_id,app_id) references famille_core.organization_apps(organization_id,app_id),
 foreign key(site_id,org_id) references famille_core.locations(id,organization_id)
);
create table kiosko_private.journal(
 org_id uuid not null, app_id uuid not null, site_id uuid not null,
 event_id uuid not null, actor uuid not null references auth.users(id),
 kind text not null check(kind in ('open','close','deposit','withdrawal','supply')),
 network text, amount bigint not null check(amount between 0 and 9007199254740991),
 expected_version bigint not null, result_version bigint not null,
 cash_after bigint not null, om_after bigint not null, mtn_after bigint not null,
 counted bigint, variance bigint, variance_reason text check(variance_reason in ('count_error','cash_missing','cash_surplus','unrecorded_operation','investigation_pending')), shift_open boolean not null,
 check(variance_reason is null or (kind='close' and variance<>0)),
 created_at timestamptz not null default clock_timestamp(),
 status text not null default 'recorded_unverified' check(status='recorded_unverified'),
 primary key(org_id,app_id,event_id),
 foreign key(org_id,app_id,site_id) references kiosko_private.treasury(org_id,app_id,site_id),
 check(result_version=expected_version+1),
 check((kind in ('deposit','withdrawal','supply') and network is not null and network in ('OM','MTN') and amount>0)
   or (kind in ('open','close') and network is null)),
 unique(org_id,app_id,site_id,result_version)
);
alter table kiosko_private.treasury enable row level security;
alter table kiosko_private.journal enable row level security;
revoke all on all tables in schema kiosko_private from public,anon,authenticated;
-- The private RPC is the only write path. Deliberate definer boundary with explicit authorization.
create function kiosko_private.authorized(p_org uuid,p_app uuid,p_site uuid,p_write boolean)
returns boolean language sql stable security definer set search_path=pg_catalog
as $$
 select coalesce(auth.uid() is not null and coalesce(auth.jwt()->'app_metadata'->>'must_change_password','false')<>'true' and famille_core.current_app_id()=p_app
  and exists(select 1 from auth.sessions sess where sess.user_id=auth.uid() and sess.id::text=auth.jwt()->>'session_id')
  and exists(select 1 from famille_core.applications a where a.id=p_app and a.code='kiosko' and a.status='active')
  and exists(select 1 from famille_core.organizations o where o.id=p_org and o.status='active')
  and exists(select 1 from famille_core.identities i where i.user_id=auth.uid() and i.status='active')
  and exists(select 1 from famille_core.client_app_access a where a.user_id=auth.uid() and a.app_id=p_app and a.status='granted')
  and case when p_write then famille_core.can_write_transactions(p_org,p_app,p_site)
           else famille_core.can_read_transaction_details(p_org,p_app,p_site) end,false)
$$;
revoke all on function kiosko_private.authorized(uuid,uuid,uuid,boolean) from public,anon,authenticated;
create function kiosko_private.post_manual_internal(p_org uuid,p_app uuid,p_site uuid,p_event uuid,p_kind text,p_network text,p_amount bigint,p_version bigint)
returns jsonb language plpgsql security definer set search_path=pg_catalog
as $$
declare t kiosko_private.treasury%rowtype; j kiosko_private.journal%rowtype; v_sign bigint; v_count bigint; v_variance bigint;
begin
 if not kiosko_private.authorized(p_org,p_app,p_site,true) then raise exception 'scope_denied' using errcode='42501'; end if;
 if p_event is null or p_kind is null or p_kind not in ('open','close','deposit','withdrawal','supply') or p_amount is null or p_amount not between 0 and 9007199254740991 or p_version is null or p_version not between 0 and 9007199254740990 then raise exception 'invalid_command' using errcode='22023'; end if;
 if (p_kind in ('open','close') and (p_network is not null or (p_kind='open' and p_amount<>0))) or
 (p_kind in ('deposit','withdrawal','supply') and (p_network is null or p_network not in ('OM','MTN') or p_amount=0)) then raise exception 'invalid_command' using errcode='22023'; end if;
 select * into t from kiosko_private.treasury where org_id=p_org and app_id=p_app and site_id=p_site for update;
 if not found then raise exception 'treasury_not_configured' using errcode='P0002'; end if;
 -- Recheck permissions after waiting on the site lock; do not trust a stale authorization decision.
 if not kiosko_private.authorized(p_org,p_app,p_site,true) then raise exception 'scope_denied' using errcode='42501'; end if;
 -- The row lock serializes all commands at the same site, including replay.
 select * into j from kiosko_private.journal where org_id=p_org and app_id=p_app and event_id=p_event;
 if found then
  if j.site_id<>p_site or j.actor<>auth.uid() or j.kind<>p_kind or j.network is distinct from p_network or j.amount<>p_amount or j.expected_version<>p_version then raise exception 'event_conflict' using errcode='23505'; end if;
  return to_jsonb(j);
 end if;
 if t.version<>p_version then raise exception 'version_conflict' using errcode='40001'; end if;
 if p_kind='open' then
  if t.shift_open then raise exception 'shift_already_open' using errcode='22023'; end if;
  t.shift_open:=true;
 elsif p_kind='close' then
  if not t.shift_open then raise exception 'shift_closed' using errcode='22023'; end if;
  v_count:=p_amount;v_variance:=p_amount-t.cash;t.shift_open:=false;
 else
  if not t.shift_open then raise exception 'shift_closed' using errcode='22023'; end if;
  v_sign:=case when p_kind='deposit' then 1 else -1 end;
  t.cash:=t.cash+v_sign*p_amount;
  if p_network='OM' then t.om:=t.om-v_sign*p_amount;else t.mtn:=t.mtn-v_sign*p_amount;end if;
  if least(t.cash,t.om,t.mtn)<0 or greatest(t.cash,t.om,t.mtn)>9007199254740991 then raise exception 'insufficient_or_overflow' using errcode='22023'; end if;
 end if;
 update kiosko_private.treasury set cash=t.cash,om=t.om,mtn=t.mtn,shift_open=t.shift_open,version=t.version+1
 where org_id=p_org and app_id=p_app and site_id=p_site;
 insert into kiosko_private.journal(org_id,app_id,site_id,event_id,actor,kind,network,amount,expected_version,result_version,cash_after,om_after,mtn_after,counted,variance,shift_open)
 values(p_org,p_app,p_site,p_event,auth.uid(),p_kind,p_network,p_amount,p_version,p_version+1,t.cash,t.om,t.mtn,v_count,v_variance,t.shift_open) returning * into j;
 return to_jsonb(j);
end $$;
revoke all on function kiosko_private.post_manual_internal(uuid,uuid,uuid,uuid,text,text,bigint,bigint) from public,anon,authenticated;
create table kiosko_private.declaration_policies(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,event_id uuid not null,
 mode text not null check(mode in ('solo','team','multisite')),review_above bigint not null check(review_above between 0 and 9007199254740991),om_bps integer not null check(om_bps between 0 and 10000),mtn_bps integer not null check(mtn_bps between 0 and 10000),actor uuid not null references auth.users(id),created_at timestamptz not null default clock_timestamp(),
 primary key(org_id,app_id,event_id),foreign key(org_id,app_id,site_id) references kiosko_private.treasury(org_id,app_id,site_id));
alter table kiosko_private.declaration_policies enable row level security;
revoke all on kiosko_private.declaration_policies from public,anon,authenticated;
-- Legacy command remains available for unconfigured local fixtures and open/close. Replay of old exact receipts is allowed.
create function kiosko_private.post_manual(p_org uuid,p_app uuid,p_site uuid,p_event uuid,p_kind text,p_network text,p_amount bigint,p_version bigint) returns jsonb language plpgsql security definer set search_path=pg_catalog as $body$
begin
 if not kiosko_private.authorized(p_org,p_app,p_site,true) then raise exception 'scope_denied' using errcode='42501';end if;
 perform 1 from kiosko_private.treasury where org_id=p_org and app_id=p_app and site_id=p_site for update;
 if not kiosko_private.authorized(p_org,p_app,p_site,true) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_kind not in ('open','close') and exists(select 1 from kiosko_private.declaration_policies where org_id=p_org and app_id=p_app and site_id=p_site)
 and not exists(select 1 from kiosko_private.journal where org_id=p_org and app_id=p_app and site_id=p_site and event_id=p_event) then raise exception 'declaration_required' using errcode='22023';end if;
 if p_kind='close' and not exists(select 1 from kiosko_private.journal where org_id=p_org and app_id=p_app and event_id=p_event) and exists(select 1 from kiosko_private.treasury where org_id=p_org and app_id=p_app and site_id=p_site and cash<>p_amount) then raise exception 'variance_reason_required' using errcode='22023';end if;
 if p_kind='close' and exists(select 1 from kiosko_private.journal where org_id=p_org and app_id=p_app and event_id=p_event and variance_reason is not null) then raise exception 'event_conflict' using errcode='23505';end if;
 return kiosko_private.post_manual_internal(p_org,p_app,p_site,p_event,p_kind,p_network,p_amount,p_version);
end $body$;
revoke all on function kiosko_private.post_manual(uuid,uuid,uuid,uuid,text,text,bigint,bigint) from public,anon,authenticated;
grant execute on function kiosko_private.post_manual(uuid,uuid,uuid,uuid,text,text,bigint,bigint) to authenticated;
-- Atomic variance explanation: the theoretical balance never changes during count.
create function kiosko_private.close_with_reason(p_org uuid,p_app uuid,p_site uuid,p_event uuid,p_amount bigint,p_version bigint,p_reason text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare t kiosko_private.treasury%rowtype;j kiosko_private.journal%rowtype;r jsonb;
begin
 if not kiosko_private.authorized(p_org,p_app,p_site,true) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_reason is null or p_reason not in ('count_error','cash_missing','cash_surplus','unrecorded_operation','investigation_pending') then raise exception 'invalid_reason' using errcode='22023';end if;
 select * into t from kiosko_private.treasury where org_id=p_org and app_id=p_app and site_id=p_site for update;
 if not found or not kiosko_private.authorized(p_org,p_app,p_site,true) then raise exception 'scope_denied' using errcode='42501';end if;
 select * into j from kiosko_private.journal where org_id=p_org and app_id=p_app and event_id=p_event;
 if found then
  if j.variance_reason is distinct from p_reason then raise exception 'event_conflict' using errcode='23505';end if;
  return kiosko_private.post_manual_internal(p_org,p_app,p_site,p_event,'close',null,p_amount,p_version);
 end if;
 if t.version is distinct from p_version then raise exception 'version_conflict' using errcode='40001';end if;
 if t.cash=p_amount then raise exception 'no_variance' using errcode='22023';end if;
 r:=kiosko_private.post_manual_internal(p_org,p_app,p_site,p_event,'close',null,p_amount,p_version);
 update kiosko_private.journal set variance_reason=p_reason where org_id=p_org and app_id=p_app and site_id=p_site and event_id=p_event returning * into j;
 return to_jsonb(j);
end $body$;
revoke all on function kiosko_private.close_with_reason(uuid,uuid,uuid,uuid,bigint,bigint,text) from public,anon,authenticated;
grant execute on function kiosko_private.close_with_reason(uuid,uuid,uuid,uuid,bigint,bigint,text) to authenticated;
create function kiosko_private.read_treasury(p_org uuid,p_app uuid,p_site uuid)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog
as $$
declare t kiosko_private.treasury%rowtype;
begin
 if not kiosko_private.authorized(p_org,p_app,p_site,false) then raise exception 'scope_denied' using errcode='42501'; end if;
 select * into t from kiosko_private.treasury where org_id=p_org and app_id=p_app and site_id=p_site;
 if not found then raise exception 'treasury_not_configured' using errcode='P0002';end if;
 return to_jsonb(t)||jsonb_build_object('declarative_enabled',exists(select 1 from kiosko_private.declaration_policies where org_id=p_org and app_id=p_app and site_id=p_site));
end $$;
revoke all on function kiosko_private.read_treasury(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function kiosko_private.read_treasury(uuid,uuid,uuid) to authenticated;
commit;
