-- Candidate only. Explicit My NAXA single-factor policy, not a global Supabase Auth change.
begin;
create function naxa_control_private.staff_password_session(p_actor uuid,p_session uuid)
returns boolean language sql stable security definer set search_path to 'pg_catalog' as $$
 select exists(
  select 1 from naxa_control_private.operators o
  join auth.users u on u.id=o.user_id
  join auth.sessions s on s.user_id=u.id
  left join naxa_control_private.password_lifecycle p on p.user_id=o.user_id
  where o.user_id=p_actor and naxa_control_private.operator_eligible(o.user_id)
   and u.email_confirmed_at is not null and u.raw_app_meta_data->>'app_code'='naxa-control'
   and (p.state='ready' or (p.user_id is null and u.raw_app_meta_data->>'control_password_managed' is distinct from 'true'))
   and s.id=p_session and s.aal::text='aal1'
   and s.created_at>=now()-interval '10 minutes'
   and (s.not_after is null or s.not_after>now())
   and (o.sessions_valid_after is null or s.created_at>o.sessions_valid_after)
   and exists(select 1 from auth.mfa_amr_claims m where m.session_id=s.id and m.authentication_method='password' and m.created_at>=now()-interval '10 minutes')
 )
$$;
revoke all on function naxa_control_private.staff_password_session(uuid,uuid) from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION naxa_control_private.client_grillad_reserve(p_id uuid, p_phone text, p_org text, p_site text, p_plan text, p_note text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' or (auth.jwt()->>'aal' is distinct from 'aal2' and not naxa_control_private.staff_password_session(auth.uid(),case when auth.jwt()->>'session_id' ~ '^[0-9a-fA-F-]{36} then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_id is null or p_phone is null or p_phone !~ '^[+][1-9][0-9]{7,14}$' or length(coalesce(btrim(p_org),'')) not between 2 and 160 or length(coalesce(btrim(p_site),'')) not between 2 and 160 or length(coalesce(btrim(p_note),'')) not between 15 and 500 or not exists(select 1 from famille_core.plans p join famille_core.applications a on a.id=p.app_id where a.code='grillad' and a.status in ('active','planned') and p.code=p_plan and p.status='active' and p.code in ('grillad_access_month','grillad_access_year','grillad_premium_month','grillad_premium_year')) then raise exception 'CONTROL_INVALID_CLIENT' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('control-client:'||p_phone,0));
 if exists(select 1 from auth.users u where ltrim(u.phone,'+')=ltrim(p_phone,'+')) then raise exception 'CONTROL_EXISTING_IDENTITY_REVIEW' using errcode='42501';end if;
 insert into naxa_control_private.client_provision_requests(id,actor,phone,organization_name,site_name,plan_code,identity_note,state) values(p_id,auth.uid(),p_phone,btrim(p_org),btrim(p_site),p_plan,btrim(p_note),'reserved');
 insert into naxa_control_private.action_log(actor,action_code,target,reason) values(auth.uid(),'client.grillad.reserve',p_id,'Verified identity and customer consent attested by administrator');
 return true;
end $function$
 then (auth.jwt()->>'session_id')::uuid else null end)) then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_id is null or p_phone is null or p_phone !~ '^[+][1-9][0-9]{7,14}$' or length(coalesce(btrim(p_org),'')) not between 2 and 160 or length(coalesce(btrim(p_site),'')) not between 2 and 160 or length(coalesce(btrim(p_note),'')) not between 15 and 500 or not exists(select 1 from famille_core.plans p join famille_core.applications a on a.id=p.app_id where a.code='grillad' and a.status in ('active','planned') and p.code=p_plan and p.status='active' and p.code in ('grillad_access_month','grillad_access_year','grillad_premium_month','grillad_premium_year')) then raise exception 'CONTROL_INVALID_CLIENT' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('control-client:'||p_phone,0));
 if exists(select 1 from auth.users u where ltrim(u.phone,'+')=ltrim(p_phone,'+')) then raise exception 'CONTROL_EXISTING_IDENTITY_REVIEW' using errcode='42501';end if;
 insert into naxa_control_private.client_provision_requests(id,actor,phone,organization_name,site_name,plan_code,identity_note,state) values(p_id,auth.uid(),p_phone,btrim(p_org),btrim(p_site),p_plan,btrim(p_note),'reserved');
 insert into naxa_control_private.action_log(actor,action_code,target,reason) values(auth.uid(),'client.grillad.reserve',p_id,'Verified identity and customer consent attested by administrator');
 return true;
end $function$;

CREATE OR REPLACE FUNCTION naxa_control_private.client_grillad_status(p_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' or (auth.jwt()->>'aal' is distinct from 'aal2' and not naxa_control_private.staff_password_session(auth.uid(),case when auth.jwt()->>'session_id' ~ '^[0-9a-fA-F-]{36} then
  raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';
 end if;
 return coalesce((select r.state from naxa_control_private.client_provision_requests r
  where r.id=p_id and r.actor=auth.uid()),'not_found');
end
$function$
 then (auth.jwt()->>'session_id')::uuid else null end)) then
  raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';
 end if;
 return coalesce((select r.state from naxa_control_private.client_provision_requests r
  where r.id=p_id and r.actor=auth.uid()),'not_found');
end
$function$;

CREATE OR REPLACE FUNCTION naxa_control_private.native_client_admin(p_actor uuid, p_session uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
  select exists (
    select 1
    from naxa_control_private.operators o
    join auth.users u on u.id=o.user_id
    join auth.sessions s on s.user_id=u.id
    left join naxa_control_private.password_lifecycle w on w.user_id=o.user_id
    where o.user_id=p_actor and o.active and o.role_code='administrator'
      and s.id=p_session and (s.aal::text='aal2' or naxa_control_private.staff_password_session(p_actor,p_session))
      and (s.not_after is null or s.not_after>now())
      and (o.sessions_valid_after is null or s.created_at>o.sessions_valid_after)
      and u.raw_app_meta_data->>'app_code'='naxa-control'
      and (w.state='ready' or (w.user_id is null and u.raw_app_meta_data->>'control_password_managed' is distinct from 'true'))
  )
$function$;

CREATE OR REPLACE FUNCTION naxa_control_private.operator_role()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
 select o.role_code from naxa_control_private.operators o
 join auth.users u on u.id=o.user_id
 left join naxa_control_private.password_lifecycle p on p.user_id=o.user_id
 where o.user_id=auth.uid() and naxa_control_private.session_allowed()
 and u.raw_app_meta_data->>'app_code'='naxa-control'
 and (
  (p.state='ready' and (auth.jwt()->>'aal'='aal2' or (auth.jwt()->>'aal'='aal1' and o.role_code in ('commercial','technical','brand_ambassador'))))
  or (p.user_id is null and u.raw_app_meta_data->>'control_password_managed' is distinct from 'true' and auth.jwt()->>'aal'='aal2')
  or (auth.jwt()->>'aal'='aal1' and naxa_control_private.staff_password_session(auth.uid(),case when auth.jwt()->>'session_id' ~ '^[0-9a-fA-F-]{36}
 )
$function$
 then (auth.jwt()->>'session_id')::uuid else null end))
 )
$function$;

CREATE OR REPLACE FUNCTION naxa_control_private.password_status()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
 select jsonb_build_object('state',case when p.state='temporary' and p.expires_at<=now() then 'expired' else coalesce(p.state,case when u.raw_app_meta_data->>'control_password_managed'='true' then 'blocked' else 'legacy' end) end,
 'mfa_required',case when auth.jwt()->>'aal'='aal1' and naxa_control_private.staff_password_session(auth.uid(),case when auth.jwt()->>'session_id' ~ '^[0-9a-fA-F-]{36}
 'generation',p.generation)
 from naxa_control_private.operators o join auth.users u on u.id=o.user_id
 left join naxa_control_private.password_lifecycle p on p.user_id=o.user_id
 where o.user_id=auth.uid() and naxa_control_private.session_allowed() and u.raw_app_meta_data->>'app_code'='naxa-control'
$function$
 then (auth.jwt()->>'session_id')::uuid else null end) then false else (o.role_code not in ('commercial','technical','brand_ambassador') or p.user_id is null) end,
 'generation',p.generation)
 from naxa_control_private.operators o join auth.users u on u.id=o.user_id
 left join naxa_control_private.password_lifecycle p on p.user_id=o.user_id
 where o.user_id=auth.uid() and naxa_control_private.session_allowed() and u.raw_app_meta_data->>'app_code'='naxa-control'
$function$;

CREATE OR REPLACE FUNCTION naxa_control_private.password_transition(p_actor uuid, p_session uuid, p_target uuid, p_action text, p_generation uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare st naxa_control_private.password_lifecycle%rowtype; g uuid; actor_role text; actor_aal text; target_role text;
begin
 if p_actor is null or p_session is null or p_target is null or p_action is null then raise exception 'CONTROL_PASSWORD_DENIED' using errcode='42501';end if;
 perform pg_advisory_xact_lock(21439,4201);
 select o.role_code,s.aal::text into actor_role,actor_aal
 from naxa_control_private.operators o join auth.sessions s on s.user_id=o.user_id
 join auth.users u on u.id=o.user_id
 where o.user_id=p_actor and s.id=p_session and naxa_control_private.operator_eligible(o.user_id)
 and u.raw_app_meta_data->>'app_code'='naxa-control'
 and (o.sessions_valid_after is null or s.created_at>o.sessions_valid_after);
 if not found then raise exception 'CONTROL_PASSWORD_DENIED' using errcode='42501';end if;
 select o.role_code into target_role from naxa_control_private.operators o join auth.users u on u.id=o.user_id
 where o.user_id=p_target and u.raw_app_meta_data->>'app_code'='naxa-control'
 and u.raw_app_meta_data->>'control_password_managed'='true'
 and not exists(select 1 from famille_core.memberships m where m.user_id=p_target)
 and not exists(select 1 from famille_core.client_app_access c where c.user_id=p_target) for update of o;
 if not found or target_role='administrator' then raise exception 'CONTROL_PASSWORD_DENIED' using errcode='42501';end if;
 select * into st from naxa_control_private.password_lifecycle where user_id=p_target for update;
 if p_action in ('begin_issue','begin_recover','finish_issue') then
  if p_actor=p_target or actor_role is distinct from 'administrator' or (actor_aal is distinct from 'aal2' and not naxa_control_private.staff_password_session(p_actor,p_session))
  or exists(select 1 from naxa_control_private.password_lifecycle where user_id=p_actor and state<>'ready')
  or (exists(select 1 from auth.users where id=p_actor and raw_app_meta_data->>'control_password_managed'='true') and not exists(select 1 from naxa_control_private.password_lifecycle where user_id=p_actor and state='ready')) then raise exception 'CONTROL_PASSWORD_DENIED' using errcode='42501';end if;
 elsif p_action in ('begin_rotate','finish_rotate') then
  if p_actor<>p_target or coalesce(actor_aal,'') not in ('aal1','aal2') then raise exception 'CONTROL_PASSWORD_DENIED' using errcode='42501';end if;
 else raise exception 'CONTROL_PASSWORD_DENIED' using errcode='42501';end if;
 if p_action in ('begin_issue','begin_recover') then
  if p_generation is distinct from st.generation then raise exception 'CONTROL_PASSWORD_STALE' using errcode='40001';end if;
  if p_action='begin_issue' and st.state in ('issuing','rotating') then raise exception 'CONTROL_PASSWORD_STALE' using errcode='40001';end if;
  if p_action='begin_recover' and (st.state is null or st.state not in ('issuing','rotating') or st.changed_at>clock_timestamp()-interval '10 minutes') then raise exception 'CONTROL_PASSWORD_RECOVERY_WAIT' using errcode='42501';end if;
  g:=gen_random_uuid();
  insert into naxa_control_private.password_lifecycle(user_id,state,generation) values(p_target,'issuing',g)
  on conflict(user_id) do update set state='issuing',generation=excluded.generation,expires_at=null,changed_at=clock_timestamp();
  update naxa_control_private.operators set sessions_valid_after=clock_timestamp() where user_id=p_target;
 elsif p_action='finish_issue' then
  if st.state is distinct from 'issuing' or p_generation is distinct from st.generation then raise exception 'CONTROL_PASSWORD_STALE' using errcode='40001';end if;
  g:=st.generation;
  update naxa_control_private.password_lifecycle set state='temporary',expires_at=clock_timestamp()+interval '24 hours',changed_at=clock_timestamp() where user_id=p_target;
  update naxa_control_private.operators set sessions_valid_after=clock_timestamp() where user_id=p_target;
 elsif p_action='begin_rotate' then
  if st.state is distinct from 'temporary' or st.expires_at<=clock_timestamp() or p_generation is distinct from st.generation then raise exception 'CONTROL_PASSWORD_STALE' using errcode='40001';end if;
  g:=gen_random_uuid();
  update naxa_control_private.password_lifecycle set state='rotating',generation=g,expires_at=null,changed_at=clock_timestamp() where user_id=p_target;
 else
  if st.state is distinct from 'rotating' or p_generation is distinct from st.generation then raise exception 'CONTROL_PASSWORD_STALE' using errcode='40001';end if;
  g:=st.generation;
  update naxa_control_private.password_lifecycle set state='ready',changed_at=clock_timestamp() where user_id=p_target;
  update naxa_control_private.operators set sessions_valid_after=clock_timestamp() where user_id=p_target;
 end if;
 insert into naxa_control_private.action_log(actor,action_code,target,reason) values(p_actor,'password.'||p_action,p_target,'Managed credential lifecycle; no password stored');
 return g;
end $function$;

commit;
