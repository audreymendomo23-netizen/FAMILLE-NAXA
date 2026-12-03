-- Candidate only: apply after STAFF profile V4; do not deploy before actual Auth orchestration and acceptance.
begin;
create table naxa_control_private.password_lifecycle(
 user_id uuid primary key references naxa_control_private.operators(user_id) on delete restrict,
 state text not null check(state in ('issuing','temporary','rotating','ready')),
 generation uuid not null,
 expires_at timestamptz,
 changed_at timestamptz not null default clock_timestamp(),
 check((state='temporary')=(expires_at is not null))
);
alter table naxa_control_private.password_lifecycle enable row level security;
revoke all on naxa_control_private.password_lifecycle from public,anon,authenticated,service_role;

-- Missing state is fail closed for new managed identities, legacy identities keep AAL2.
create or replace function naxa_control_private.operator_role() returns text
language sql stable security definer set search_path=pg_catalog as $$
 select o.role_code from naxa_control_private.operators o
 join auth.users u on u.id=o.user_id
 left join naxa_control_private.password_lifecycle p on p.user_id=o.user_id
 where o.user_id=auth.uid() and naxa_control_private.session_allowed()
 and u.raw_app_meta_data->>'app_code'='naxa-control'
 and (
  (p.state='ready' and (auth.jwt()->>'aal'='aal2' or (auth.jwt()->>'aal'='aal1' and o.role_code in ('commercial','technical','brand_ambassador'))))
  or (p.user_id is null and u.raw_app_meta_data->>'control_password_managed' is distinct from 'true' and auth.jwt()->>'aal'='aal2')
 )
$$;
-- No plaintext credentials, no hash, no session token in the registry.
create function naxa_control_private.password_status() returns jsonb
language sql stable security definer set search_path=pg_catalog as $$
 select jsonb_build_object('state',case when p.state='temporary' and p.expires_at<=now() then 'expired' else coalesce(p.state,case when u.raw_app_meta_data->>'control_password_managed'='true' then 'blocked' else 'legacy' end) end,
 'mfa_required',o.role_code not in ('commercial','technical','brand_ambassador') or p.user_id is null,
 'generation',p.generation)
 from naxa_control_private.operators o join auth.users u on u.id=o.user_id
 left join naxa_control_private.password_lifecycle p on p.user_id=o.user_id
 where o.user_id=auth.uid() and naxa_control_private.session_allowed() and u.raw_app_meta_data->>'app_code'='naxa-control'
$$;
revoke all on function naxa_control_private.password_status() from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.password_status() to authenticated;
create function public.naxa_control_password_status() returns jsonb language sql stable security invoker set search_path=pg_catalog as $$select naxa_control_private.password_status()$$;
revoke all on function public.naxa_control_password_status() from public,anon,authenticated,service_role;
grant execute on function public.naxa_control_password_status() to authenticated;

-- Service-only transition invoked by a trusted Auth Admin orchestrator AFTER validating
-- the actor JWT and, for rotation, re-authenticating the temporary password and checking
-- that the chosen password is different. No client can assert successful password change.
-- A failed/interrupted Auth API call leaves the account blocked for operator reconciliation.
create function naxa_control_private.password_transition(p_actor uuid,p_session uuid,p_target uuid,p_action text,p_generation uuid) returns uuid
language plpgsql security definer set search_path=pg_catalog as $$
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
  if p_actor=p_target or actor_role is distinct from 'administrator' or actor_aal is distinct from 'aal2'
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
end $$;
revoke all on function naxa_control_private.password_transition(uuid,uuid,uuid,text,uuid) from public,anon,authenticated,service_role;
grant usage on schema naxa_control_private to service_role;
grant execute on function naxa_control_private.password_transition(uuid,uuid,uuid,text,uuid) to service_role;
create function public.naxa_control_password_transition(p_actor uuid,p_session uuid,p_target uuid,p_action text,p_generation uuid default null) returns uuid
language sql security invoker set search_path=pg_catalog as $$
 select naxa_control_private.password_transition(p_actor,p_session,p_target,p_action,p_generation)
$$;
revoke all on function public.naxa_control_password_transition(uuid,uuid,uuid,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.naxa_control_password_transition(uuid,uuid,uuid,text,uuid) to service_role;
-- Admin-only minimal registry, never exposes credentials or Auth metadata.
create function naxa_control_private.password_register() returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.email) from (
 select o.user_id,u.email,o.role_code,o.active,p.generation,
 case when p.state='temporary' and p.expires_at<=now() then 'expired' else coalesce(p.state,'blocked') end as state,p.expires_at,
 coalesce(p.state in ('issuing','rotating') and p.changed_at<=now()-interval '10 minutes',false) as recovery_allowed
 from naxa_control_private.operators o join auth.users u on u.id=o.user_id
 left join naxa_control_private.password_lifecycle p on p.user_id=o.user_id where u.raw_app_meta_data->>'app_code'='naxa-control'
 and u.raw_app_meta_data->>'control_password_managed'='true' and o.role_code<>'administrator'
 order by u.email limit 200)x),'[]'::jsonb);
end $$;
revoke all on function naxa_control_private.password_register() from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.password_register() to authenticated;
create function public.naxa_control_password_register() returns jsonb language sql stable security invoker set search_path=pg_catalog as $$select naxa_control_private.password_register()$$;
revoke all on function public.naxa_control_password_register() from public,anon,authenticated,service_role;
grant execute on function public.naxa_control_password_register() to authenticated;
-- Locate only an orphan Auth identity created for this precise pending STAFF request.
-- Never adopt an ordinary client, another app identity or an already bound operator.
create function naxa_control_private.password_pending_identity(p_request uuid) returns uuid
language plpgsql stable security definer set search_path=pg_catalog as $$
declare candidate uuid;
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 select u.id into strict candidate from naxa_control_private.staff_requests r join auth.users u on lower(u.email)=r.email
 where r.id=p_request and r.provisioned_user is null and r.role_code in ('commercial','technical','brand_ambassador')
 and u.email_confirmed_at is not null and u.raw_app_meta_data->>'app_code'='naxa-control'
 and u.raw_app_meta_data->>'control_password_managed'='true' and u.raw_app_meta_data->>'control_request_id'=r.id::text
 and not exists(select 1 from naxa_control_private.operators o where o.user_id=u.id)
 and not exists(select 1 from famille_core.memberships m where m.user_id=u.id)
 and not exists(select 1 from famille_core.client_app_access c where c.user_id=u.id);
 return candidate;
exception when no_data_found then return null;
end $$;
revoke all on function naxa_control_private.password_pending_identity(uuid) from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.password_pending_identity(uuid) to authenticated;
create function public.naxa_control_password_pending_identity(p_request uuid) returns uuid language sql stable security invoker set search_path=pg_catalog as $$select naxa_control_private.password_pending_identity(p_request)$$;
revoke all on function public.naxa_control_password_pending_identity(uuid) from public,anon,authenticated,service_role;
grant execute on function public.naxa_control_password_pending_identity(uuid) to authenticated;
commit;
