-- Local candidate: central provisioning handoff, rotation context and login resolution.
-- Worker-only contracts, no public grants and no implicit creation of memberships.
begin;
create function kiosko_private.identity_register(p_actor uuid,p_session uuid,p_request uuid,p_user uuid,p_org uuid,p_stem text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $body$
declare a uuid;r kiosko_private.identity_activation%rowtype;
begin
 if p_request is null or p_user is null or p_org is null or p_stem is null or p_stem !~ '^[A-Z]+(-[A-Z]+)*$' or length(p_stem) not between 2 and 40 then return false;end if;
 if not exists(select 1 from auth.sessions s join auth.users u on u.id=s.user_id where s.id=p_session and s.user_id=p_actor and (u.raw_app_meta_data->'naxa_platform_admin'='true'::jsonb or u.raw_app_meta_data->'famille_platform_admin'='true'::jsonb)) then return false;end if;
 select id into a from famille_core.applications where code='kiosko' and status='active';
 if a is null or not exists(select 1 from auth.users u where u.id=p_user and u.email='kiosko-'||replace(p_request::text,'-','')||'@accounts.kiosko.invalid' and u.raw_app_meta_data->'kiosko_internal'='true'::jsonb and u.raw_app_meta_data->'must_change_password'='true'::jsonb and u.raw_app_meta_data->>'control_client_request'=p_request::text and u.raw_app_meta_data->>'active_app_id'=a::text)
 or exists(select 1 from auth.sessions where user_id=p_user)
 or not exists(select 1 from famille_core.organization_apps where organization_id=p_org and app_id=a and status in ('pending','active'))
 or not exists(select 1 from famille_core.identities where user_id=p_user and status='active')
 or not exists(select 1 from famille_core.memberships where user_id=p_user and organization_id=p_org and app_id=a and status='active')
 or not exists(select 1 from famille_core.client_app_access where user_id=p_user and app_id=a and status='granted')
 or exists(select 1 from famille_core.memberships where user_id=p_user and app_id<>a and status in ('invited','active'))
 or exists(select 1 from famille_core.client_app_access where user_id=p_user and app_id<>a and status in ('pending','granted')) then return false;end if;
 insert into kiosko_private.identity_activation(request_id,user_id,org_id,stem) values(p_request,p_user,p_org,p_stem) on conflict(request_id) do nothing;
 select * into r from kiosko_private.identity_activation where request_id=p_request;
 return coalesce(r.user_id=p_user and r.org_id=p_org and r.stem=p_stem and r.state in ('pending','issued','setup'),false);
end;
$body$;
create function kiosko_private.identity_rotation_context(p_operation uuid,p_user uuid,p_org uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog as $body$
select jsonb_build_object('app','kiosko','operation',v.operation,'userId',v.user_id,'organizationId',v.org_id,'requestId',v.request_id,'identifier',v.next_identifier,'email',u.email,'appId',a.id)
from kiosko_private.identity_activation v join auth.users u on u.id=v.user_id join famille_core.applications a on a.code='kiosko' and a.status='active'
where v.operation=p_operation and v.user_id=p_user and v.org_id=p_org and v.state='rotating'
and u.email='kiosko-'||replace(v.request_id::text,'-','')||'@accounts.kiosko.invalid'
and u.raw_app_meta_data->'kiosko_internal'='true'::jsonb and u.raw_app_meta_data->'must_change_password'='true'::jsonb and u.raw_app_meta_data->>'control_client_request'=v.request_id::text and u.raw_app_meta_data->>'active_app_id'=a.id::text
and not exists(select 1 from auth.sessions s where s.user_id=v.user_id)
$body$;
create function kiosko_private.identity_login_context(p_identifier text) returns jsonb
language sql stable security definer set search_path=pg_catalog as $body$
select jsonb_build_object('app','kiosko','userId',v.user_id,'organizationId',v.org_id,'identifier',v.identifier,'email',u.email,'appId',a.id)
from kiosko_private.identity_activation v join kiosko_private.identity_aliases al on al.identifier=v.identifier and al.user_id=v.user_id and not al.retired join auth.users u on u.id=v.user_id join famille_core.applications a on a.code='kiosko' and a.status='active'
where v.identifier=p_identifier and v.state='complete' and v.completed_at is not null and u.email='kiosko-'||replace(v.request_id::text,'-','')||'@accounts.kiosko.invalid' and u.raw_app_meta_data->'must_change_password'='false'::jsonb and u.raw_app_meta_data->'kiosko_internal'='true'::jsonb and u.raw_app_meta_data->>'control_client_request'=v.request_id::text and u.raw_app_meta_data->>'kiosko_first_use_attempt'=v.operation::text and u.raw_app_meta_data->>'kiosko_identifier'=v.identifier and u.raw_app_meta_data->>'active_app_id'=a.id::text
and exists(select 1 from famille_core.identities i where i.user_id=v.user_id and i.status='active')
and exists(select 1 from famille_core.client_app_access c where c.user_id=v.user_id and c.app_id=a.id and c.status='granted')
and exists(select 1 from famille_core.memberships m where m.user_id=v.user_id and m.app_id=a.id and m.organization_id=v.org_id and m.status='active')
$body$;
create table kiosko_private.identity_source_limits(digest text primary key check(digest ~ '^[a-f0-9]{64}$'),window_start timestamptz not null,attempts integer not null check(attempts between 1 and 20));
alter table kiosko_private.identity_source_limits enable row level security;
revoke all on kiosko_private.identity_source_limits from public,anon,authenticated;
create function kiosko_private.identity_take_source(p_digest text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $body$
declare t timestamptz:=clock_timestamp();n int;
begin
 if p_digest is null or p_digest !~ '^[a-f0-9]{64}$' then return false;end if;
 insert into kiosko_private.identity_source_limits as s(digest,window_start,attempts) values(p_digest,t,1)
 on conflict(digest) do update set window_start=case when s.window_start<=t-interval '15 minutes' then t else s.window_start end,attempts=case when s.window_start<=t-interval '15 minutes' then 1 else s.attempts+1 end
 where s.window_start<=t-interval '15 minutes' or s.attempts<20 returning attempts into n;
 return n is not null;
end;
$body$;
revoke all on function kiosko_private.identity_register(uuid,uuid,uuid,uuid,uuid,text),kiosko_private.identity_rotation_context(uuid,uuid,uuid),kiosko_private.identity_login_context(text),kiosko_private.identity_take_source(text) from public,anon,authenticated;
commit;
