begin;
-- NAXA SERVICES wheel draft and support bridge patterns: no legal approval or central delivery fabricated.
create table bootik.bk_wheel_drafts(
 id uuid primary key,organization_id uuid not null,app_id uuid not null,location_id uuid not null,activity_id uuid not null,actor uuid not null,
 name text not null check(length(name) between 2 and 100),terms text not null check(length(terms) between 30 and 2000),prizes jsonb not null,created_at timestamptz not null default clock_timestamp(),
 foreign key(activity_id,location_id,organization_id,app_id) references bootik.bk_activity_locations(activity_id,location_id,organization_id,app_id),
 foreign key(organization_id,app_id,actor) references bootik.bk_members(organization_id,app_id,user_id)
);
create table bootik.bk_support_messages(
 id uuid primary key,request_id uuid not null references bootik.bk_support_requests(id),actor uuid not null,message text not null check(length(message) between 3 and 2000),
 created_at timestamptz not null default clock_timestamp()
);
do $$ declare t text;begin foreach t in array array['bk_wheel_drafts','bk_support_messages'] loop
 execute format('alter table bootik.%I enable row level security',t);execute format('alter table bootik.%I force row level security',t);
 execute format('revoke all on bootik.%I from public,anon,authenticated',t);execute format('create policy bk_engagement_runtime on bootik.%I to bootik_runtime using(true) with check(true)',t);execute format('grant select,insert on bootik.%I to bootik_runtime',t);
end loop;end $$;
create function bootik.bk_wheel_draft(p_org uuid,p_app uuid,p_actor uuid,p_site uuid,p_activity uuid,p_id uuid,p_data jsonb)
returns uuid language plpgsql security invoker set search_path=pg_catalog,bootik as $$
declare old bootik.bk_wheel_drafts%rowtype;pr jsonb;nm text;terms0 text;label0 text;weight0 integer;
begin
 perform bootik.bk_assert_business_scope(p_org,p_app,p_actor,p_site,p_activity,'partners');
 if not exists(select 1 from bootik.bk_members where organization_id=p_org and app_id=p_app and user_id=p_actor and role='promoteur' and active) then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
 nm:=btrim(p_data->>'name');terms0:=btrim(p_data->>'terms');
 if p_id is null or nm is null or length(nm) not between 2 and 100 or terms0 is null or length(terms0) not between 30 and 2000 or jsonb_typeof(p_data->'prizes') is distinct from 'array' then raise exception 'BOOTIK_WHEEL_INVALID';end if;
 if jsonb_array_length(p_data->'prizes') not between 2 and 12 then raise exception 'BOOTIK_WHEEL_INVALID';end if;
 for pr in select value from jsonb_array_elements(p_data->'prizes') loop
  label0:=btrim(pr->>'label');weight0:=(pr->>'weight')::integer;
  if label0 is null or length(label0) not between 2 and 100 or weight0 is null or weight0 not between 1 and 10000 then raise exception 'BOOTIK_WHEEL_INVALID';end if;
 end loop;
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||':wheel:'||p_id::text,0));
 select * into old from bootik.bk_wheel_drafts where id=p_id and organization_id=p_org and app_id=p_app;
 if found then
  if (old.actor,old.location_id,old.activity_id,old.name,old.terms,old.prizes) is distinct from (p_actor,p_site,p_activity,nm,terms0,p_data->'prizes') then raise exception 'BOOTIK_IDEMPOTENCY_CONFLICT';end if;return old.id;
 end if;
 insert into bootik.bk_wheel_drafts(id,organization_id,app_id,location_id,activity_id,actor,name,terms,prizes) values(p_id,p_org,p_app,p_site,p_activity,p_actor,nm,terms0,p_data->'prizes');return p_id;
end $$;
create function bootik.bk_wheel_state(p_org uuid,p_app uuid,p_actor uuid,p_site uuid,p_activity uuid)
returns jsonb language plpgsql stable security invoker set search_path=pg_catalog,bootik as $$
begin
 perform bootik.bk_assert_business_scope(p_org,p_app,p_actor,p_site,p_activity,'partners');
 return jsonb_build_object('activation_allowed',false,'drafts',coalesce((select jsonb_agg(to_jsonb(d) order by created_at desc,id) from (select id,name,terms,prizes,created_at from bootik.bk_wheel_drafts where (organization_id,app_id,location_id,activity_id)=(p_org,p_app,p_site,p_activity) order by created_at desc,id limit 100)d),'[]'::jsonb));
end $$;
create function bootik.bk_support_message(p_org uuid,p_app uuid,p_actor uuid,p_site uuid,p_id uuid,p_request uuid,p_message text)
returns uuid language plpgsql security invoker set search_path=pg_catalog,bootik as $$
declare old bootik.bk_support_messages%rowtype;st text;msg text;
begin
 perform bootik.bk_assert_scope(p_org,p_app,p_actor,p_site);
 msg:=btrim(p_message);
 if p_id is null or msg is null or length(msg) not between 3 and 2000 then raise exception 'BOOTIK_SUPPORT_MESSAGE_INVALID';end if;
 select state into st from bootik.bk_support_requests where id=p_request and (organization_id,app_id,actor,location_id)=(p_org,p_app,p_actor,p_site) and kind='ticket';
 if not found then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||':support-message:'||p_id::text,0));
 select * into old from bootik.bk_support_messages where id=p_id and request_id=p_request and actor=p_actor;
 if found then if old.message is distinct from msg then raise exception 'BOOTIK_IDEMPOTENCY_CONFLICT';end if;return old.id;end if;
 if st<>'requested' then raise exception 'BOOTIK_SUPPORT_NOT_OPEN';end if;
 insert into bootik.bk_support_messages(id,request_id,actor,message) values(p_id,p_request,p_actor,msg);return p_id;
end $$;
create function bootik.bk_support_state(p_org uuid,p_app uuid,p_actor uuid,p_site uuid)
returns jsonb language plpgsql stable security invoker set search_path=pg_catalog,bootik as $$
begin
 perform bootik.bk_assert_scope(p_org,p_app,p_actor,p_site);
 return jsonb_build_object('central_connected',false,'tickets',coalesce((select jsonb_agg(to_jsonb(q) order by created_at desc,id) from (
 select t.id,t.state,t.created_at,coalesce((select jsonb_agg(to_jsonb(m) order by created_at,id) from (select id,message,created_at from bootik.bk_support_messages where request_id=t.id and actor=p_actor order by created_at desc,id limit 100)m),'[]'::jsonb) as messages
 from bootik.bk_support_requests t where (t.organization_id,t.app_id,t.actor,t.location_id)=(p_org,p_app,p_actor,p_site) and kind='ticket' order by created_at desc,id limit 50)q),'[]'::jsonb));
end $$;
revoke all on function bootik.bk_wheel_draft(uuid,uuid,uuid,uuid,uuid,uuid,jsonb),bootik.bk_wheel_state(uuid,uuid,uuid,uuid,uuid),bootik.bk_support_message(uuid,uuid,uuid,uuid,uuid,uuid,text),bootik.bk_support_state(uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function bootik.bk_wheel_draft(uuid,uuid,uuid,uuid,uuid,uuid,jsonb),bootik.bk_wheel_state(uuid,uuid,uuid,uuid,uuid),bootik.bk_support_message(uuid,uuid,uuid,uuid,uuid,uuid,text),bootik.bk_support_state(uuid,uuid,uuid,uuid) to bootik_runtime;
commit;
