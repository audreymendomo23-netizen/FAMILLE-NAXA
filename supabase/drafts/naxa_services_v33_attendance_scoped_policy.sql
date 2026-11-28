begin;
-- Rollback-by-default candidate. Site baseline + additive role/post restrictions.
-- Existing site revision also invalidates proofs after scoped changes.
create table public.ns_attendance_scope_rules (
 org_id uuid not null,site_id uuid not null,event_type text not null,
 scope_kind text not null check(scope_kind in ('role','post')),
 scope_key text not null,require_gps boolean not null,require_selfie boolean not null,
 updated_by uuid not null,updated_at timestamptz not null default clock_timestamp(),
 primary key(org_id,site_id,event_type,scope_kind,scope_key),
 foreign key(org_id,site_id,event_type) references public.ns_attendance_policies(org_id,site_id,event_type),
 foreign key(updated_by,org_id) references public.ns_members(id,org_id)
);
create table public.ns_attendance_scope_history (
 org_id uuid not null,site_id uuid not null,event_type text not null,site_revision bigint not null,
 scope_kind text not null,scope_key text not null,require_gps boolean not null,require_selfie boolean not null,
 changed_by uuid not null,changed_at timestamptz not null default clock_timestamp(),
 primary key(org_id,site_id,event_type,site_revision)
);
alter table public.ns_attendance_scope_rules enable row level security;
alter table public.ns_attendance_scope_history enable row level security;
revoke all on public.ns_attendance_scope_rules,public.ns_attendance_scope_history from public,anon,authenticated;
grant select on public.ns_attendance_scope_rules,public.ns_attendance_scope_history to authenticated;
create policy ns_scope_manager_read on public.ns_attendance_scope_rules for select to authenticated using(public.ns_can_manage_site(org_id,site_id));
create policy ns_scope_history_manager_read on public.ns_attendance_scope_history for select to authenticated using(public.ns_can_manage_site(org_id,site_id));
-- Force site policy mutations through the existing versioned RPC; no raw writes.
revoke insert,update,delete on public.ns_attendance_policies from authenticated;

-- Attendance-only permission: never broaden the generic site permission.
create function public.ns_attendance_scope_operable(p_org uuid,p_site uuid,p_post uuid)
returns boolean language sql stable security definer set search_path='' as $f$
 select public.ns_current_member_id(p_org) is not null
 and exists(select 1 from public.ns_sites s join public.ns_organizations o on o.id=s.org_id where s.org_id=p_org and s.id=p_site and s.status='active' and o.status='active')
 and case when p_post is null then public.ns_can_operate_site(p_org,p_site)
 else public.ns_can_operate_workstation(p_org,p_site,p_post) and exists(select 1 from public.ns_workstations w where w.org_id=p_org and w.site_id=p_site and w.id=p_post and w.status='active') end
$f$;
revoke all on function public.ns_attendance_scope_operable(uuid,uuid,uuid) from public,anon,authenticated;

create function public.ns_attendance_any_site_operation(p_org uuid,p_site uuid)
returns boolean language sql stable security definer set search_path='' as $f$
 select public.ns_attendance_scope_operable(p_org,p_site,null)
 or exists(select 1 from public.ns_workstations w where w.org_id=p_org and w.site_id=p_site and public.ns_attendance_scope_operable(p_org,p_site,w.id))
$f$;
revoke all on function public.ns_attendance_any_site_operation(uuid,uuid) from public,anon,authenticated;

create function public.ns_attendance_effective_internal(p_org uuid,p_site uuid,p_post uuid,p_event text,p_preview boolean default false)
returns public.ns_attendance_policies language plpgsql volatile security definer set search_path='' as $f$
declare p public.ns_attendance_policies%rowtype; r text; extra_gps boolean;extra_selfie boolean;
begin
 if not (public.ns_attendance_scope_operable(p_org,p_site,p_post) or (p_preview and p_post is null and public.ns_attendance_any_site_operation(p_org,p_site)))
 or p_event is null or p_event not in ('staff_clock_in','staff_break_start','staff_break_end','staff_clock_out') then raise exception 'NS_ATTENDANCE_SCOPE_FORBIDDEN' using errcode='42501';end if;
 perform pg_catalog.pg_advisory_xact_lock_shared(pg_catalog.hashtextextended(p_org::text||':'||p_site::text||':'||p_event,0));
 select * into p from public.ns_attendance_policies where org_id=p_org and site_id=p_site and event_type=p_event;
 select role_code into r from public.ns_members where org_id=p_org and id=public.ns_current_member_id(p_org);
 select coalesce(bool_or(x.require_gps),false),coalesce(bool_or(x.require_selfie),false) into extra_gps,extra_selfie
 from public.ns_attendance_scope_rules x where x.org_id=p_org and x.site_id=p_site and x.event_type=p_event and
 ((x.scope_kind='role' and x.scope_key=r) or (x.scope_kind='post' and
 (x.scope_key=p_post::text or (p_post is null and exists(select 1 from public.ns_workstations w where w.org_id=p_org and w.site_id=p_site and w.id::text=x.scope_key and w.status='active' and public.ns_can_operate_workstation(p_org,p_site,w.id))))));
 p.org_id:=p_org;p.site_id:=p_site;p.event_type:=p_event;p.revision:=coalesce(p.revision,0);
 p.require_gps:=coalesce(p.require_gps,false) or extra_gps or (p_event in ('staff_clock_in','staff_clock_out') and exists(select 1 from public.ns_organizations where id=p_org and business_mode in ('single_site_multi_workstation','multi_site_network')));
 p.require_selfie:=coalesce(p.require_selfie,false) or extra_selfie;
 return p;
end $f$;
revoke all on function public.ns_attendance_effective_internal(uuid,uuid,uuid,text,boolean) from public,anon,authenticated;

create function public.ns_attendance_effective_rules(p_org uuid,p_site uuid,p_post uuid default null)
returns table(event_type text,revision bigint,require_gps boolean,require_selfie boolean,post_required boolean)
language plpgsql volatile security definer set search_path='' as $f$
declare a text; p public.ns_attendance_policies%rowtype;
begin
 foreach a in array array['staff_clock_in','staff_break_start','staff_break_end','staff_clock_out'] loop
 p:=public.ns_attendance_effective_internal(p_org,p_site,p_post,a,true);
 event_type:=a;revision:=p.revision;require_gps:=p.require_gps;require_selfie:=p.require_selfie;post_required:=not public.ns_can_operate_site(p_org,p_site);return next;
 end loop;
end $f$;
revoke all on function public.ns_attendance_effective_rules(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.ns_attendance_effective_rules(uuid,uuid,uuid) to authenticated;

create function public.ns_set_attendance_scope_rule(p_org uuid,p_site uuid,p_event text,p_kind text,p_key text,p_revision bigint,p_gps boolean,p_selfie boolean)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare m uuid:=public.ns_current_member_id(p_org); p public.ns_attendance_policies%rowtype;
begin
 if m is null or not public.ns_can_manage_site(p_org,p_site)
 or not exists(select 1 from public.ns_sites s join public.ns_organizations o on o.id=s.org_id where s.org_id=p_org and s.id=p_site and s.status='active' and o.status='active' and o.business_mode in ('single_site_multi_workstation','multi_site_network'))
 or p_event is null or p_event not in ('staff_clock_in','staff_break_start','staff_break_end','staff_clock_out')
 or p_kind is null or p_kind not in ('role','post') or p_key is null or p_gps is null or p_selfie is null
 or (p_kind='role' and p_key not in ('promoter','network_manager','site_manager','workstation_manager','cashier','receptionist','hair_stylist','pressing_operator','stock_manager','accountant'))
 or (p_kind='post' and not exists(select 1 from public.ns_workstations w where w.org_id=p_org and w.site_id=p_site and w.id::text=p_key and w.status='active'))
 then raise exception 'NS_ATTENDANCE_SCOPE_FORBIDDEN' using errcode='42501';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_org::text||':'||p_site::text||':'||p_event,0));
 select * into p from public.ns_attendance_policies where org_id=p_org and site_id=p_site and event_type=p_event;
 if p_revision is distinct from coalesce(p.revision,0) then raise exception 'NS_ATTENDANCE_POLICY_CHANGED';end if;
 insert into public.ns_attendance_policies(org_id,site_id,event_type,require_gps,require_selfie,updated_by)
 values(p_org,p_site,p_event,p_event in ('staff_clock_in','staff_clock_out'),false,m)
 on conflict(org_id,site_id,event_type) do update set updated_by=m returning * into p;
 insert into public.ns_attendance_scope_rules(org_id,site_id,event_type,scope_kind,scope_key,require_gps,require_selfie,updated_by)
 values(p_org,p_site,p_event,p_kind,p_key,p_gps,p_selfie,m)
 on conflict(org_id,site_id,event_type,scope_kind,scope_key) do update set require_gps=excluded.require_gps,require_selfie=excluded.require_selfie,updated_by=m,updated_at=clock_timestamp();
 insert into public.ns_attendance_scope_history(org_id,site_id,event_type,site_revision,scope_kind,scope_key,require_gps,require_selfie,changed_by)
 values(p_org,p_site,p_event,p.revision,p_kind,p_key,p_gps,p_selfie,m);
 return jsonb_build_object('revision',p.revision,'require_gps',p_gps,'require_selfie',p_selfie);
end $f$;
revoke all on function public.ns_set_attendance_scope_rule(uuid,uuid,text,text,text,bigint,boolean,boolean) from public,anon,authenticated;
grant execute on function public.ns_set_attendance_scope_rule(uuid,uuid,text,text,text,bigint,boolean,boolean) to authenticated;

create or replace function public.ns_attendance_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare p public.ns_attendance_policies%rowtype; e public.ns_attendance_evidence%rowtype;
begin
 if new.actor_member_id is distinct from new.staff_member_id or new.actor_member_id is distinct from public.ns_current_member_id(new.org_id) then raise exception 'NS_ATTENDANCE_SELF_ONLY'; end if;
 p:=public.ns_attendance_effective_internal(new.org_id,new.site_id,new.workstation_id,new.event_type);
 if new.event_type in ('staff_clock_in','staff_clock_out') and exists(select 1 from public.ns_organizations where id=new.org_id and business_mode in ('single_site_multi_workstation','multi_site_network')) then p.require_gps:=true; end if;
 select * into e from public.ns_attendance_evidence where event_id=new.id;
 if coalesce(p.require_gps,false) or coalesce(p.require_selfie,false) or e.event_id is not null then
  if e.event_id is null or (e.org_id,e.site_id,e.member_id,e.event_type,e.policy_revision,e.required_gps,e.required_selfie) is distinct from (new.org_id,new.site_id,new.staff_member_id,new.event_type,coalesce(p.revision,0),coalesce(p.require_gps,false),coalesce(p.require_selfie,false)) then raise exception 'NS_ATTENDANCE_EVIDENCE_REQUIRED'; end if;
 end if; return new;
end $$;

create or replace function public.ns_record_staff_time_with_evidence(p_event_id uuid,p_org_id uuid,p_site_id uuid,p_workstation_id uuid,p_event_type text,p_occurred_at timestamptz,p_policy_revision bigint,p_latitude double precision,p_longitude double precision,p_accuracy_m double precision,p_gps_captured_at timestamptz,p_selfie_captured_at timestamptz)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare m uuid; n text; p public.ns_attendance_policies%rowtype; path text; existing public.ns_staff_time_events%rowtype;
begin
 m:=public.ns_current_member_id(p_org_id);
 if m is null or not public.ns_attendance_scope_operable(p_org_id,p_site_id,p_workstation_id) then raise exception 'NS_ATTENDANCE_FORBIDDEN'; end if;
 select display_name into n from public.ns_members where id=m and org_id=p_org_id;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_event_id::text,0));
 select * into existing from public.ns_staff_time_events where id=p_event_id;
 if found then
  if (existing.org_id,existing.site_id,existing.staff_member_id,existing.event_type,existing.occurred_at,existing.workstation_id) is distinct from (p_org_id,p_site_id,m,p_event_type,p_occurred_at,p_workstation_id) then raise exception 'NS_ATTENDANCE_EVENT_CONFLICT'; end if;
  return jsonb_build_object('time_event_id',p_event_id,'recorded',true,'duplicate',true);
 end if;
 p:=public.ns_attendance_effective_internal(p_org_id,p_site_id,p_workstation_id,p_event_type);
 if p_event_type in ('staff_clock_in','staff_clock_out') and exists(select 1 from public.ns_organizations where id=p_org_id and business_mode in ('single_site_multi_workstation','multi_site_network')) then p.require_gps:=true; end if;
 if p_policy_revision is distinct from coalesce(p.revision,0) then raise exception 'NS_ATTENDANCE_POLICY_CHANGED'; end if;
 if p_occurred_at is null or p_occurred_at > clock_timestamp()+interval '1 minute' or p_occurred_at < clock_timestamp()-interval '5 minutes' then raise exception 'NS_ATTENDANCE_TIME_INVALID'; end if;
 if coalesce(p.require_gps,false) and (p_latitude is null or p_longitude is null or p_accuracy_m is null or p_gps_captured_at is null) then raise exception 'NS_ATTENDANCE_GPS_REQUIRED'; end if;
 if p_gps_captured_at is not null and abs(extract(epoch from p_gps_captured_at-p_occurred_at))>120 then raise exception 'NS_ATTENDANCE_GPS_STALE'; end if;
 if coalesce(p.require_selfie,false) and p_selfie_captured_at is null then raise exception 'NS_ATTENDANCE_SELFIE_REQUIRED'; end if;
 if p_selfie_captured_at is not null then
  if abs(extract(epoch from p_selfie_captured_at-p_occurred_at))>120 then raise exception 'NS_ATTENDANCE_SELFIE_STALE'; end if;
  path:=p_org_id::text||'/'||p_site_id::text||'/'||m::text||'/'||p_event_id::text||'.jpg';
  if not exists(select 1 from storage.objects o where o.bucket_id='ns-attendance-selfies' and o.name=path and o.owner_id=auth.uid()::text and o.created_at>=p_occurred_at-interval '2 minutes' and o.metadata->>'mimetype'='image/jpeg') then raise exception 'NS_ATTENDANCE_SELFIE_MISSING'; end if;
 end if;
 insert into public.ns_attendance_evidence(event_id,org_id,site_id,member_id,event_type,policy_revision,required_gps,required_selfie,latitude,longitude,accuracy_m,gps_captured_at,selfie_path,selfie_captured_at)
 values(p_event_id,p_org_id,p_site_id,m,p_event_type,coalesce(p.revision,0),coalesce(p.require_gps,false),coalesce(p.require_selfie,false),p_latitude,p_longitude,p_accuracy_m,p_gps_captured_at,path,p_selfie_captured_at);
 return public.ns_record_staff_time_event(p_event_id,p_org_id,p_site_id,p_workstation_id,m,n,p_event_type,p_occurred_at);
end $$;

create or replace function public.ns_stage_attendance_proof(p_event_id uuid,p_org uuid,p_site uuid,p_post uuid,p_event text,p_occurred timestamptz,p_revision bigint,p_latitude double precision,p_longitude double precision,p_accuracy double precision,p_gps_at timestamptz,p_selfie_at timestamptz)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare m uuid:=public.ns_current_member_id(p_org); p public.ns_attendance_policies%rowtype; s public.ns_attendance_staged_proof%rowtype; path text;
begin
 if m is null or not public.ns_attendance_scope_operable(p_org,p_site,p_post) or not exists(select 1 from public.ns_organizations where id=p_org and business_mode in ('single_site_multi_workstation','multi_site_network')) or p_event_id is null or p_event is null or p_event not in ('staff_clock_in','staff_break_start','staff_break_end','staff_clock_out') then raise exception 'NS_PROOF_FORBIDDEN';end if;
 if p_post is not null and not public.ns_can_operate_workstation(p_org,p_site,p_post) then raise exception 'NS_PROOF_FORBIDDEN';end if;
 if p_occurred is null or p_occurred>clock_timestamp()+interval '1 minute' or p_occurred<clock_timestamp()-interval '5 minutes' then raise exception 'NS_PROOF_TIME_INVALID';end if;
 p:=public.ns_attendance_effective_internal(p_org,p_site,p_post,p_event);
 if p_event in ('staff_clock_in','staff_clock_out') then p.require_gps:=true; end if;
 if p_revision is distinct from coalesce(p.revision,0) then raise exception 'NS_ATTENDANCE_POLICY_CHANGED';end if;
 if coalesce(p.require_gps,false) and (p_latitude is null or p_longitude is null or p_accuracy is null or p_gps_at is null) then raise exception 'NS_ATTENDANCE_GPS_REQUIRED';end if;
 if coalesce(p.require_selfie,false) and p_selfie_at is null then raise exception 'NS_ATTENDANCE_SELFIE_REQUIRED';end if;
 if (p_gps_at is not null and abs(extract(epoch from p_gps_at-p_occurred))>120) or (p_selfie_at is not null and abs(extract(epoch from p_selfie_at-p_occurred))>120) then raise exception 'NS_PROOF_STALE';end if;
 if p_selfie_at is not null then
  path:=p_org::text||'/'||p_site::text||'/'||m::text||'/'||p_event_id::text||'.jpg';
  if not exists(select 1 from storage.objects o where o.bucket_id='ns-attendance-selfies' and o.name=path and o.owner_id=auth.uid()::text and o.created_at>=p_occurred-interval '2 minutes' and o.metadata->>'mimetype'='image/jpeg') then raise exception 'NS_ATTENDANCE_SELFIE_MISSING';end if;
 end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_event_id::text,0));
 if exists(select 1 from public.ns_staff_time_events where id=p_event_id) then raise exception 'NS_PROOF_ALREADY_USED';end if;
 select * into s from public.ns_attendance_staged_proof where event_id=p_event_id;
 if found then
  if (s.org_id,s.site_id,s.member_id,s.workstation_id,s.event_type,s.occurred_at,s.policy_revision,s.latitude,s.longitude,s.accuracy_m,s.gps_captured_at,s.selfie_captured_at) is distinct from (p_org,p_site,m,p_post,p_event,p_occurred,p_revision,p_latitude,p_longitude,p_accuracy,p_gps_at,p_selfie_at) or s.expires_at<clock_timestamp() then raise exception 'NS_PROOF_CONFLICT';end if;
 else
  insert into public.ns_attendance_staged_proof(event_id,org_id,site_id,member_id,workstation_id,event_type,occurred_at,policy_revision,latitude,longitude,accuracy_m,gps_captured_at,selfie_captured_at,expires_at)
  values(p_event_id,p_org,p_site,m,p_post,p_event,p_occurred,p_revision,p_latitude,p_longitude,p_accuracy,p_gps_at,p_selfie_at,least(p_occurred+interval '5 minutes',clock_timestamp()+interval '5 minutes'));
 end if;
 return jsonb_build_object('proof_ref',p_event_id,'staged',true);
end $f$;



-- Patch only the canonical attendance mutation and the attendance branch of sync.
-- If the prior exact definition has drifted, refuse the whole candidate.
do $patch$ declare d text;old text;new text;
begin
 select pg_get_functiondef('public.ns_record_staff_time_event(uuid,uuid,uuid,uuid,uuid,text,text,timestamptz)'::regprocedure) into d;
 old:='if v_actor is null or not public.ns_can_operate_site(p_org_id,p_site_id) then';
 new:='if v_actor is null or not public.ns_attendance_scope_operable(p_org_id,p_site_id,p_workstation_id) then';
 if length(d)-length(replace(d,old,''))<>length(old) then raise exception 'NS_ATTENDANCE_RECORD_PATCH_DRIFT';end if;
 execute replace(d,old,new);
 select pg_get_functiondef('public.ns_apply_sync_event(uuid,uuid,uuid,uuid,uuid,bigint,text,text,text,jsonb)'::regprocedure) into d;
 old:='or not public.ns_can_operate_site(p_org_id, p_site_id) then';
 new:=$s$or not (public.ns_can_operate_site(p_org_id,p_site_id) or (p_action_code in ('staff_clock_in.recorded','staff_break_start.recorded','staff_break_end.recorded','staff_clock_out.recorded') and p_workstation_id is not null and public.ns_attendance_scope_operable(p_org_id,p_site_id,p_workstation_id))) then$s$;
 if length(d)-length(replace(d,old,''))<>length(old) then raise exception 'NS_ATTENDANCE_SYNC_SCOPE_PATCH_DRIFT';end if;
 execute replace(d,old,new);
end $patch$;

-- Selfie upload: scope can be site or a real authorized workstation. The
-- staged proof still binds the exact post and immutable occurrence.
create or replace function public.ns_attendance_selfie_upload_allowed(p_name text)
returns boolean language sql stable security definer set search_path='' as $f$
 select exists(select 1 from public.ns_members m join public.ns_sites s on s.org_id=m.org_id
 where m.id=public.ns_current_member_id(m.org_id) and public.ns_attendance_any_site_operation(m.org_id,s.id)
 and p_name ~ ('^'||m.org_id::text||'/'||s.id::text||'/'||m.id::text||'/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.]jpg$')
 and not exists(select 1 from public.ns_attendance_evidence e where e.selfie_path=p_name))
$f$;

-- A lost upload response can be reconciled by the same member only, during the
-- original five-minute stage window. Confirmed photos retain their existing RLS.
create function public.ns_attendance_pending_selfie_allowed(p_name text)
returns boolean language sql stable security definer set search_path='' as $f$
 select exists(select 1 from storage.objects o join public.ns_members m on m.id=public.ns_current_member_id(m.org_id)
 join public.ns_sites s on s.org_id=m.org_id
 where o.bucket_id='ns-attendance-selfies' and o.name=p_name and o.owner_id=auth.uid()::text
 and o.created_at>=now()-interval '5 minutes' and o.metadata->>'mimetype'='image/jpeg'
 and p_name ~ ('^'||m.org_id::text||'/'||s.id::text||'/'||m.id::text||'/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.]jpg$')
 and public.ns_attendance_any_site_operation(m.org_id,s.id)
 and not exists(select 1 from public.ns_attendance_evidence e where e.selfie_path=p_name))
$f$;
revoke all on function public.ns_attendance_pending_selfie_allowed(text) from public,anon,authenticated;
grant execute on function public.ns_attendance_pending_selfie_allowed(text) to authenticated;
create or replace function public.ns_attendance_selfie_read_allowed(p_name text)
returns boolean language sql stable security invoker set search_path='' as $f$
 select exists(select 1 from public.ns_attendance_evidence e where e.selfie_path=p_name)
 or public.ns_attendance_pending_selfie_allowed(p_name)
$f$;

rollback;
