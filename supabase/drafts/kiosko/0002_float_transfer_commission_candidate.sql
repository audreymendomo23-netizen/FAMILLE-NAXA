-- Local-only candidate, after KIOSKO 0001. No external funds movement.
begin;
create table kiosko_private.float_transfers(
 org_id uuid not null, app_id uuid not null, transfer_id uuid not null,
 source_site uuid not null, target_site uuid not null, network text not null check(network in ('OM','MTN')),
 amount bigint not null check(amount between 1 and 9007199254740991),
 requested_by uuid not null references auth.users(id), executed_by uuid references auth.users(id),
 source_version bigint, target_version bigint,
 status text not null default 'requested' check(status in ('requested','recorded_unverified')),
 requested_at timestamptz not null default clock_timestamp(), executed_at timestamptz,
 primary key(org_id,app_id,transfer_id),
 foreign key(org_id,app_id,source_site) references kiosko_private.treasury(org_id,app_id,site_id),
 foreign key(org_id,app_id,target_site) references kiosko_private.treasury(org_id,app_id,site_id),
 check(source_site<>target_site),
 check((status='requested' and executed_by is null and executed_at is null and source_version is null and target_version is null) or
 (status='recorded_unverified' and executed_by is not null and executed_by<>requested_by and executed_at is not null and source_version is not null and target_version is not null))
);
create table kiosko_private.commissions(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,event_id uuid not null,
 actor uuid not null references auth.users(id),network text not null check(network in ('OM','MTN')),
 amount bigint not null check(amount between 1 and 9007199254740991),
 reference text not null check(length(reference) between 1 and 100),
 status text not null default 'declared' check(status='declared'),
 created_at timestamptz not null default clock_timestamp(),
 primary key(org_id,app_id,event_id),unique(org_id,app_id,site_id,network,reference),
 foreign key(org_id,app_id,site_id) references kiosko_private.treasury(org_id,app_id,site_id)
);
alter table kiosko_private.float_transfers enable row level security;
alter table kiosko_private.commissions enable row level security;
revoke all on kiosko_private.float_transfers,kiosko_private.commissions from public,anon,authenticated;
create function kiosko_private.request_float(p_org uuid,p_app uuid,p_source uuid,p_target uuid,p_id uuid,p_network text,p_amount bigint)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $body$
declare t kiosko_private.float_transfers%rowtype;
begin
 if not kiosko_private.authorized(p_org,p_app,p_source,true) or not kiosko_private.authorized(p_org,p_app,p_target,false) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_source=p_target or p_network is null or p_network not in ('OM','MTN') or p_amount is null or p_amount not between 1 and 9007199254740991 then raise exception 'invalid_transfer' using errcode='22023';end if;
 insert into kiosko_private.float_transfers(org_id,app_id,transfer_id,source_site,target_site,network,amount,requested_by)
 values(p_org,p_app,p_id,p_source,p_target,p_network,p_amount,auth.uid()) on conflict(org_id,app_id,transfer_id) do nothing;
 select * into t from kiosko_private.float_transfers where org_id=p_org and app_id=p_app and transfer_id=p_id;
 if t.requested_by<>auth.uid() or t.source_site<>p_source or t.target_site<>p_target or t.network<>p_network or t.amount<>p_amount then raise exception 'event_conflict' using errcode='23505';end if;
 return to_jsonb(t);
end $body$;
create function kiosko_private.execute_float(p_org uuid,p_app uuid,p_id uuid,p_source_version bigint,p_target_version bigint)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $body$
declare t kiosko_private.float_transfers%rowtype; s kiosko_private.treasury%rowtype; d kiosko_private.treasury%rowtype; sf bigint; df bigint;
begin
 select * into t from kiosko_private.float_transfers where org_id=p_org and app_id=p_app and transfer_id=p_id for update;
 if not found then raise exception 'scope_denied' using errcode='42501';end if;
 if not kiosko_private.authorized(p_org,p_app,t.source_site,true) or not kiosko_private.authorized(p_org,p_app,t.target_site,true) or t.requested_by=auth.uid() then raise exception 'scope_denied' using errcode='42501';end if;
 if p_source_version is null or p_target_version is null or p_source_version not between 0 and 9007199254740990 or p_target_version not between 0 and 9007199254740990 then raise exception 'invalid_version' using errcode='22023';end if;
 if t.status='recorded_unverified' then
  if t.executed_by<>auth.uid() or t.source_version<>p_source_version or t.target_version<>p_target_version then raise exception 'event_conflict' using errcode='23505';end if;
  return to_jsonb(t);
 end if;
 -- Ordered locking prevents inversion between opposite transfers.
 perform 1 from kiosko_private.treasury where org_id=p_org and app_id=p_app and site_id in(t.source_site,t.target_site) order by site_id for update;
 if not kiosko_private.authorized(p_org,p_app,t.source_site,true) or not kiosko_private.authorized(p_org,p_app,t.target_site,true) then raise exception 'scope_denied' using errcode='42501';end if;
 select * into s from kiosko_private.treasury where org_id=p_org and app_id=p_app and site_id=t.source_site;
 select * into d from kiosko_private.treasury where org_id=p_org and app_id=p_app and site_id=t.target_site;
 if s.version<>p_source_version or d.version<>p_target_version then raise exception 'version_conflict' using errcode='40001';end if;
 if not s.shift_open or not d.shift_open then raise exception 'shift_closed' using errcode='22023';end if;
 sf:=case t.network when 'OM' then s.om else s.mtn end;df:=case t.network when 'OM' then d.om else d.mtn end;
 if sf<t.amount or df+t.amount>9007199254740991 then raise exception 'insufficient_or_overflow' using errcode='22023';end if;
 update kiosko_private.treasury set om=om-case when t.network='OM' then t.amount else 0 end,mtn=mtn-case when t.network='MTN' then t.amount else 0 end,version=version+1 where org_id=p_org and app_id=p_app and site_id=t.source_site;
 update kiosko_private.treasury set om=om+case when t.network='OM' then t.amount else 0 end,mtn=mtn+case when t.network='MTN' then t.amount else 0 end,version=version+1 where org_id=p_org and app_id=p_app and site_id=t.target_site;
 update kiosko_private.float_transfers set status='recorded_unverified',executed_by=auth.uid(),executed_at=clock_timestamp(),source_version=p_source_version,target_version=p_target_version where org_id=p_org and app_id=p_app and transfer_id=p_id returning * into t;
 return to_jsonb(t);
end $body$;
create function kiosko_private.declare_commission(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_network text,p_amount bigint,p_reference text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $body$
declare c kiosko_private.commissions%rowtype;
begin
 if not kiosko_private.authorized(p_org,p_app,p_site,true) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_network is null or p_network not in ('OM','MTN') or p_amount is null or p_amount not between 1 and 9007199254740991 or p_reference is null or length(trim(p_reference)) not between 1 and 100 then raise exception 'invalid_commission' using errcode='22023';end if;
 insert into kiosko_private.commissions(org_id,app_id,site_id,event_id,actor,network,amount,reference) values(p_org,p_app,p_site,p_id,auth.uid(),p_network,p_amount,trim(p_reference)) on conflict(org_id,app_id,event_id) do nothing;
 select * into c from kiosko_private.commissions where org_id=p_org and app_id=p_app and event_id=p_id;
 if c.actor<>auth.uid() or c.site_id<>p_site or c.network<>p_network or c.amount<>p_amount or c.reference<>trim(p_reference) then raise exception 'event_conflict' using errcode='23505';end if;
 return to_jsonb(c);
end $body$;
revoke all on function kiosko_private.request_float(uuid,uuid,uuid,uuid,uuid,text,bigint),kiosko_private.execute_float(uuid,uuid,uuid,bigint,bigint),kiosko_private.declare_commission(uuid,uuid,uuid,uuid,text,bigint,text) from public,anon,authenticated;
grant execute on function kiosko_private.request_float(uuid,uuid,uuid,uuid,uuid,text,bigint),kiosko_private.execute_float(uuid,uuid,uuid,bigint,bigint),kiosko_private.declare_commission(uuid,uuid,uuid,uuid,text,bigint,text) to authenticated;
commit;
