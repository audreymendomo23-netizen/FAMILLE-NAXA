-- Candidate LOYABLE central owner onboarding. Separate authority; no impersonation of native support.
begin;
create table naxa_control_private.loyable_owner_requests(
 id uuid primary key, actor uuid not null references auth.users(id),
 org_id uuid not null unique default gen_random_uuid(),
 owner_name text not null, org_name text not null, verification_note text not null,
 login_id text not null unique, auth_alias text not null unique,
 state text not null default 'reserved' check(state in ('reserved','complete')),
 auth_user_id uuid unique references auth.users(id), created_at timestamptz not null default now(),
 completed_at timestamptz
);
alter table naxa_control_private.loyable_owner_requests enable row level security;
revoke all on naxa_control_private.loyable_owner_requests from public,anon,authenticated,service_role;
create function naxa_control_private.loyable_owner_reserve(p_id uuid,p_name text,p_org text,p_note text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare l text; a text;
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' or auth.jwt()->>'aal' is distinct from 'aal2' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_id is null or length(coalesce(btrim(p_name),'')) not between 1 and 120 or length(coalesce(btrim(p_org),'')) not between 1 and 160 or length(coalesce(btrim(p_note),'')) not between 15 and 500 then raise exception 'CONTROL_INVALID_OWNER' using errcode='22023';end if;
 l:='LY-'||upper(substr(replace(p_id::text,'-',''),1,12));a:='ly-'||p_id::text||'@example.invalid';
 if exists(select 1 from public.ly_auth_accounts where login_id=l or auth_alias=a) or exists(select 1 from auth.users where lower(email)=a) then raise exception 'CONTROL_IDENTITY_COLLISION' using errcode='42501';end if;
 -- Reject duplicate requests (including response loss); never return credentials again.
 insert into naxa_control_private.loyable_owner_requests(id,actor,owner_name,org_name,verification_note,login_id,auth_alias)
 values(p_id,auth.uid(),btrim(p_name),btrim(p_org),btrim(p_note),l,a);
 insert into naxa_control_private.action_log(actor,action_code,target,reason) values(auth.uid(),'client.loyable.reserve',p_id,'Identity and consent verified by administrator');
 return jsonb_build_object('login_id',l,'auth_alias',a);
end $$;
create function naxa_control_private.loyable_owner_finish(p_id uuid,p_actor uuid,p_session uuid,p_user uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare r naxa_control_private.loyable_owner_requests%rowtype;
begin
 select * into r from naxa_control_private.loyable_owner_requests where id=p_id for update;
 if not found or r.actor<>p_actor or r.state<>'reserved' or r.created_at<now()-interval '10 minutes' then raise exception 'CONTROL_STALE_REQUEST' using errcode='42501';end if;
 if not exists(select 1 from naxa_control_private.operators o join auth.sessions s on s.user_id=o.user_id join auth.users u on u.id=o.user_id where o.user_id=p_actor and o.active and o.role_code='administrator' and s.id=p_session and s.aal::text='aal2' and (o.sessions_valid_after is null or s.created_at>o.sessions_valid_after) and u.raw_app_meta_data->>'app_code'='naxa-control') then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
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
revoke all on function naxa_control_private.loyable_owner_reserve(uuid,text,text,text),naxa_control_private.loyable_owner_finish(uuid,uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.loyable_owner_reserve(uuid,text,text,text) to authenticated;
grant execute on function naxa_control_private.loyable_owner_finish(uuid,uuid,uuid,uuid) to service_role;
create function public.naxa_control_loyable_owner_reserve(p_id uuid,p_name text,p_org text,p_note text) returns jsonb language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.loyable_owner_reserve(p_id,p_name,p_org,p_note)$$;
create function public.naxa_control_loyable_owner_finish(p_id uuid,p_actor uuid,p_session uuid,p_user uuid) returns jsonb language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.loyable_owner_finish(p_id,p_actor,p_session,p_user)$$;
revoke all on function public.naxa_control_loyable_owner_reserve(uuid,text,text,text),public.naxa_control_loyable_owner_finish(uuid,uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.naxa_control_loyable_owner_reserve(uuid,text,text,text) to authenticated;
grant execute on function public.naxa_control_loyable_owner_finish(uuid,uuid,uuid,uuid) to service_role;
-- Read-only reconciliation of a precise request; never disclose a password or internal alias.
create function naxa_control_private.loyable_owner_status(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare r naxa_control_private.loyable_owner_requests%rowtype;
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' or auth.jwt()->>'aal' is distinct from 'aal2' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 select * into r from naxa_control_private.loyable_owner_requests where id=p_id;
 if not found then return jsonb_build_object('state','not_found');end if;
 if r.state='complete' and exists(select 1 from public.ly_auth_accounts a where a.id=r.id and a.auth_user_id=r.auth_user_id and a.org_id=r.org_id and a.login_id=r.login_id and a.role_code='owner') then
  return jsonb_build_object('state','complete','login_id',r.login_id,'account_id',r.id,'organization_id',r.org_id);
 end if;
 return jsonb_build_object('state','review_required','request_id',r.id);
end $$;
revoke all on function naxa_control_private.loyable_owner_status(uuid) from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.loyable_owner_status(uuid) to authenticated;
create function public.naxa_control_loyable_owner_status(p_id uuid) returns jsonb language sql stable security invoker set search_path=pg_catalog as $$select naxa_control_private.loyable_owner_status(p_id)$$;
revoke all on function public.naxa_control_loyable_owner_status(uuid) from public,anon,authenticated,service_role;
grant execute on function public.naxa_control_loyable_owner_status(uuid) to authenticated;
commit;
