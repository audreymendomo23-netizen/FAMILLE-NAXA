-- Local candidate. Persistent per-user/site in-app notifications, declarative ledger.
begin;
create table kiosko_private.notice_preferences(org_id uuid not null,app_id uuid not null,site_id uuid not null,actor uuid not null references auth.users(id),enabled boolean not null default true,primary key(org_id,app_id,site_id,actor),foreign key(org_id,app_id,site_id) references kiosko_private.treasury(org_id,app_id,site_id));
create table kiosko_private.notices(org_id uuid not null,app_id uuid not null,site_id uuid not null,actor uuid not null references auth.users(id),notice_id uuid not null default gen_random_uuid(),code text not null check(code in ('cash_low','om_low','mtn_low')),threshold_id uuid not null,treasury_version bigint not null,created_at timestamptz not null default clock_timestamp(),read_at timestamptz,primary key(org_id,app_id,site_id,actor,notice_id),unique(org_id,app_id,site_id,actor,code,threshold_id,treasury_version),foreign key(org_id,app_id,site_id) references kiosko_private.treasury(org_id,app_id,site_id));
alter table kiosko_private.notice_preferences enable row level security;
alter table kiosko_private.notices enable row level security;
revoke all on kiosko_private.notice_preferences,kiosko_private.notices from public,anon,authenticated;
create function kiosko_private.notice_preference(p_org uuid,p_app uuid,p_site uuid,p_enabled boolean) returns jsonb language plpgsql security definer set search_path=pg_catalog as $body$
begin
 if not kiosko_private.authorized(p_org,p_app,p_site,false) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_enabled is null then raise exception 'invalid_preference' using errcode='22023';end if;
 insert into kiosko_private.notice_preferences(org_id,app_id,site_id,actor,enabled) values(p_org,p_app,p_site,auth.uid(),p_enabled) on conflict(org_id,app_id,site_id,actor) do update set enabled=excluded.enabled;
 return jsonb_build_object('org_id',p_org,'app_id',p_app,'site_id',p_site,'actor',auth.uid(),'enabled',p_enabled);
end $body$;
create function kiosko_private.notice_center(p_org uuid,p_app uuid,p_site uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog as $body$
declare enabled boolean;t kiosko_private.treasury%rowtype;r kiosko_private.alert_thresholds%rowtype;
begin
 if not kiosko_private.authorized(p_org,p_app,p_site,false) then raise exception 'scope_denied' using errcode='42501';end if;
 select p.enabled into enabled from kiosko_private.notice_preferences p where org_id=p_org and app_id=p_app and site_id=p_site and actor=auth.uid();
 enabled:=coalesce(enabled,true);
 select * into t from kiosko_private.treasury where org_id=p_org and app_id=p_app and site_id=p_site;
 select * into r from kiosko_private.alert_thresholds where org_id=p_org and app_id=p_app and site_id=p_site order by created_at desc,event_id desc limit 1;
 if enabled and r.event_id is not null then
 insert into kiosko_private.notices(org_id,app_id,site_id,actor,code,threshold_id,treasury_version)
 select p_org,p_app,p_site,auth.uid(),x.code,r.event_id,t.version from (values('cash_low',t.cash<r.cash_min),('om_low',t.om<r.om_min),('mtn_low',t.mtn<r.mtn_min)) x(code,low) where x.low on conflict do nothing;
 end if;
 return jsonb_build_object('org_id',p_org,'app_id',p_app,'site_id',p_site,'actor',auth.uid(),'enabled',enabled,'delivery','in_app_on_refresh','rows',coalesce((select jsonb_agg(to_jsonb(q)) from (select notice_id,code,created_at,read_at from kiosko_private.notices where org_id=p_org and app_id=p_app and site_id=p_site and actor=auth.uid() order by created_at desc,notice_id limit 100)q),'[]'::jsonb));
end $body$;
create function kiosko_private.notice_read(p_org uuid,p_app uuid,p_site uuid,p_id uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog as $body$
declare r kiosko_private.notices%rowtype;
begin
 if not kiosko_private.authorized(p_org,p_app,p_site,false) then raise exception 'scope_denied' using errcode='42501';end if;
 update kiosko_private.notices set read_at=coalesce(read_at,clock_timestamp()) where org_id=p_org and app_id=p_app and site_id=p_site and actor=auth.uid() and notice_id=p_id returning * into r;
 if not found then raise exception 'notice_missing' using errcode='P0002';end if;
 return jsonb_build_object('org_id',p_org,'app_id',p_app,'site_id',p_site,'actor',auth.uid(),'notice_id',r.notice_id,'read_at',r.read_at);
end $body$;
-- Source-derived balanced journal for manual float/cash only. No recognition of principal as revenue.
create function kiosko_private.principal_ledger(p_org uuid,p_app uuid,p_site uuid,p_from date,p_to date) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $body$
declare lo timestamptz;hi timestamptz;rows jsonb;total numeric;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_from is null or p_to is null or not isfinite(p_from) or not isfinite(p_to) or p_to<p_from or p_to-p_from>366 then raise exception 'invalid_period' using errcode='22023';end if;
 lo:=p_from::timestamp at time zone 'Africa/Douala';hi:=(p_to+1)::timestamp at time zone 'Africa/Douala';
 with lines as(select event_id,created_at,kind,case when kind='deposit' then 'cash' else lower(network)||'_float' end debit_account,case when kind='deposit' then lower(network)||'_float' else 'cash' end credit_account,amount::text amount_xaf from kiosko_private.journal where org_id=p_org and app_id=p_app and site_id=p_site and kind in ('deposit','withdrawal','supply') and created_at>=lo and created_at<hi order by created_at,event_id limit 101)
 select coalesce(jsonb_agg(to_jsonb(lines)),'[]'::jsonb) into rows from lines;
 select coalesce(sum(amount),0) into total from kiosko_private.journal where org_id=p_org and app_id=p_app and site_id=p_site and kind in ('deposit','withdrawal','supply') and created_at>=lo and created_at<hi;
 return jsonb_build_object('org_id',p_org,'app_id',p_app,'site_id',p_site,'period_from',p_from,'period_to',p_to,'basis','principal_declared_only','debits_xaf',total::text,'credits_xaf',total::text,'revenue_xaf','0','truncated',jsonb_array_length(rows)>100,'rows',case when jsonb_array_length(rows)>100 then rows-100 else rows end,'certified',false);
end $body$;
revoke all on function kiosko_private.notice_preference(uuid,uuid,uuid,boolean),kiosko_private.notice_center(uuid,uuid,uuid),kiosko_private.notice_read(uuid,uuid,uuid,uuid),kiosko_private.principal_ledger(uuid,uuid,uuid,date,date) from public,anon,authenticated;
grant execute on function kiosko_private.notice_preference(uuid,uuid,uuid,boolean),kiosko_private.notice_center(uuid,uuid,uuid),kiosko_private.notice_read(uuid,uuid,uuid,uuid),kiosko_private.principal_ledger(uuid,uuid,uuid,date,date) to authenticated;
commit;
