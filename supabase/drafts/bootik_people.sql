begin;
-- NAXA SERVICES attendance event / GPS proof pattern, BOOTIK site and activity scopes.
create table bootik.bk_attendance_events(
 id uuid primary key,organization_id uuid not null,app_id uuid not null,activity_id uuid not null,location_id uuid not null,actor uuid not null,
 kind text not null check(kind in ('clock_in','break_start','break_end','clock_out')),
 occurred_at timestamptz not null default clock_timestamp(),
 latitude numeric,longitude numeric,accuracy_m numeric,gps_at timestamptz,
 foreign key(activity_id,location_id,organization_id,app_id) references bootik.bk_activity_locations(activity_id,location_id,organization_id,app_id),
 foreign key(organization_id,app_id,actor) references bootik.bk_members(organization_id,app_id,user_id),
 check((latitude is null and longitude is null and accuracy_m is null and gps_at is null and kind in ('break_start','break_end')) or
 (latitude is not null and longitude is not null and accuracy_m is not null and gps_at is not null and latitude between -90 and 90 and longitude between -180 and 180 and accuracy_m>0 and accuracy_m<=500))
);
create index bk_attendance_latest on bootik.bk_attendance_events(organization_id,app_id,actor,occurred_at desc,id);
create table bootik.bk_customer_profile_events(
 id uuid primary key,organization_id uuid not null,app_id uuid not null,activity_id uuid not null,location_id uuid not null,actor uuid not null,customer_id uuid not null,
 segment text not null check(segment in ('new','active','loyal','inactive','at_risk','professional')),
 consent text not null check(consent in ('unknown','granted','withdrawn')),
 channel text not null check(channel in ('none','whatsapp','phone','email')),
 note text not null check(length(note)<=500),reason text not null check(length(reason) between 3 and 500),created_at timestamptz not null default clock_timestamp(),
 foreign key(activity_id,location_id,organization_id,app_id) references bootik.bk_activity_locations(activity_id,location_id,organization_id,app_id),
 foreign key(organization_id,app_id,actor) references bootik.bk_members(organization_id,app_id,user_id),
 foreign key(customer_id,organization_id,activity_id,app_id) references bootik.bk_customers(id,organization_id,activity_id,app_id),
 check(consent='granted' or channel='none')
);
create index bk_crm_latest on bootik.bk_customer_profile_events(organization_id,app_id,activity_id,customer_id,created_at desc,id);
do $$ declare t text;begin foreach t in array array['bk_attendance_events','bk_customer_profile_events'] loop
 execute format('alter table bootik.%I enable row level security',t);execute format('alter table bootik.%I force row level security',t);
 execute format('revoke all on bootik.%I from public,anon,authenticated',t);
 execute format('create policy bk_people_runtime on bootik.%I to bootik_runtime using(true) with check(true)',t);
 execute format('grant select,insert on bootik.%I to bootik_runtime',t);
end loop;end $$;

create function bootik.bk_attendance_scope(p_org uuid,p_app uuid,p_actor uuid,p_site uuid,p_activity uuid)
returns void language plpgsql stable security invoker set search_path=pg_catalog,bootik as $$
declare u text;
begin
 perform bootik.bk_assert_scope(p_org,p_app,p_actor,p_site,false);
 if not bootik.bk_can_access_activity(p_org,p_app,p_actor,p_site,p_activity) or not bootik.bk_resource_activity_access(p_org,p_app,p_actor,p_site,p_activity) then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
 select a.universe_code into u from bootik.bk_activities a join bootik.bk_activity_locations al on (al.activity_id,al.organization_id,al.app_id)=(a.id,a.organization_id,a.app_id)
 where a.id=p_activity and a.organization_id=p_org and a.app_id=p_app and a.status='active' and al.location_id=p_site;
 if not found or not bootik.bk_has_capability(p_org,p_app,u,'profile') then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
end $$;
create function bootik.bk_attendance_record(p_org uuid,p_app uuid,p_actor uuid,p_site uuid,p_activity uuid,p_id uuid,p_data jsonb)
returns uuid language plpgsql security invoker set search_path=pg_catalog,bootik as $$
declare k text; lat numeric;lon numeric;acc numeric;at_gps timestamptz;old bootik.bk_attendance_events%rowtype;last_event bootik.bk_attendance_events%rowtype;
begin
 perform bootik.bk_attendance_scope(p_org,p_app,p_actor,p_site,p_activity);
 k:=p_data->>'kind';lat:=(p_data->>'latitude')::numeric;lon:=(p_data->>'longitude')::numeric;acc:=(p_data->>'accuracy_m')::numeric;at_gps:=(p_data->>'gps_at')::timestamptz;
 if p_id is null or k is null or k not in ('clock_in','break_start','break_end','clock_out') then raise exception 'BOOTIK_ATTENDANCE_INVALID';end if;
 -- Serialize per employee across all sites and activities; retries preserve the original proof.
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||':attendance:'||p_actor::text,0));
 select * into old from bootik.bk_attendance_events where id=p_id and organization_id=p_org and app_id=p_app;
 if found then
  if (old.activity_id,old.location_id,old.actor,old.kind,old.latitude,old.longitude,old.accuracy_m,old.gps_at) is distinct from (p_activity,p_site,p_actor,k,lat,lon,acc,at_gps) then raise exception 'BOOTIK_IDEMPOTENCY_CONFLICT';end if;return old.id;
 end if;
 if k in ('clock_in','clock_out') and (lat is null or lon is null or acc is null or at_gps is null) then raise exception 'BOOTIK_ATTENDANCE_GPS_REQUIRED';end if;
 if (lat is not null or lon is not null or acc is not null or at_gps is not null) and
 (lat is null or lon is null or acc is null or at_gps is null or lat not between -90 and 90 or lon not between -180 and 180 or acc not between 0.01 and 500 or abs(extract(epoch from clock_timestamp()-at_gps))>120) then raise exception 'BOOTIK_ATTENDANCE_GPS_INVALID';end if;
 select * into last_event from bootik.bk_attendance_events where organization_id=p_org and app_id=p_app and actor=p_actor order by occurred_at desc,id desc limit 1;
 if k='clock_in' then
  if last_event.id is not null and last_event.kind<>'clock_out' then raise exception 'BOOTIK_ATTENDANCE_SEQUENCE';end if;
 else
  if last_event.id is null or last_event.location_id<>p_site or last_event.activity_id<>p_activity or
  (k='break_start' and last_event.kind not in ('clock_in','break_end')) or
  (k='break_end' and last_event.kind<>'break_start') or
  (k='clock_out' and last_event.kind not in ('clock_in','break_end')) then raise exception 'BOOTIK_ATTENDANCE_SEQUENCE';end if;
 end if;
 insert into bootik.bk_attendance_events(id,organization_id,app_id,activity_id,location_id,actor,kind,latitude,longitude,accuracy_m,gps_at) values(p_id,p_org,p_app,p_activity,p_site,p_actor,k,lat,lon,acc,at_gps);
 return p_id;
end $$;
create function bootik.bk_attendance_state(p_org uuid,p_app uuid,p_actor uuid,p_site uuid,p_activity uuid,p_team boolean)
returns jsonb language plpgsql stable security invoker set search_path=pg_catalog,bootik as $$
declare answer jsonb;last_event bootik.bk_attendance_events%rowtype;
begin
 perform bootik.bk_attendance_scope(p_org,p_app,p_actor,p_site,p_activity);
 if p_team then
  perform bootik.bk_assert_scope(p_org,p_app,p_actor,p_site,true);
  if not bootik.bk_permits_operation(p_org,p_app,p_actor,'team','{}'::jsonb) or not bootik.bk_resource_gate(p_org,p_app,p_actor,p_site,'team','{}'::jsonb) then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
 end if;
 select * into last_event from bootik.bk_attendance_events where organization_id=p_org and app_id=p_app and actor=p_actor order by occurred_at desc,id desc limit 1;
 with recent as (select id,actor,kind,occurred_at,(gps_at is not null) as gps_provided,accuracy_m from bootik.bk_attendance_events
 where (organization_id,app_id,activity_id,location_id)=(p_org,p_app,p_activity,p_site) and (p_team or actor=p_actor)
 and occurred_at>=now()-interval '30 days' order by occurred_at desc,id limit 200)
 select jsonb_build_object('current_state',case when last_event.id is null or last_event.kind='clock_out' then 'off' when last_event.location_id<>p_site or last_event.activity_id<>p_activity then 'other_scope' when last_event.kind='break_start' then 'paused' else 'working' end,
 'items',coalesce(jsonb_agg(to_jsonb(recent) order by occurred_at desc,id),'[]'::jsonb),'team',p_team) into answer from recent;
 return answer;
end $$;

-- Customer consent is activity-wide, with origin site and author recorded. No external contact is sent.
create function bootik.bk_crm_profile_save(p_org uuid,p_app uuid,p_actor uuid,p_site uuid,p_activity uuid,p_id uuid,p_data jsonb)
returns uuid language plpgsql security invoker set search_path=pg_catalog,bootik as $$
declare old bootik.bk_customer_profile_events%rowtype;cid uuid;seg text;cons text;ch text;nt text;why text;
begin
 perform bootik.bk_assert_business_scope(p_org,p_app,p_actor,p_site,p_activity,'partners');
 cid:=(p_data->>'customer_id')::uuid;seg:=p_data->>'segment';cons:=p_data->>'consent';ch:=p_data->>'channel';nt:=btrim(coalesce(p_data->>'note',''));why:=btrim(coalesce(p_data->>'reason',''));
 if p_id is null or cid is null or seg is null or cons is null or ch is null or length(nt)>500 or length(why) not between 3 and 500 then raise exception 'BOOTIK_CRM_INVALID';end if;
 if not exists(select 1 from bootik.bk_customers where id=cid and organization_id=p_org and app_id=p_app and activity_id=p_activity and status='active') then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||':crm-profile:'||cid::text,0));
 select * into old from bootik.bk_customer_profile_events where id=p_id and organization_id=p_org and app_id=p_app;
 if found then
  if (old.activity_id,old.location_id,old.actor,old.customer_id,old.segment,old.consent,old.channel,old.note,old.reason) is distinct from (p_activity,p_site,p_actor,cid,seg,cons,ch,nt,why) then raise exception 'BOOTIK_IDEMPOTENCY_CONFLICT';end if;return old.id;
 end if;
 insert into bootik.bk_customer_profile_events(id,organization_id,app_id,activity_id,location_id,actor,customer_id,segment,consent,channel,note,reason) values(p_id,p_org,p_app,p_activity,p_site,p_actor,cid,seg,cons,ch,nt,why);return p_id;
end $$;
create function bootik.bk_crm_profiles(p_org uuid,p_app uuid,p_actor uuid,p_site uuid,p_activity uuid)
returns jsonb language plpgsql stable security invoker set search_path=pg_catalog,bootik as $$
declare answer jsonb;
begin
 perform bootik.bk_assert_business_scope(p_org,p_app,p_actor,p_site,p_activity,'partners');
 with clients as (select c.id,c.display_name,coalesce(e.segment,'new') as segment,coalesce(e.consent,'unknown') as consent,coalesce(e.channel,'none') as channel,coalesce(e.note,'') as note,
 e.created_at as changed_at,e.reason
 from bootik.bk_customers c left join lateral(select * from bootik.bk_customer_profile_events e where (e.organization_id,e.app_id,e.activity_id,e.customer_id)=(p_org,p_app,p_activity,c.id) order by created_at desc,id desc limit 1) e on true
 where (c.organization_id,c.app_id,c.activity_id)=(p_org,p_app,p_activity) and c.status='active' order by c.display_name,c.id limit 500)
 select jsonb_build_object('items',coalesce(jsonb_agg(to_jsonb(clients) order by display_name,id),'[]'::jsonb),'limit',500) into answer from clients;
 return answer;
end $$;
revoke all on function bootik.bk_attendance_scope(uuid,uuid,uuid,uuid,uuid),bootik.bk_attendance_record(uuid,uuid,uuid,uuid,uuid,uuid,jsonb),bootik.bk_attendance_state(uuid,uuid,uuid,uuid,uuid,boolean),bootik.bk_crm_profile_save(uuid,uuid,uuid,uuid,uuid,uuid,jsonb),bootik.bk_crm_profiles(uuid,uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function bootik.bk_attendance_scope(uuid,uuid,uuid,uuid,uuid),bootik.bk_attendance_record(uuid,uuid,uuid,uuid,uuid,uuid,jsonb),bootik.bk_attendance_state(uuid,uuid,uuid,uuid,uuid,boolean),bootik.bk_crm_profile_save(uuid,uuid,uuid,uuid,uuid,uuid,jsonb),bootik.bk_crm_profiles(uuid,uuid,uuid,uuid,uuid) to bootik_runtime;
commit;
