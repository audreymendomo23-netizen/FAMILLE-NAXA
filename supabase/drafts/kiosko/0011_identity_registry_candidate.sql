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
-- For V2 internal accounts, require completed identity registry and post-completion Auth session.
-- Legacy accounts are preserved unless flagged as KIOSKO internal by Auth-owned metadata.
create function kiosko_private.identity_ready() returns boolean
language plpgsql stable security definer set search_path=pg_catalog as $body$
declare m jsonb;r kiosko_private.identity_activation%rowtype;
begin
 select raw_app_meta_data into m from auth.users where id=auth.uid();
 if not found then return false;end if;
 select * into r from kiosko_private.identity_activation where user_id=auth.uid();
 if not found then return not coalesce(m->'kiosko_internal'='true'::jsonb,false);end if;
 return coalesce(r.state='complete' and r.completed_at is not null and m->'kiosko_internal'='true'::jsonb and m->'must_change_password'='false'::jsonb and m->>'control_client_request'=r.request_id::text and m->>'kiosko_first_use_attempt'=r.operation::text and m->>'kiosko_identifier'=r.identifier and exists(select 1 from auth.sessions s where s.user_id=r.user_id and s.id::text=auth.jwt()->>'session_id' and s.created_at>=r.completed_at),false);
end;
$body$;
revoke all on function kiosko_private.identity_ready() from public,anon,authenticated;
create or replace function kiosko_private.authorized(p_org uuid,p_app uuid,p_site uuid,p_write boolean)
returns boolean language sql stable security definer set search_path=pg_catalog
as $$
 select coalesce(auth.uid() is not null and kiosko_private.identity_ready() and coalesce(auth.jwt()->'app_metadata'->>'must_change_password','false')<>'true' and famille_core.current_app_id()=p_app
  and exists(select 1 from auth.sessions sess where sess.user_id=auth.uid() and sess.id::text=auth.jwt()->>'session_id')
  and exists(select 1 from famille_core.applications a where a.id=p_app and a.code='kiosko' and a.status='active')
  and exists(select 1 from famille_core.organizations o where o.id=p_org and o.status='active')
  and exists(select 1 from famille_core.identities i where i.user_id=auth.uid() and i.status='active')
  and exists(select 1 from famille_core.client_app_access a where a.user_id=auth.uid() and a.app_id=p_app and a.status='granted')
  and case when p_write then famille_core.can_write_transactions(p_org,p_app,p_site)
           else famille_core.can_read_transaction_details(p_org,p_app,p_site) end,false)
$$;
create or replace function kiosko_private.billing_snapshot(p_org uuid,p_app uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $body$
begin
 if auth.uid() is null or not kiosko_private.identity_ready() or auth.jwt()->'app_metadata'->>'must_change_password'='true' or famille_core.current_app_id() is distinct from p_app
 or not exists(select 1 from auth.sessions s where s.user_id=auth.uid() and s.id::text=auth.jwt()->>'session_id')
 or not exists(select 1 from famille_core.identities i where i.user_id=auth.uid() and i.status='active')
 or not exists(select 1 from famille_core.client_app_access c where c.user_id=auth.uid() and c.app_id=p_app and c.status='granted')
 or not exists(select 1 from famille_core.applications a where a.id=p_app and a.code='kiosko' and a.status='active')
 or not exists(select 1 from famille_core.organization_apps oa join famille_core.organizations o on o.id=oa.organization_id where oa.organization_id=p_org and oa.app_id=p_app and oa.status in ('active','suspended','pending') and o.status in ('active','pending','suspended'))
 or not famille_core.can_manage_billing(p_org,p_app) then raise exception 'scope_denied' using errcode='42501';end if;
 return (select jsonb_build_object('org_id',p_org,'app_id',p_app,'source','famille_core','subscriptions',
 coalesce(jsonb_agg(jsonb_build_object('id',s.id,'status',s.status,'plan_code',p.code,'billing_period',p.billing_period,'amount_xaf',p.amount_fcfa::text,'starts_at',s.starts_at,'ends_at',s.ends_at,'grace_until',s.grace_until) order by s.created_at desc),'[]'::jsonb),
 'workspace_allowed',famille_core.subscription_allows_workspace(p_org,p_app))
 from famille_core.subscriptions s join famille_core.plans p on p.id=s.plan_id and p.app_id=s.app_id where s.organization_id=p_org and s.app_id=p_app);
end;
$body$;
create or replace function kiosko_private.workspace_context() returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $body$
declare a uuid:=famille_core.current_app_id(); u uuid:=auth.uid();
begin
 if u is null or not kiosko_private.identity_ready() or a is null or not exists(select 1 from auth.sessions s where s.user_id=u and s.id::text=auth.jwt()->>'session_id')
 or not exists(select 1 from famille_core.applications x where x.id=a and x.code='kiosko' and x.status='active')
 or not exists(select 1 from famille_core.identities i where i.user_id=u and i.status='active')
 or not exists(select 1 from famille_core.client_app_access c where c.user_id=u and c.app_id=a and c.status='granted') then raise exception 'scope_denied' using errcode='42501';end if;
 if auth.jwt()->'app_metadata'->>'must_change_password'='true' then raise exception 'setup_required' using errcode='42501';end if;
 return jsonb_build_object('app_code','kiosko','app_id',a,'actor',u,'billing_orgs',coalesce((select jsonb_agg(jsonb_build_object('org_id',oa.organization_id,'name',o.legal_name) order by o.legal_name) from famille_core.organization_apps oa join famille_core.organizations o on o.id=oa.organization_id where oa.app_id=a and oa.status in ('active','pending','suspended') and o.status in ('active','pending','suspended') and famille_core.can_manage_billing(oa.organization_id,a)),'[]'::jsonb),'sites',coalesce((
 select jsonb_agg(jsonb_build_object('org_id',t.org_id,'site_id',t.site_id,'name',l.name,'read',kiosko_private.authorized(t.org_id,a,t.site_id,false),'write',kiosko_private.authorized(t.org_id,a,t.site_id,true)) order by l.name,t.site_id)
 from kiosko_private.treasury t join famille_core.locations l on l.id=t.site_id and l.organization_id=t.org_id
 where t.app_id=a and (kiosko_private.authorized(t.org_id,a,t.site_id,false) or kiosko_private.authorized(t.org_id,a,t.site_id,true))), '[]'::jsonb));
end;
$body$;
commit;
