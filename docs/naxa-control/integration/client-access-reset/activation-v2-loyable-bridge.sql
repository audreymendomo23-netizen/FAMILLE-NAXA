-- Candidate: authorized central issuance and service-only gateway bridge.
-- Apply only in isolated qualification; not a hosted migration.
begin;
create function naxa_control_private.ly_v2_central_allocate(p_actor uuid,p_session uuid,p_request uuid,p_base text) returns text
language plpgsql security definer set search_path=pg_catalog as $$
declare r naxa_control_private.loyable_owner_requests%rowtype;
begin
 select * into r from naxa_control_private.loyable_owner_requests where id=p_request for update;
 if not found or r.actor<>p_actor or r.state<>'complete' or r.auth_user_id is null or r.completed_at<clock_timestamp()-interval '10 minutes' then return null;end if;
 if not (coalesce(naxa_control_private.loyable_password_session(p_actor,p_session),false) and r.password_session_id=p_session)
 and not exists(select 1 from naxa_control_private.operators o join auth.sessions s on s.user_id=o.user_id join auth.users u on u.id=o.user_id where o.user_id=p_actor and o.active and o.role_code='administrator' and s.id=p_session and s.aal::text='aal2' and (s.not_after is null or s.not_after>now()) and (o.sessions_valid_after is null or s.created_at>o.sessions_valid_after) and u.raw_app_meta_data->>'app_code'='naxa-control' and r.password_session_id is null) then return null;end if;
 if not exists(select 1 from public.ly_auth_accounts a where a.id=r.id and a.auth_user_id=r.auth_user_id and a.org_id=r.org_id and a.login_id=r.login_id and a.role_code='owner' and a.active and a.password_change_required and not a.reset_pending) then return null;end if;
 -- Serialize eligibility with the native account, and refuse a previously used account.
 perform 1 from public.ly_auth_accounts where id=r.id for update;
 if exists(select 1 from auth.sessions where user_id=r.auth_user_id) or exists(select 1 from public.ly_auth_devices where account_id=r.id and not revoked) then return null;end if;
 return naxa_control_private.ly_v2_allocate(r.id,p_base);
end $$;
create function naxa_control_private.ly_v2_central_issue(p_actor uuid,p_session uuid,p_request uuid,p_identifier text,p_digest text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare r naxa_control_private.loyable_owner_requests%rowtype;
begin
 select * into r from naxa_control_private.loyable_owner_requests where id=p_request for update;
 if not found or r.actor<>p_actor or r.state<>'complete' or r.auth_user_id is null or r.completed_at<clock_timestamp()-interval '10 minutes' then return false;end if;
 if not (coalesce(naxa_control_private.loyable_password_session(p_actor,p_session),false) and r.password_session_id=p_session)
 and not exists(select 1 from naxa_control_private.operators o join auth.sessions s on s.user_id=o.user_id join auth.users u on u.id=o.user_id where o.user_id=p_actor and o.active and o.role_code='administrator' and s.id=p_session and s.aal::text='aal2' and (s.not_after is null or s.not_after>now()) and (o.sessions_valid_after is null or s.created_at>o.sessions_valid_after) and u.raw_app_meta_data->>'app_code'='naxa-control' and r.password_session_id is null) then return false;end if;
 return naxa_control_private.ly_v2_issue(p_request,p_identifier,p_digest);
end $$;
-- Resolve V2 public alias OR legacy-only account. Never resolve native login of an enrolled account.
create function naxa_control_private.ly_v2_gateway_resolve(p_identifier text) returns uuid
language sql stable security definer set search_path=pg_catalog as $$
 select coalesce(naxa_control_private.ly_v2_resolve(upper(btrim(p_identifier))),
 (select a.id from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id
 where a.login_id=upper(btrim(p_identifier)) and a.active and o.active and not a.reset_pending
 and not exists(select 1 from naxa_control_private.ly_v2_enrollment e where e.account_id=a.id)))
$$;
-- Expose only invoker wrappers to the trusted backend. No authenticated/anon grants.
create function public.ly_v2_central_allocate(p_actor uuid,p_session uuid,p_request uuid,p_base text) returns text language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.ly_v2_central_allocate(p_actor,p_session,p_request,p_base)$$;
create function public.ly_v2_central_issue(p_actor uuid,p_session uuid,p_request uuid,p_identifier text,p_digest text) returns boolean language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.ly_v2_central_issue(p_actor,p_session,p_request,p_identifier,p_digest)$$;
create function public.ly_v2_exchange(p_identifier text,p_code text,p_ticket text) returns boolean language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.ly_v2_exchange(p_identifier,p_code,p_ticket)$$;
create function public.ly_v2_reserve(p_ticket text,p_identifier text) returns jsonb language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.ly_v2_reserve(p_ticket,p_identifier)$$;
create function public.ly_v2_rotation_context(p_operation uuid,p_account uuid) returns jsonb language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.ly_v2_rotation_context(p_operation,p_account)$$;
create function public.ly_v2_finish(p_operation uuid) returns boolean language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.ly_v2_finish(p_operation)$$;
create function public.ly_v2_review(p_operation uuid) returns boolean language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.ly_v2_review(p_operation)$$;
create function public.ly_v2_gateway_resolve(p_identifier text) returns uuid language sql stable security invoker set search_path=pg_catalog as $$select naxa_control_private.ly_v2_gateway_resolve(p_identifier)$$;
do $acl$
declare sig text;sch text;
begin
 foreach sig in array array['ly_v2_central_allocate(uuid,uuid,uuid,text)','ly_v2_central_issue(uuid,uuid,uuid,text,text)','ly_v2_exchange(text,text,text)','ly_v2_reserve(text,text)','ly_v2_rotation_context(uuid,uuid)','ly_v2_finish(uuid)','ly_v2_review(uuid)','ly_v2_gateway_resolve(text)'] loop
  foreach sch in array array['public','naxa_control_private'] loop
   execute 'revoke all on function '||sch||'.'||sig||' from public,anon,authenticated,service_role';
   execute 'grant execute on function '||sch||'.'||sig||' to service_role';
  end loop;
 end loop;
end $acl$;
grant usage on schema naxa_control_private to service_role;
notify pgrst,'reload schema';
commit;
