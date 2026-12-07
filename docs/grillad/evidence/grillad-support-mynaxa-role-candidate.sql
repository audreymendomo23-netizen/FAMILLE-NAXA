-- Candidate: explicit GrillaD grant remains mandatory, only ALL-territory support agents eligible because queue is global. AAL2 and live session retained.
CREATE FUNCTION grillad_private.mynaxa_support_target(p_user uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog' AS $fn$
 select coalesce(exists(
  select 1 from naxa_control_private.operators o
  join auth.users u on u.id=o.user_id
  join naxa_control_private.operator_app_scopes s on s.user_id=o.user_id and s.revoked_at is null
  join famille_core.applications a on a.id=s.app_id and a.code='grillad' and a.status='active'
  join naxa_control_private.operator_territories t on t.user_id=o.user_id
  where o.user_id=p_user and o.active and o.role_code='support'
   and u.raw_app_meta_data->>'app_code'='naxa-control'
   and coalesce(to_jsonb(u)->>'is_anonymous','false')='false'
   and t.region_code='ALL' and t.territory is null
 ),false)
$fn$;
REVOKE ALL ON FUNCTION grillad_private.mynaxa_support_target(uuid) FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION grillad_private.agent_allowed(p_permission text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare u uuid:=auth.uid();sid uuid;ok boolean:=false;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or coalesce(auth.jwt()->>'aal','')<>'aal2' then return false;end if;
 begin sid:=(auth.jwt()->>'session_id')::uuid;exception when invalid_text_representation then return false;end;
 if sid is null or not exists(select 1 from auth.sessions where id=sid and user_id=u) or not exists(select 1 from grillad_private.support_agent_access where agent=u and enabled) then return false;end if;
 if p_permission is null or p_permission not in ('queue_view','ticket_view_assigned','ticket_reply') then return false;end if;
 ok:=coalesce(naxa_control_private.operator_role()='support',false) and grillad_private.mynaxa_support_target(u);
 return ok;
end $function$;
CREATE OR REPLACE FUNCTION public.grillad_central_agent_access(p_agent uuid, p_enabled boolean, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare a uuid;valid boolean:=false;why text:=btrim(p_reason);
begin
 perform grillad_private.central_overview();
 if p_agent is null or p_enabled is null or why is null or length(why) not between 10 and 300 or p_agent=auth.uid() then raise exception 'GRILLAD_AGENT_INPUT' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('grillad-agent:'||p_agent::text,0));
 if p_enabled then
  valid:=grillad_private.mynaxa_support_target(p_agent);
  if not valid then raise exception 'GRILLAD_AGENT_DENIED' using errcode='42501';end if;
 end if;
 insert into grillad_private.support_agent_access(agent,enabled) values(p_agent,p_enabled) on conflict(agent) do update set enabled=excluded.enabled;
 -- Release only GRILLAD assignments if access is revoked; conversation remains intact.
 if not p_enabled then
  update grillad_private.support_calls set status='ended',offer=null,answer=null,screen_stopped=true where agent=p_agent and status<>'ended';
  delete from grillad_private.support_assignments where agent=p_agent;
 end if;
 select id into a from famille_core.applications where code='grillad';
 insert into famille_core.audit_events(app_id,actor_id,action_code,entity_type,entity_id,metadata) values(a,auth.uid(),'grillad.agent_access','support_agent',p_agent::text,jsonb_build_object('enabled',p_enabled,'reason',why));
 return jsonb_build_object('agent',p_agent,'enabled',p_enabled);
end $function$;
