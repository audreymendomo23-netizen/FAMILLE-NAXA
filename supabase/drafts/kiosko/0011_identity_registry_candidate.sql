-- Local candidate adapted from My NAXA activation-v2-grillad-store.sql.
-- Only trusted central provisioning may insert pending rows. No client/service_role grants.
begin;
create table kiosko_private.identity_activation(
 request_id uuid primary key,user_id uuid not null unique references auth.users(id),org_id uuid not null references famille_core.organizations(id),
 stem text not null check(stem ~ '^[A-Z]+(-[A-Z]+)*$' and length(stem) between 2 and 40),
 identifier text unique, state text not null default 'pending' check(state in ('pending','issued','setup','rotating','review','complete')),
 invite_until timestamptz not null default clock_timestamp()+interval '72 hours',
 code_digest text check(code_digest ~ '^[a-f0-9]{64}$'),code_until timestamptz,
 ticket_digest text unique check(ticket_digest ~ '^[a-f0-9]{64}$'),ticket_until timestamptz,
 failures integer not null default 0 check(failures between 0 and 5),
 operation uuid unique,next_identifier text,completed_at timestamptz
);
create table kiosko_private.identity_aliases(
 identifier text primary key check(identifier ~ '^KS-[A-Z0-9]+(-[A-Z0-9]+)*$' and length(identifier) between 5 and 49),
 user_id uuid not null references auth.users(id),retired boolean not null default false
);
alter table kiosko_private.identity_activation enable row level security;
alter table kiosko_private.identity_aliases enable row level security;
revoke all on kiosko_private.identity_activation,kiosko_private.identity_aliases from public,anon,authenticated;
create function kiosko_private.identity_issuer(p_actor uuid,p_session uuid,p_request uuid) returns boolean
language sql stable security definer set search_path=pg_catalog as $body$
select exists(select 1 from auth.sessions s join auth.users u on u.id=s.user_id where s.id=p_session and s.user_id=p_actor and (u.raw_app_meta_data->'naxa_platform_admin'='true'::jsonb or u.raw_app_meta_data->'famille_platform_admin'='true'::jsonb))
and exists(select 1 from kiosko_private.identity_activation v join auth.users u on u.id=v.user_id where v.request_id=p_request and v.state in ('pending','issued','setup') and v.invite_until>now() and v.failures<5 and u.raw_app_meta_data->'kiosko_internal'='true'::jsonb and u.raw_app_meta_data->'must_change_password'='true'::jsonb and u.raw_app_meta_data->>'control_client_request'=v.request_id::text and not exists(select 1 from auth.sessions s where s.user_id=v.user_id))
$body$;
create function kiosko_private.identity_prepare(p_actor uuid,p_session uuid,p_request uuid,p_stem text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare r kiosko_private.identity_activation%rowtype;candidate text;i integer;
begin
 if not kiosko_private.identity_issuer(p_actor,p_session,p_request) then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('kiosko-identity-alias',0));
 select * into r from kiosko_private.identity_activation where request_id=p_request for update;
 if not found or r.stem is distinct from p_stem or not kiosko_private.identity_issuer(p_actor,p_session,p_request) then return null;end if;
 if r.identifier is null then
  for i in 1..1000 loop
   candidate:='KS-'||r.stem||case when i=1 then '' else i::text end;
   if candidate !~ '^KS-[A-F0-9]{20,32}$' and not exists(select 1 from kiosko_private.identity_aliases where identifier=candidate) then exit;end if;
   candidate:=null;
  end loop;
  if candidate is null then return null;end if;
  insert into kiosko_private.identity_aliases(identifier,user_id) values(candidate,r.user_id);
  update kiosko_private.identity_activation set identifier=candidate where request_id=p_request returning * into r;
 end if;
 return jsonb_build_object('app','kiosko','provision_id',r.request_id,'activation_state','pending','user_id',r.user_id,'organization_id',r.org_id,'identifier',r.identifier);
end;
$body$;
create function kiosko_private.identity_issue(p_actor uuid,p_session uuid,p_request uuid,p_user uuid,p_org uuid,p_identifier text,p_digest text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $body$
declare r kiosko_private.identity_activation%rowtype;
begin
 if p_digest is null or p_digest !~ '^[a-f0-9]{64}$' or not kiosko_private.identity_issuer(p_actor,p_session,p_request) then return false;end if;
 select * into r from kiosko_private.identity_activation where request_id=p_request for update;
 if not found or r.user_id is distinct from p_user or r.org_id is distinct from p_org or r.identifier is distinct from p_identifier or r.identifier is null or not kiosko_private.identity_issuer(p_actor,p_session,p_request) then return false;end if;
 update kiosko_private.identity_activation set state='issued',code_digest=p_digest,code_until=least(invite_until,clock_timestamp()+interval '10 minutes'),ticket_digest=null,ticket_until=null where request_id=p_request;
 return true;
end;
$body$;
create function kiosko_private.identity_exchange(p_identifier text,p_code text,p_ticket text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $body$
declare r kiosko_private.identity_activation%rowtype;t timestamptz:=clock_timestamp();
begin
 if p_code is null or p_ticket is null or p_code !~ '^[a-f0-9]{64}$' or p_ticket !~ '^[a-f0-9]{64}$' then return false;end if;
 select * into r from kiosko_private.identity_activation where identifier=p_identifier for update;
 if not found or r.state<>'issued' or r.code_until<=t or r.invite_until<=t or r.failures>=5 then return false;end if;
 if r.code_digest is distinct from p_code then update kiosko_private.identity_activation set failures=failures+1 where request_id=r.request_id;return false;end if;
 update kiosko_private.identity_activation set state='setup',code_digest=null,code_until=null,ticket_digest=p_ticket,ticket_until=least(invite_until,t+interval '5 minutes') where request_id=r.request_id;
 return true;
end;
$body$;
create function kiosko_private.identity_reserve(p_ticket text,p_identifier text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare r kiosko_private.identity_activation%rowtype;op uuid:=gen_random_uuid();
begin
 if p_ticket is null or p_ticket !~ '^[a-f0-9]{64}$' or p_identifier is null or p_identifier !~ '^KS-[A-Z0-9]+(-[A-Z0-9]+)*$' or length(p_identifier) not between 5 and 49 or p_identifier ~ '^KS-[A-F0-9]{20,32}$' then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('kiosko-identity-alias',0));
 select * into r from kiosko_private.identity_activation where ticket_digest=p_ticket for update;
 if not found or r.state<>'setup' or r.ticket_until<=clock_timestamp() or r.invite_until<=clock_timestamp() or exists(select 1 from auth.sessions where user_id=r.user_id) or not exists(select 1 from auth.users u where u.id=r.user_id and u.raw_app_meta_data->'kiosko_internal'='true'::jsonb and u.raw_app_meta_data->'must_change_password'='true'::jsonb and u.raw_app_meta_data->>'control_client_request'=r.request_id::text) then return null;end if;
 if p_identifier<>r.identifier then
  if exists(select 1 from kiosko_private.identity_aliases where identifier=p_identifier) then return jsonb_build_object('ok',false,'error','IDENTIFIER_UNAVAILABLE');end if;
  insert into kiosko_private.identity_aliases(identifier,user_id) values(p_identifier,r.user_id);
 end if;
 update kiosko_private.identity_activation set state='rotating',ticket_digest=null,ticket_until=null,operation=op,next_identifier=p_identifier where request_id=r.request_id;
 return jsonb_build_object('ok',true,'app','kiosko','operation',op,'userId',r.user_id,'organizationId',r.org_id,'identifier',p_identifier);
end;
$body$;
create function kiosko_private.identity_finish(p_operation uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog as $body$
declare r kiosko_private.identity_activation%rowtype;
begin
 perform pg_advisory_xact_lock(hashtextextended('kiosko-identity-alias',0));
 select * into r from kiosko_private.identity_activation where operation=p_operation for update;
 if not found or r.state not in ('rotating','review') or not exists(select 1 from auth.users u where u.id=r.user_id and u.raw_app_meta_data->'kiosko_internal'='true'::jsonb and u.raw_app_meta_data->'must_change_password'='false'::jsonb and u.raw_app_meta_data->>'control_client_request'=r.request_id::text and u.raw_app_meta_data->>'kiosko_first_use_attempt'=p_operation::text and u.raw_app_meta_data->>'kiosko_identifier'=r.next_identifier) or exists(select 1 from auth.sessions where user_id=r.user_id) then return false;end if;
 if r.next_identifier<>r.identifier then update kiosko_private.identity_aliases set retired=true where identifier=r.identifier and user_id=r.user_id;end if;
 update kiosko_private.identity_activation set state='complete',identifier=next_identifier,completed_at=clock_timestamp() where request_id=r.request_id;
 return true;
end;
$body$;
create function kiosko_private.identity_review(p_operation uuid) returns boolean language plpgsql security definer set search_path=pg_catalog as $body$
begin update kiosko_private.identity_activation set state='review' where operation=p_operation and state='rotating';return found;end;
$body$;
revoke all on function kiosko_private.identity_issuer(uuid,uuid,uuid),kiosko_private.identity_prepare(uuid,uuid,uuid,text),kiosko_private.identity_issue(uuid,uuid,uuid,uuid,uuid,text,text),kiosko_private.identity_exchange(text,text,text),kiosko_private.identity_reserve(text,text),kiosko_private.identity_finish(uuid),kiosko_private.identity_review(uuid) from public,anon,authenticated;
commit;
