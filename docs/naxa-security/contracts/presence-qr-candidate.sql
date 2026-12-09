-- One-time, worker-specific QR challenge plus fresh GPS declaration; independent manager review remains mandatory.
begin;
create table sec_private.presence_challenges(
 id uuid primary key,organization_id uuid not null,site_id uuid not null,shift_id uuid not null references public.sec_shifts(id),worker_id uuid not null references auth.users(id),issuer_id uuid not null references auth.users(id),
 action text not null check(action in ('arrival','departure','pause_start','pause_end')),digest text not null unique check(digest ~ '^[a-f0-9]{64}$'),
 issued_at timestamptz not null default now(),expires_at timestamptz not null,used_event uuid unique,used_hash text,used_receipt jsonb,
 foreign key(organization_id,site_id) references public.sec_sites(organization_id,id),check(worker_id<>issuer_id),check(expires_at>issued_at and expires_at<=issued_at+interval '120 seconds'),
 check((used_event is null and used_hash is null and used_receipt is null) or (used_event is not null and used_hash is not null and used_receipt is not null))
);
revoke all on sec_private.presence_challenges from public,anon,authenticated;
alter table public.sec_attendance_drafts add column qr_challenge_id uuid references sec_private.presence_challenges(id);
create unique index sec_attendance_qr_once on public.sec_attendance_drafts(qr_challenge_id) where qr_challenge_id is not null;
create function sec_private.presence_qr(p_org uuid,p_site uuid,p_event uuid,p_op text,p_target uuid,p_detail jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog as $f$
declare r text;sh public.sec_shifts%rowtype;v sec_private.presence_challenges%rowtype;token text;h text;op_action text;lat double precision;lon double precision;accuracy double precision;obs timestamptz;src text;mock boolean;draft uuid;result jsonb;
begin
 r:=sec_private.field_role(p_org,p_site);
 if coalesce(r,'') not in ('owner','manager','operator') or p_event is null or p_target is null or p_op is null or jsonb_typeof(p_detail) is distinct from 'object' or octet_length(p_detail::text)>2048 then raise exception 'denied' using errcode='42501';end if;
 token:=p_detail->>'token';
 if token is null or token !~ '^[a-f0-9]{64}$' then raise exception 'invalid token' using errcode='22023';end if;
 h:=encode(sha256(convert_to(p_detail::text,'UTF8')),'hex');
 perform pg_advisory_xact_lock(hashtextextended(p_event::text,411));
 if p_op='issue' then
  if r not in ('owner','manager') then raise exception 'manager required' using errcode='42501';end if;
  if p_detail-'token'-'action'<>'{}'::jsonb then raise exception 'unknown fields' using errcode='22023';end if;
  op_action:=p_detail->>'action';
  if op_action is null or op_action not in ('arrival','departure','pause_start','pause_end') then raise exception 'invalid action' using errcode='22023';end if;
  select * into sh from public.sec_shifts where id=p_target and organization_id=p_org and site_id=p_site for update;
  if not found or sh.agent_id=auth.uid() then raise exception 'shift denied' using errcode='42501';end if;
  select * into v from sec_private.presence_challenges where id=p_event;
  if found then
   if v.organization_id<>p_org or v.site_id<>p_site or v.shift_id<>p_target or v.issuer_id<>auth.uid() or v.action<>op_action or v.digest<>encode(sha256(convert_to(token,'UTF8')),'hex') then raise exception 'event conflict' using errcode='23505';end if;
  else
   if sh.state<>'accepted' or (now()<sh.starts_at or now()>=sh.ends_at) or not exists(select 1 from public.sec_site_memberships sm join public.sec_memberships m using(organization_id,user_id) where sm.organization_id=p_org and sm.site_id=p_site and sm.user_id=sh.agent_id and sm.active and m.active and m.role in ('owner','manager','operator')) then raise exception 'shift unavailable' using errcode='42501';end if;
   if exists(select 1 from sec_private.presence_challenges where shift_id=sh.id and action=op_action and used_event is null and expires_at>now()) then raise exception 'active challenge exists' using errcode='23505';end if;
   insert into sec_private.presence_challenges(id,organization_id,site_id,shift_id,worker_id,issuer_id,action,digest,expires_at) values(p_event,p_org,p_site,sh.id,sh.agent_id,auth.uid(),op_action,encode(sha256(convert_to(token,'UTF8')),'hex'),least(now()+interval '120 seconds',sh.ends_at)) returning * into v;
   insert into public.sec_access_audit(organization_id,site_id,actor_id,operation,object_id) values(p_org,p_site,auth.uid(),'presence_qr_issue',v.id);
  end if;
  result:=jsonb_build_object('challenge_id',v.id,'shift_id',v.shift_id,'action',v.action,'expires_at',v.expires_at,'state','issued');
 elsif p_op='consume' then
  if p_detail-'token'-'lat'-'lon'-'accuracy_m'-'observed_at'-'source'-'mock_reported'<>'{}'::jsonb then raise exception 'unknown fields' using errcode='22023';end if;
  select * into v from sec_private.presence_challenges where id=p_target and organization_id=p_org and site_id=p_site and worker_id=auth.uid() for update;
  if not found or v.digest<>encode(sha256(convert_to(token,'UTF8')),'hex') then raise exception 'challenge denied' using errcode='42501';end if;
  if v.used_event is not null then
   if v.used_event=p_event and v.used_hash=h then return v.used_receipt;end if;
   raise exception 'challenge consumed' using errcode='42501';
  end if;
  if v.expires_at<=now() then raise exception 'challenge expired' using errcode='42501';end if;
  select * into sh from public.sec_shifts where id=v.shift_id and organization_id=p_org and site_id=p_site for update;
  if not found or sh.agent_id<>auth.uid() or sh.state<>'accepted' or now() not between sh.starts_at and sh.ends_at then raise exception 'shift unavailable' using errcode='42501';end if;
  if jsonb_typeof(p_detail->'lat') is distinct from 'number' or jsonb_typeof(p_detail->'lon') is distinct from 'number' or jsonb_typeof(p_detail->'accuracy_m') is distinct from 'number' or jsonb_typeof(p_detail->'observed_at') is distinct from 'string' then raise exception 'invalid GPS' using errcode='22023';end if;
  lat:=(p_detail->>'lat')::double precision;lon:=(p_detail->>'lon')::double precision;accuracy:=(p_detail->>'accuracy_m')::double precision;obs:=(p_detail->>'observed_at')::timestamptz;src:=p_detail->>'source';mock:=(p_detail->>'mock_reported')::boolean;
  if obs is null or lat is null or lon is null or accuracy is null or lat not between -90 and 90 or lon not between -180 and 180 or accuracy<=0 or accuracy>100 or obs not between greatest(now()-interval '120 seconds',sh.starts_at) and now() or not coalesce((src='browser' and mock is null) or (src='android' and mock is false),false) then raise exception 'invalid GPS declaration' using errcode='22023';end if;
  insert into public.sec_attendance_drafts(organization_id,site_id,reporter_id,request_id,action,lat,lon,accuracy_m,observed_at,source,mock_reported,qr_challenge_id)
  values(p_org,p_site,auth.uid(),p_event,v.action,lat,lon,accuracy,obs,src,mock,v.id) returning id into draft;
  result:=jsonb_build_object('challenge_id',v.id,'shift_id',v.shift_id,'action',v.action,'draft_id',draft,'state','pending_review','organization_id',p_org,'site_id',p_site,'actor_id',auth.uid(),'event_id',p_event,'operation',p_op,'physical_presence_certified',false);
  update sec_private.presence_challenges set used_event=p_event,used_hash=h,used_receipt=result where id=v.id;
  insert into public.sec_access_audit(organization_id,site_id,actor_id,operation,object_id) values(p_org,p_site,auth.uid(),'presence_qr_consume',v.id);
  return result;
 else raise exception 'invalid operation' using errcode='22023';end if;
 return result||jsonb_build_object('organization_id',p_org,'site_id',p_site,'actor_id',auth.uid(),'event_id',p_event,'operation',p_op,'physical_presence_certified',false);
end $f$;
revoke all on function sec_private.presence_qr(uuid,uuid,uuid,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function sec_private.presence_qr(uuid,uuid,uuid,text,uuid,jsonb) to authenticated;
create function public.sec_presence_qr(p_org uuid,p_site uuid,p_event uuid,p_op text,p_target uuid,p_detail jsonb) returns jsonb language sql security invoker set search_path=pg_catalog as $r$select sec_private.presence_qr(p_org,p_site,p_event,p_op,p_target,p_detail)$r$;
revoke all on function public.sec_presence_qr(uuid,uuid,uuid,text,uuid,jsonb) from public,anon;
grant execute on function public.sec_presence_qr(uuid,uuid,uuid,text,uuid,jsonb) to authenticated;
create function public.sec_attendance_pointer(p_org uuid,p_site uuid) returns jsonb language plpgsql stable security invoker set search_path=pg_catalog as $ptr$
declare r text;sh public.sec_shifts%rowtype;x record;phase text:='off_duty';next_actions jsonb:='[]';recent jsonb;team jsonb:='[]';n bigint;last_at timestamptz;pending integer:=0;anomaly boolean:=false;
begin
 r:=sec_private.field_role(p_org,p_site);
 if coalesce(r,'') not in ('owner','manager','operator') then raise exception 'pointer denied' using errcode='42501';end if;
 select count(*) into n from public.sec_shifts where organization_id=p_org and site_id=p_site and agent_id=auth.uid() and state='accepted' and starts_at<=now() and ends_at>=now();
 if n=1 then
  select * into sh from public.sec_shifts where organization_id=p_org and site_id=p_site and agent_id=auth.uid() and state='accepted' and starts_at<=now() and ends_at>=now();
  for x in select * from (select id,action,observed_at,state from public.sec_attendance_drafts where organization_id=p_org and site_id=p_site and reporter_id=auth.uid() and observed_at between sh.starts_at and sh.ends_at and state<>'rejected' union all select id,kind,observed_at,case when state='approved' then 'reviewed' else 'pending_review' end from public.sec_presence_exceptions where organization_id=p_org and site_id=p_site and shift_id=sh.id and worker_id=auth.uid() and kind<>'absence' and state<>'rejected') q order by observed_at,id loop
   if x.state='pending_review' then pending:=pending+1;end if;
   if last_at is not null and x.observed_at<=last_at then anomaly:=true;exit;end if;
   if phase='off_duty' and x.action='arrival' then phase:='on_duty';elsif phase='on_duty' and x.action='pause_start' then phase:='on_break';elsif phase='on_break' and x.action='pause_end' then phase:='on_duty';elsif phase='on_duty' and x.action='departure' then phase:='finished';else anomaly:=true;exit;end if;
   last_at:=x.observed_at;
  end loop;
  if anomaly then phase:='review_required';else next_actions:=case phase when 'off_duty' then '["arrival"]'::jsonb when 'on_duty' then '["pause_start","departure"]'::jsonb when 'on_break' then '["pause_end"]'::jsonb else '[]'::jsonb end;end if;
 elsif n>1 then phase:='review_required';end if;
 select coalesce(jsonb_agg(to_jsonb(d) order by d.observed_at desc,d.id),'[]'::jsonb) into recent from (select id,action,state,observed_at,accuracy_m from public.sec_attendance_drafts where organization_id=p_org and site_id=p_site and reporter_id=auth.uid() order by observed_at desc,id limit 20)d;
 if r in ('owner','manager') then select coalesce(jsonb_agg(to_jsonb(d) order by d.observed_at desc,d.id),'[]'::jsonb) into team from (select id,reporter_id,action,state,observed_at,accuracy_m from public.sec_attendance_drafts where organization_id=p_org and site_id=p_site order by observed_at desc,id limit 50)d;end if;
 return jsonb_build_object('organization_id',p_org,'site_id',p_site,'actor_id',auth.uid(),'shift_id',sh.id,'phase',phase,'pending',pending,'allowed_actions',next_actions,'mine',recent,'team',team,'can_manage',r in ('owner','manager'),'physical_presence_certified',false);
end $ptr$;
revoke all on function public.sec_attendance_pointer(uuid,uuid) from public,anon,authenticated;
grant execute on function public.sec_attendance_pointer(uuid,uuid) to authenticated;
-- State-guided clocking, reuses the attendance draft journal. Never physical certification.
create function sec_private.attendance_record(p_org uuid,p_site uuid,p_shift uuid,p_event uuid,p_action text,p_detail jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog as $ar$
declare sh public.sec_shifts%rowtype; old public.sec_attendance_drafts%rowtype; snap jsonb; obs timestamptz; lat double precision; lon double precision; accuracy double precision; src text; mock boolean;
begin
 if coalesce(sec_private.field_role(p_org,p_site),'') not in ('owner','manager','operator') or p_shift is null or p_event is null or p_action is null or p_action not in ('arrival','pause_start','pause_end','departure') then raise exception 'record denied' using errcode='42501';end if;
 if jsonb_typeof(p_detail) is distinct from 'object' or p_detail-'lat'-'lon'-'accuracy_m'-'observed_at'-'source'-'mock_reported'<>'{}'::jsonb or octet_length(p_detail::text)>2048 or jsonb_typeof(p_detail->'lat') is distinct from 'number' or jsonb_typeof(p_detail->'lon') is distinct from 'number' or jsonb_typeof(p_detail->'accuracy_m') is distinct from 'number' or jsonb_typeof(p_detail->'observed_at') is distinct from 'string' or jsonb_typeof(p_detail->'source') is distinct from 'string' then raise exception 'invalid evidence' using errcode='22023';end if;
 lat:=(p_detail->>'lat')::double precision;lon:=(p_detail->>'lon')::double precision;accuracy:=(p_detail->>'accuracy_m')::double precision;obs:=(p_detail->>'observed_at')::timestamptz;src:=p_detail->>'source';mock:=(p_detail->>'mock_reported')::boolean;
 if not isfinite(obs) or lat not between -90 and 90 or lon not between -180 and 180 or accuracy<=0 or accuracy>100 or not coalesce((src='browser' and mock is null) or (src='android' and mock is false),false) then raise exception 'invalid position' using errcode='22023';end if;
 select * into sh from public.sec_shifts where id=p_shift and organization_id=p_org and site_id=p_site and agent_id=auth.uid() for update;
 if not found then raise exception 'shift denied' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||auth.uid()::text,10));
 perform pg_advisory_xact_lock(hashtextextended(p_event::text,422));
 select * into old from public.sec_attendance_drafts where request_id=p_event;
 if found then
  if old.organization_id<>p_org or old.site_id<>p_site or old.reporter_id<>auth.uid() or old.action<>p_action or old.lat<>lat or old.lon<>lon or old.accuracy_m<>accuracy or old.observed_at<>obs or old.source<>src or old.mock_reported is distinct from mock or old.qr_challenge_id is not null or obs not between sh.starts_at and sh.ends_at then raise exception 'event conflict' using errcode='23505';end if;
 else
  if sh.state<>'accepted' or now() not between sh.starts_at and sh.ends_at or obs not between greatest(sh.starts_at,now()-interval '120 seconds') and now() then raise exception 'shift or evidence unavailable' using errcode='22023';end if;
  snap:=public.sec_attendance_pointer(p_org,p_site);
  if snap->>'shift_id' is distinct from p_shift::text or not ((snap->'allowed_actions')?p_action) or exists(select 1 from public.sec_attendance_drafts d where d.organization_id=p_org and d.site_id=p_site and d.reporter_id=auth.uid() and d.observed_at between sh.starts_at and sh.ends_at and d.observed_at>=obs and d.state<>'rejected') or exists(select 1 from public.sec_presence_exceptions x where x.organization_id=p_org and x.site_id=p_site and x.shift_id=sh.id and x.state<>'rejected' and (x.kind='absence' or x.observed_at>=obs)) then raise exception 'sequence denied' using errcode='22023';end if;
  insert into public.sec_attendance_drafts(organization_id,site_id,reporter_id,request_id,action,lat,lon,accuracy_m,observed_at,source,mock_reported) values(p_org,p_site,auth.uid(),p_event,p_action,lat,lon,accuracy,obs,src,mock) returning * into old;
  insert into public.sec_access_audit(organization_id,site_id,actor_id,operation,object_id) values(p_org,p_site,auth.uid(),'attendance_pointer_record',old.id);
 end if;
 return jsonb_build_object('organization_id',p_org,'site_id',p_site,'actor_id',auth.uid(),'shift_id',p_shift,'event_id',p_event,'action',p_action,'draft_id',old.id,'state',old.state,'physical_presence_certified',false);
end $ar$;
revoke all on function sec_private.attendance_record(uuid,uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function sec_private.attendance_record(uuid,uuid,uuid,uuid,text,jsonb) to authenticated;
create function public.sec_attendance_record(p_org uuid,p_site uuid,p_shift uuid,p_event uuid,p_action text,p_detail jsonb) returns jsonb language sql security invoker set search_path=pg_catalog as $ar_rpc$select sec_private.attendance_record(p_org,p_site,p_shift,p_event,p_action,p_detail)$ar_rpc$;
revoke all on function public.sec_attendance_record(uuid,uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.sec_attendance_record(uuid,uuid,uuid,uuid,text,jsonb) to authenticated;
commit;
