-- Candidate only. Installed together with the guarded native gateways after qualification.
create table grillad_private.first_use_rotation(
 request_id uuid primary key references naxa_control_private.client_provision_requests(id),
 user_id uuid not null unique references auth.users(id),
 attempt uuid not null unique,
 started_at timestamptz not null default clock_timestamp(),
 completed_at timestamptz,
 check(completed_at is null or completed_at>=started_at)
);
alter table grillad_private.first_use_rotation enable row level security;
alter table grillad_private.first_use_rotation force row level security;
revoke all on grillad_private.first_use_rotation from public,anon,authenticated,service_role;
-- The service may identify only the precise confirmed central identity, never by a caller-selected tenant.
create function grillad_private.first_use_context(p_user uuid,p_request uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog as $$
 select jsonb_build_object('state',case when t.completed_at is not null then 'complete' when t.attempt is not null then 'rotating' else 'pending' end,'attempt',t.attempt)
 from naxa_control_private.client_provision_requests r join auth.users u on u.id=r.target_user
 left join grillad_private.first_use_rotation t on t.request_id=r.id and t.user_id=u.id
 where r.id=p_request and r.state='complete' and u.id=p_user and u.email_confirmed_at is not null
 and u.raw_app_meta_data->'grillad_internal'='true'::jsonb
 and u.raw_app_meta_data->>'control_client_request'=r.id::text
 and u.raw_app_meta_data->>'grillad_username'='gr-'||left(replace(r.id::text,'-',''),20)
 and u.email='grillad-'||left(encode(sha256(convert_to('grillad:internal:'||(u.raw_app_meta_data->>'grillad_username'),'UTF8')),'hex'),48)||'@accounts.grillad.invalid'
 and u.raw_app_meta_data->>'grillad_central_phone_hash'=encode(sha256(convert_to('grillad:central:'||r.id::text||':'||r.phone,'UTF8')),'hex')
$$;
create function grillad_private.first_use_ready(p_user uuid,p_session uuid,p_bound boolean) returns boolean
language plpgsql stable security definer set search_path=pg_catalog as $$
declare m jsonb; rid uuid; completed timestamptz; ctx jsonb;
begin
 select raw_app_meta_data into m from auth.users where id=p_user;
 if not found then return false;end if;
 select id into rid from naxa_control_private.client_provision_requests where target_user=p_user and state='complete' limit 1;
 if rid is null then return not(coalesce(m->'grillad_internal'='true'::jsonb,false) and m ? 'control_client_request'); end if;
 ctx:=grillad_private.first_use_context(p_user,rid);
 if ctx->>'state' is distinct from 'complete' or m->>'grillad_first_use_attempt' is distinct from ctx->>'attempt' or m->'must_change_password' is distinct from 'false'::jsonb then return false;end if;
 select completed_at into completed from grillad_private.first_use_rotation where request_id=rid and user_id=p_user;
 return exists(select 1 from auth.sessions s where s.id=p_session and s.user_id=p_user and s.created_at>=completed and (s.not_after is null or s.not_after>now()) and (not p_bound or s.tag='famille:grillad'));
end $$;
create function grillad_private.first_use_begin(p_user uuid,p_request uuid,p_attempt uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if p_attempt is null or grillad_private.first_use_context(p_user,p_request)->>'state' is distinct from 'pending' or not exists(select 1 from auth.users where id=p_user and raw_app_meta_data->'must_change_password'='true'::jsonb) then return false;end if;
 insert into grillad_private.first_use_rotation(request_id,user_id,attempt) values(p_request,p_user,p_attempt) on conflict do nothing;
 return found;
end $$;
create function grillad_private.first_use_finish(p_user uuid,p_request uuid,p_attempt uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if p_attempt is null or grillad_private.first_use_context(p_user,p_request)->>'attempt' is distinct from p_attempt::text or not exists(select 1 from auth.users where id=p_user and raw_app_meta_data->>'grillad_first_use_attempt'=p_attempt::text and raw_app_meta_data->'must_change_password'='false'::jsonb) then return false;end if;
 update grillad_private.first_use_rotation set completed_at=coalesce(completed_at,clock_timestamp()) where request_id=p_request and user_id=p_user and attempt=p_attempt;
 return found;
end $$;
create function public.grillad_first_use_context(p_user uuid,p_request uuid) returns jsonb language sql security invoker set search_path=pg_catalog as $$select grillad_private.first_use_context(p_user,p_request)$$;
create function public.grillad_first_use_begin(p_user uuid,p_request uuid,p_attempt uuid) returns boolean language sql security invoker set search_path=pg_catalog as $$select grillad_private.first_use_begin(p_user,p_request,p_attempt)$$;
create function public.grillad_first_use_finish(p_user uuid,p_request uuid,p_attempt uuid) returns boolean language sql security invoker set search_path=pg_catalog as $$select grillad_private.first_use_finish(p_user,p_request,p_attempt)$$;
revoke all on function grillad_private.first_use_ready(uuid,uuid,boolean),grillad_private.first_use_context(uuid,uuid),grillad_private.first_use_begin(uuid,uuid,uuid),grillad_private.first_use_finish(uuid,uuid,uuid),public.grillad_first_use_context(uuid,uuid),public.grillad_first_use_begin(uuid,uuid,uuid),public.grillad_first_use_finish(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function grillad_private.first_use_context(uuid,uuid),grillad_private.first_use_begin(uuid,uuid,uuid),grillad_private.first_use_finish(uuid,uuid,uuid),public.grillad_first_use_context(uuid,uuid),public.grillad_first_use_begin(uuid,uuid,uuid),public.grillad_first_use_finish(uuid,uuid,uuid) to service_role;
