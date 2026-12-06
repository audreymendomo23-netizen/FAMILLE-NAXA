-- Common reset ledger: no secrets, explicit per-product adapters. Initial activation: pending GrillaD only.
create table naxa_control_private.client_access_reset(
 id uuid primary key,
 app_code text not null,
 provision_id uuid not null,
 user_id uuid not null references auth.users(id),
 actor uuid not null,
 actor_session uuid not null,
 reason text not null check(char_length(reason) between 15 and 500),
 state text not null check(state in ('reserved','issued','review')),
 created_at timestamptz not null default clock_timestamp(),
 finished_at timestamptz
);
create unique index client_access_reset_open on naxa_control_private.client_access_reset(app_code,user_id) where state in ('reserved','review');
alter table naxa_control_private.client_access_reset enable row level security;
alter table naxa_control_private.client_access_reset force row level security;
revoke all on naxa_control_private.client_access_reset from public,anon,authenticated,service_role;

create function naxa_control_private.client_access_reset_reserve(p_app text,p_login text,p_id uuid,p_actor uuid,p_session uuid,p_reason text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare u auth.users%rowtype; r naxa_control_private.client_provision_requests%rowtype;
begin
 if not naxa_control_private.native_client_admin(p_actor,p_session) or p_app is distinct from 'grillad'
    or p_id is null or p_login is null or p_login !~ '^gr-[0-9a-f]{20}$'
    or p_reason is null or char_length(btrim(p_reason)) not between 15 and 500 then return null;end if;
 select a.* into u from auth.users a join naxa_control_private.client_provision_requests q on q.target_user=a.id
 where q.state='complete' and a.raw_app_meta_data->>'grillad_username'=p_login
 and a.raw_app_meta_data->'grillad_internal'='true'::jsonb
 and a.raw_app_meta_data->'must_change_password'='true'::jsonb
 and a.last_sign_in_at is null and a.email_confirmed_at is not null
 and a.deleted_at is null and (a.banned_until is null or a.banned_until<=now());
 if not found then return null;end if;
 select * into r from naxa_control_private.client_provision_requests where target_user=u.id and state='complete';
 perform pg_advisory_xact_lock(hashtextextended('grillad-first-use:'||r.id::text,0));
 -- Recheck state and sessions after acquiring the rotation lock. Never reset an activated or shared identity.
 if grillad_private.first_use_context(u.id,r.id)->>'state' is distinct from 'pending'
 or exists(select 1 from auth.sessions where user_id=u.id)
 or exists(select 1 from auth.users where id=u.id and last_sign_in_at is not null)
 or exists(select 1 from naxa_control_private.client_access_reset where app_code=p_app and user_id=u.id)
 then return null;end if;
 insert into naxa_control_private.client_access_reset(id,app_code,provision_id,user_id,actor,actor_session,reason,state)
 values(p_id,p_app,r.id,u.id,p_actor,p_session,btrim(p_reason),'reserved');
 return jsonb_build_object('user_id',u.id,'provision_id',r.id,'login_id',p_login,'email',u.email);
end $$;

create function naxa_control_private.client_access_reset_finish(p_id uuid,p_actor uuid,p_session uuid,p_success boolean)
returns boolean language plpgsql security definer set search_path=pg_catalog as $$
declare r naxa_control_private.client_access_reset%rowtype;
begin
 select * into r from naxa_control_private.client_access_reset where id=p_id and actor=p_actor and actor_session=p_session and state='reserved' for update;
 if not found then return false;end if;
 if p_success is true and (not naxa_control_private.native_client_admin(p_actor,p_session)
 or not exists(select 1 from auth.users u where u.id=r.user_id and u.raw_app_meta_data->>'grillad_reset_generation'=p_id::text and u.raw_app_meta_data->'must_change_password'='true'::jsonb))
 then return false;end if;
 update naxa_control_private.client_access_reset set state=case when p_success is true then 'issued' else 'review' end,finished_at=clock_timestamp() where id=p_id;
 return true;
end $$;
create function public.naxa_control_client_access_reset_reserve(p_app text,p_login text,p_id uuid,p_actor uuid,p_session uuid,p_reason text)
returns jsonb language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.client_access_reset_reserve(p_app,p_login,p_id,p_actor,p_session,p_reason)$$;
create function public.naxa_control_client_access_reset_finish(p_id uuid,p_actor uuid,p_session uuid,p_success boolean)
returns boolean language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.client_access_reset_finish(p_id,p_actor,p_session,p_success)$$;
revoke all on function naxa_control_private.client_access_reset_reserve(text,text,uuid,uuid,uuid,text),naxa_control_private.client_access_reset_finish(uuid,uuid,uuid,boolean),public.naxa_control_client_access_reset_reserve(text,text,uuid,uuid,uuid,text),public.naxa_control_client_access_reset_finish(uuid,uuid,uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.client_access_reset_reserve(text,text,uuid,uuid,uuid,text),naxa_control_private.client_access_reset_finish(uuid,uuid,uuid,boolean),public.naxa_control_client_access_reset_reserve(text,text,uuid,uuid,uuid,text),public.naxa_control_client_access_reset_finish(uuid,uuid,uuid,boolean) to service_role;

-- Legacy begin is denied for a reset identity; use generation-aware begin instead.
create or replace function grillad_private.first_use_begin(p_user uuid,p_request uuid,p_attempt uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
begin
 perform pg_advisory_xact_lock(hashtextextended('grillad-first-use:'||p_request::text,0));
 if exists(select 1 from naxa_control_private.client_access_reset where app_code='grillad' and provision_id=p_request)
 or p_attempt is null or grillad_private.first_use_context(p_user,p_request)->>'state' is distinct from 'pending'
 or not exists(select 1 from auth.users where id=p_user and raw_app_meta_data->'must_change_password'='true'::jsonb) then return false;end if;
 insert into grillad_private.first_use_rotation(request_id,user_id,attempt) values(p_request,p_user,p_attempt) on conflict do nothing;
 return found;
end $$;
create function grillad_private.first_use_begin_generation(p_user uuid,p_request uuid,p_attempt uuid,p_generation uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if p_generation is null then return grillad_private.first_use_begin(p_user,p_request,p_attempt);end if;
 perform pg_advisory_xact_lock(hashtextextended('grillad-first-use:'||p_request::text,0));
 if p_attempt is null or grillad_private.first_use_context(p_user,p_request)->>'state' is distinct from 'pending'
 or not exists(select 1 from naxa_control_private.client_access_reset where id=p_generation and app_code='grillad' and user_id=p_user and provision_id=p_request and state='issued')
 or not exists(select 1 from auth.users where id=p_user and raw_app_meta_data->'must_change_password'='true'::jsonb and raw_app_meta_data->>'grillad_reset_generation'=p_generation::text)
 then return false;end if;
 insert into grillad_private.first_use_rotation(request_id,user_id,attempt) values(p_request,p_user,p_attempt) on conflict do nothing;
 return found;
end $$;
create function public.grillad_first_use_begin_generation(p_user uuid,p_request uuid,p_attempt uuid,p_generation uuid) returns boolean
language sql security invoker set search_path=pg_catalog as $$select grillad_private.first_use_begin_generation(p_user,p_request,p_attempt,p_generation)$$;
revoke all on function grillad_private.first_use_begin_generation(uuid,uuid,uuid,uuid),public.grillad_first_use_begin_generation(uuid,uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function grillad_private.first_use_begin_generation(uuid,uuid,uuid,uuid),public.grillad_first_use_begin_generation(uuid,uuid,uuid,uuid) to service_role;
