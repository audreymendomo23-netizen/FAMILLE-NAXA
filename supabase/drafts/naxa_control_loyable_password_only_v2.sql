-- Explicit per-administrator LOYABLE capability. No automatic grants, no global role change.
begin;
create table naxa_control_private.loyable_password_grants(
 user_id uuid primary key references auth.users(id), granted_at timestamptz not null default now(),
 active boolean not null default true
);
alter table naxa_control_private.loyable_password_grants enable row level security;
revoke all on naxa_control_private.loyable_password_grants from public,anon,authenticated,service_role;
alter table naxa_control_private.loyable_owner_requests add column password_session_id uuid;
create function naxa_control_private.loyable_password_session(p_actor uuid,p_session uuid) returns boolean
language sql stable security definer set search_path=pg_catalog as $$
 select exists(
 select 1 from naxa_control_private.loyable_password_grants g
 join naxa_control_private.operators o on o.user_id=g.user_id
 join auth.users u on u.id=o.user_id
 join auth.sessions s on s.user_id=u.id
 left join naxa_control_private.password_lifecycle p on p.user_id=u.id
 where g.user_id=p_actor and g.active and o.active and o.role_code='administrator'
 and u.email_confirmed_at is not null and u.raw_app_meta_data->>'app_code'='naxa-control'
 and ((p.state='ready') or (p.user_id is null and u.raw_app_meta_data->>'control_password_managed' is distinct from 'true'))
 and s.id=p_session and s.aal::text='aal1'
 and s.created_at>=greatest(g.granted_at,now()-interval '10 minutes')
 and (s.not_after is null or s.not_after>now())
 and (o.sessions_valid_after is null or s.created_at>o.sessions_valid_after)
 and exists(select 1 from auth.mfa_amr_claims m where m.session_id=s.id and m.authentication_method='password' and m.created_at>=now()-interval '10 minutes')
 -- Never silently downgrade an already verified MFA factor.
 and not exists(select 1 from auth.mfa_factors f where f.user_id=u.id and f.status='verified'))
$$;
revoke all on function naxa_control_private.loyable_password_session(uuid,uuid) from public,anon,authenticated,service_role;
create function naxa_control_private.loyable_password_allowed() returns boolean
language sql stable security definer set search_path=pg_catalog as $$
 select coalesce(auth.jwt()->>'aal'='aal1' and naxa_control_private.loyable_password_session(auth.uid(),case when auth.jwt()->>'session_id' ~ '^[0-9a-fA-F-]{36}$' then (auth.jwt()->>'session_id')::uuid else null end),false)
$$;
revoke all on function naxa_control_private.loyable_password_allowed() from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.loyable_password_allowed() to authenticated;
create function public.naxa_control_loyable_password_allowed() returns boolean language sql stable security invoker set search_path=pg_catalog as $$select naxa_control_private.loyable_password_allowed()$$;
revoke all on function public.naxa_control_loyable_password_allowed() from public,anon,authenticated,service_role;
grant execute on function public.naxa_control_loyable_password_allowed() to authenticated;

create or replace function naxa_control_private.loyable_owner_reserve(p_id uuid,p_name text,p_org text,p_note text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare l text; a text; password_session uuid;
begin
 if naxa_control_private.operator_role()='administrator' and auth.jwt()->>'aal'='aal2' then password_session:=null;
 elsif naxa_control_private.loyable_password_allowed() then
  password_session:=(auth.jwt()->>'session_id')::uuid;
  perform 1 from naxa_control_private.loyable_password_grants where user_id=auth.uid() and active for update;
  if not found or not naxa_control_private.loyable_password_allowed() then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
  if (select count(*) from naxa_control_private.loyable_owner_requests where actor=auth.uid() and created_at>now()-interval '10 minutes')>=10 then raise exception 'CONTROL_RATE_LIMIT' using errcode='42501';end if;
 else raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_id is null or length(coalesce(btrim(p_name),'')) not between 1 and 120 or length(coalesce(btrim(p_org),'')) not between 1 and 160 or length(coalesce(btrim(p_note),'')) not between 15 and 500 then raise exception 'CONTROL_INVALID_OWNER' using errcode='22023';end if;
 l:='LY-'||upper(substr(replace(p_id::text,'-',''),1,12));a:='ly-'||p_id::text||'@example.invalid';
 if exists(select 1 from public.ly_auth_accounts where login_id=l or auth_alias=a) or exists(select 1 from auth.users where lower(email)=a) then raise exception 'CONTROL_IDENTITY_COLLISION' using errcode='42501';end if;
 -- Reject duplicate requests (including response loss); never return credentials again.
 insert into naxa_control_private.loyable_owner_requests(id,actor,owner_name,org_name,verification_note,login_id,auth_alias,password_session_id)
 values(p_id,auth.uid(),btrim(p_name),btrim(p_org),btrim(p_note),l,a,password_session);
 insert into naxa_control_private.action_log(actor,action_code,target,reason) values(auth.uid(),'client.loyable.reserve',p_id,'Identity and consent verified by administrator');
 return jsonb_build_object('login_id',l,'auth_alias',a);
end $$;
create or replace function naxa_control_private.loyable_owner_finish(p_id uuid,p_actor uuid,p_session uuid,p_user uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare r naxa_control_private.loyable_owner_requests%rowtype;
begin
 select * into r from naxa_control_private.loyable_owner_requests where id=p_id for update;
 if not found or r.actor<>p_actor or r.state<>'reserved' or r.created_at<now()-interval '10 minutes' then raise exception 'CONTROL_STALE_REQUEST' using errcode='42501';end if;
 if r.password_session_id is not null then
  if r.password_session_id<>p_session or not naxa_control_private.loyable_password_session(p_actor,p_session) then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 else
 if not exists(select 1 from naxa_control_private.operators o join auth.sessions s on s.user_id=o.user_id join auth.users u on u.id=o.user_id where o.user_id=p_actor and o.active and o.role_code='administrator' and s.id=p_session and s.aal::text='aal2' and (o.sessions_valid_after is null or s.created_at>o.sessions_valid_after) and u.raw_app_meta_data->>'app_code'='naxa-control') then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 end if;
 if not exists(select 1 from auth.users u where u.id=p_user and lower(u.email)=r.auth_alias and u.email_confirmed_at is not null and u.raw_app_meta_data->>'control_loyable_request'=r.id::text) or exists(select 1 from naxa_control_private.operators where user_id=p_user) or exists(select 1 from public.ly_auth_accounts where auth_user_id=p_user or login_id=r.login_id or auth_alias=r.auth_alias) or exists(select 1 from famille_core.memberships where user_id=p_user) or exists(select 1 from famille_core.client_app_access where user_id=p_user) or exists(select 1 from famille_private.account_app_access where user_id=p_user) then raise exception 'CONTROL_IDENTITY_REVIEW' using errcode='42501';end if;
 -- Same native onboarding rows as ly_auth_bootstrap_owner, with real central actor logged separately.
 -- Explicitly keep password rotation, legal acceptance and discovery/tour pending.
 insert into public.ly_auth_orgs(id,name) values(r.org_id,r.org_name);
 insert into public.ly_auth_accounts(id,auth_user_id,login_id,auth_alias,org_id,display_name,role_code,active,password_change_required,reset_pending,discovery_completed,tour_completed,accepted_legal_documents)
 values(r.id,p_user,r.login_id,r.auth_alias,r.org_id,r.owner_name,'owner',true,true,false,false,false,'{}'::text[]);
 update naxa_control_private.loyable_owner_requests set state='complete',auth_user_id=p_user,completed_at=clock_timestamp() where id=r.id;
 insert into naxa_control_private.action_log(actor,action_code,target,reason) values(p_actor,'client.loyable.owner.provision',r.id,'Native LOYABLE owner; onboarding required; no subscription payment');
 return jsonb_build_object('login_id',r.login_id,'account_id',r.id,'organization_id',r.org_id,'status','onboarding_required');
end $$;
create or replace function naxa_control_private.loyable_owner_status(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare r naxa_control_private.loyable_owner_requests%rowtype;
begin
 if not coalesce(naxa_control_private.operator_role()='administrator' and auth.jwt()->>'aal'='aal2',false) and not naxa_control_private.loyable_password_allowed() then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 select * into r from naxa_control_private.loyable_owner_requests where id=p_id;
 if not found or (auth.jwt()->>'aal'='aal1' and r.actor<>auth.uid()) then return jsonb_build_object('state','not_found');end if;
 if r.state='complete' and exists(select 1 from public.ly_auth_accounts a where a.id=r.id and a.auth_user_id=r.auth_user_id and a.org_id=r.org_id and a.login_id=r.login_id and a.role_code='owner') then
  return jsonb_build_object('state','complete','login_id',r.login_id,'account_id',r.id,'organization_id',r.org_id);
 end if;
 return jsonb_build_object('state','review_required','request_id',r.id);
end $$;
notify pgrst, 'reload schema';
commit;
