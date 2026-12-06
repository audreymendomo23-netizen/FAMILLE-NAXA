-- CANDIDATE ONLY. Do not apply to shared/production database.
-- Requires the existing NAXA SERVICES, famille_core and NAXA SECURITY schemas.
-- Explicit mappings must be approved/provisioned by a trusted operator; no auto matching.
begin;
create table public.ns_v1_security_site_links (
  org_id uuid not null, site_id uuid not null,
  security_org_id uuid not null, security_site_id uuid not null,
  livecare_enabled boolean not null default false,
  primary key (org_id,site_id),
  foreign key(site_id,org_id) references public.ns_sites(id,org_id),
  foreign key(security_org_id,security_site_id) references public.sec_sites(organization_id,id)
);
alter table public.ns_v1_security_site_links enable row level security;
revoke all on public.ns_v1_security_site_links from public,anon,authenticated;
grant select on public.ns_v1_security_site_links to authenticated;
create policy ns_v1_security_link_read on public.ns_v1_security_site_links
for select to authenticated using (
  public.ns_current_account_id() is not null
  and public.ns_can_access_site(org_id,site_id)
  and exists(select 1 from public.ns_sites s where s.id=ns_v1_security_site_links.site_id and s.org_id=ns_v1_security_site_links.org_id and s.status='active')
  and exists(select 1 from public.sec_sites s where s.id=ns_v1_security_site_links.security_site_id and s.organization_id=ns_v1_security_site_links.security_org_id and s.active)
  and exists(select 1 from public.sec_site_memberships m where m.organization_id=ns_v1_security_site_links.security_org_id and m.site_id=ns_v1_security_site_links.security_site_id and m.user_id=auth.uid() and m.active)
);
create function public.ns_v1_security_snapshot(p_org uuid,p_site uuid)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare l public.ns_v1_security_site_links%rowtype;
begin
  if auth.uid() is null or public.ns_current_account_id() is null
     or not public.ns_can_access_site(p_org,p_site) then
    raise exception 'SECURITY_SCOPE_DENIED' using errcode='42501';
  end if;
  select * into l from public.ns_v1_security_site_links where org_id=p_org and site_id=p_site;
  if not found then return jsonb_build_object('state','unavailable'); end if;
  return jsonb_build_object('state','linked',
    'devices',coalesce((select jsonb_agg(to_jsonb(d)) from (
      select id,label,kind,observed_at from public.sec_devices
      where organization_id=l.security_org_id and site_id=l.security_site_id
      order by id limit 100)d),'[]'::jsonb),
    'incidents',coalesce((select jsonb_agg(to_jsonb(i)) from (
      select id,device_id,subject,priority,state,occurred_at from public.sec_incidents
      where organization_id=l.security_org_id and site_id=l.security_site_id
      order by occurred_at desc,id limit 100)i),'[]'::jsonb));
end $$;
revoke all on function public.ns_v1_security_snapshot(uuid,uuid) from public,anon,authenticated;
grant execute on function public.ns_v1_security_snapshot(uuid,uuid) to authenticated;

create table public.ns_v1_core_org_links (
  org_id uuid primary key references public.ns_organizations(id),
  core_org_id uuid not null unique references famille_core.organizations(id)
);
alter table public.ns_v1_core_org_links enable row level security;
revoke all on public.ns_v1_core_org_links from public,anon,authenticated;
grant select on public.ns_v1_core_org_links to authenticated;
create policy ns_v1_core_org_link_read on public.ns_v1_core_org_links
for select to authenticated using (
  public.ns_current_account_id() is not null and public.ns_is_org_member(org_id)
  and exists (select 1 from famille_core.memberships m join famille_core.applications a on a.id=m.app_id
    where m.user_id=auth.uid() and m.organization_id=core_org_id and m.status='active'
    and a.code='naxa_services' and a.status='active')
  and exists (select 1 from famille_core.organizations o where o.id=core_org_id and o.status='active' and o.deleted_at is null)
);
-- Reuse the canonical, confirmed Services request and the existing central ticket.
-- No fabricated conversation, actor, organization, role or new ticket per retry.
create function public.ns_v1_forward_support_ticket(p_org uuid,p_site uuid,p_request uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare q public.ns_support_requests%rowtype; l public.ns_v1_core_org_links%rowtype; a uuid; t famille_core.support_tickets%rowtype;
begin
  if auth.uid() is null or public.ns_current_account_id() is null
     or not public.ns_can_access_site(p_org,p_site) then
    raise exception 'SUPPORT_SCOPE_DENIED' using errcode='42501';
  end if;
  select * into q from public.ns_support_requests where id=p_request and org_id=p_org and site_id=p_site
    and created_by=public.ns_current_member_id(p_org);
  if not found then raise exception 'SUPPORT_REQUEST_DENIED' using errcode='42501'; end if;
  select * into l from public.ns_v1_core_org_links where org_id=p_org;
  if not found then return jsonb_build_object('state','unavailable'); end if;
  select id into a from famille_core.applications where code='naxa_services' and status='active';
  if a is null then return jsonb_build_object('state','unavailable'); end if;
  insert into famille_core.support_tickets(id,user_id,app_id,organization_id,subject,description)
    values(q.id,auth.uid(),a,l.core_org_id,q.subject,q.description)
    on conflict(id) do nothing;
  select * into t from famille_core.support_tickets where id=q.id and user_id=auth.uid() and app_id=a
    and organization_id=l.core_org_id and subject=q.subject and description=q.description and deleted_at is null;
  if not found then raise exception 'SUPPORT_RECEIPT_CONFLICT' using errcode='42501'; end if;
  return jsonb_build_object('state','confirmed','ticket_id',t.id,'status',t.status);
end $$;
revoke all on function public.ns_v1_forward_support_ticket(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.ns_v1_forward_support_ticket(uuid,uuid,uuid) to authenticated;

-- Personal confirmed requests: never use the organization-wide cache as ownership proof.
create function public.ns_v1_my_support_requests(p_org uuid,p_site uuid)
returns jsonb language plpgsql stable security invoker set search_path='' as $bridge$
declare l public.ns_v1_core_org_links%rowtype; a uuid; items jsonb;
begin
 if auth.uid() is null or public.ns_current_account_id() is null or not public.ns_can_access_site(p_org,p_site) then
  raise exception 'SUPPORT_SCOPE_DENIED' using errcode='42501'; end if;
 select * into l from public.ns_v1_core_org_links where org_id=p_org;
 if not found then return jsonb_build_object('state','unavailable');end if;
 select id into a from famille_core.applications where code='naxa_services' and status='active';
 if a is null then return jsonb_build_object('state','unavailable');end if;
 select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into items from (
 select q.id,q.subject,t.status from public.ns_support_requests q
 left join famille_core.support_tickets t on t.id=q.id and t.user_id=auth.uid() and t.app_id=a and t.organization_id=l.core_org_id and t.deleted_at is null
 where q.org_id=p_org and q.site_id=p_site and q.created_by=public.ns_current_member_id(p_org)
 order by q.id limit 100)x;
 return jsonb_build_object('state','linked','requests',items);
end $bridge$;
revoke all on function public.ns_v1_my_support_requests(uuid,uuid) from public,anon,authenticated;
grant execute on function public.ns_v1_my_support_requests(uuid,uuid) to authenticated;
-- Media grants are issued/reviewed by SECURITY, not by Services.
create function public.ns_v1_security_media_list(p_org uuid,p_site uuid)
returns jsonb language plpgsql stable security invoker set search_path='' as $bridge$
declare l public.ns_v1_security_site_links%rowtype; items jsonb;
begin
 if auth.uid() is null or public.ns_current_account_id() is null or not public.ns_can_access_site(p_org,p_site) then
  raise exception 'SECURITY_SCOPE_DENIED' using errcode='42501'; end if;
 select * into l from public.ns_v1_security_site_links where org_id=p_org and site_id=p_site;
 if not found then return jsonb_build_object('state','unavailable');end if;
 select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into items from (
 select g.id,g.device_id,g.expires_at,d.label from public.sec_media_grants g
 join public.sec_devices d on d.id=g.device_id and d.organization_id=g.organization_id and d.site_id=g.site_id
 where g.organization_id=l.security_org_id and g.site_id=l.security_site_id and g.user_id=auth.uid()
 and g.media='video' and d.kind='camera' and g.request_id is not null and g.revoked_at is null and g.expires_at>now()
 order by g.expires_at limit 100)x;
 return jsonb_build_object('state','linked','grants',items);
end $bridge$;
revoke all on function public.ns_v1_security_media_list(uuid,uuid) from public,anon,authenticated;
grant execute on function public.ns_v1_security_media_list(uuid,uuid) to authenticated;
create function public.ns_v1_security_media_open(p_org uuid,p_site uuid,p_grant uuid)
returns jsonb language plpgsql security invoker set search_path='' as $bridge$
declare l public.ns_v1_security_site_links%rowtype; g jsonb;
begin
 if auth.uid() is null or public.ns_current_account_id() is null or not public.ns_can_access_site(p_org,p_site) then
  raise exception 'SECURITY_SCOPE_DENIED' using errcode='42501'; end if;
 select * into l from public.ns_v1_security_site_links where org_id=p_org and site_id=p_site;
 if not found then raise exception 'SECURITY_SCOPE_DENIED' using errcode='42501';end if;
 if not exists(select 1 from public.sec_media_grants x where x.id=p_grant and x.organization_id=l.security_org_id and x.site_id=l.security_site_id and x.user_id=auth.uid() and x.media='video' and x.request_id is not null and x.revoked_at is null and x.expires_at>now()) then
  raise exception 'SECURITY_GRANT_DENIED' using errcode='42501';end if;
 g:=public.sec_media_open(l.security_org_id,l.security_site_id,p_grant);
 if g->>'id' is distinct from p_grant::text or g->>'media' is distinct from 'video' then raise exception 'SECURITY_GRANT_DENIED' using errcode='42501';end if;
 return jsonb_build_object('state','authorized','id',p_grant,'device_id',g->'device_id','expires_at',g->'expires_at','playback_url',g->'playback_url');
end $bridge$;
revoke all on function public.ns_v1_security_media_open(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.ns_v1_security_media_open(uuid,uuid,uuid) to authenticated;
-- Opt-in reuse of SECURITY Livecare. No automatic membership or agent grants.
create function public.ns_v1_livecare(p_org uuid,p_site uuid,p_request uuid,p_action text,p_event uuid default null,p_body text default null)
returns jsonb language plpgsql security invoker set search_path='' as $livecare$
declare l public.ns_v1_security_site_links%rowtype; q public.ns_support_requests%rowtype; c public.sec_support_cases%rowtype; messages jsonb; r jsonb; detail text;
begin
 if auth.uid() is null or public.ns_current_account_id() is null or not public.ns_can_access_site(p_org,p_site) then raise exception 'SUPPORT_SCOPE_DENIED' using errcode='42501';end if;
 select * into q from public.ns_support_requests where id=p_request and org_id=p_org and site_id=p_site and created_by=public.ns_current_member_id(p_org);
 if not found then raise exception 'SUPPORT_REQUEST_DENIED' using errcode='42501';end if;
 select * into l from public.ns_v1_security_site_links where org_id=p_org and site_id=p_site and livecare_enabled;
 if not found then return jsonb_build_object('state','unavailable');end if;
 if p_action is null or p_action not in ('open','read','reply') or (p_action='reply' and (p_event is null or p_body is null or length(trim(p_body)) not between 1 and 500 or p_body ~ '[[:cntrl:]]')) or (p_action<>'reply' and (p_event is not null or p_body is not null)) then raise exception 'INVALID_SUPPORT_ACTION' using errcode='22023';end if;
 if p_action='open' then
  r:=public.ns_v1_forward_support_ticket(p_org,p_site,p_request);
  if r->>'state' is distinct from 'confirmed' then return jsonb_build_object('state','unavailable');end if;
  detail:=left(regexp_replace('NAXA SERVICES : '||q.subject||' — '||q.description,'[[:cntrl:]]',' ','g'),500);
  insert into public.sec_module_requests(organization_id,site_id,reporter_id,request_id,kind,payload)
   values(l.security_org_id,l.security_site_id,auth.uid(),q.id,'support',jsonb_build_object('category','technical','detail',detail)) on conflict(request_id) do nothing;
  if not exists(select 1 from public.sec_module_requests x where x.request_id=q.id and x.organization_id=l.security_org_id and x.site_id=l.security_site_id and x.reporter_id=auth.uid() and x.kind='support' and x.payload=jsonb_build_object('category','technical','detail',detail)) then raise exception 'SUPPORT_CASE_CONFLICT' using errcode='42501';end if;
 end if;
 select * into c from public.sec_support_cases where id=q.id and organization_id=l.security_org_id and site_id=l.security_site_id and requester_id=auth.uid();
 if not found then
  if p_action='read' then return jsonb_build_object('state','not_started','ticket_id',q.id);end if;
  raise exception 'SUPPORT_CASE_DENIED' using errcode='42501';
 end if;
 if p_action='reply' then
  r:=public.sec_support_action(l.security_org_id,l.security_site_id,c.id,p_event,'customer_reply',jsonb_build_object('body',trim(p_body)));
  if r->>'event_id' is distinct from p_event::text or r->>'case_id' is distinct from c.id::text then raise exception 'SUPPORT_REPLY_CONFLICT' using errcode='42501';end if;
  select * into c from public.sec_support_cases where id=q.id and organization_id=l.security_org_id and site_id=l.security_site_id and requester_id=auth.uid();
 end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at,x.id),'[]'::jsonb) into messages from
 (select id,body,created_at,author_id=auth.uid() as mine from public.sec_support_messages where request_id=c.id and organization_id=c.organization_id and site_id=c.site_id order by created_at desc,id desc limit 100)x;
 return jsonb_build_object('state','linked','ticket_id',q.id,'case_state',c.state,'messages',messages,'event_id',case when p_action='reply' then p_event else null end);
end $livecare$;
revoke all on function public.ns_v1_livecare(uuid,uuid,uuid,text,uuid,text) from public,anon,authenticated;
grant execute on function public.ns_v1_livecare(uuid,uuid,uuid,text,uuid,text) to authenticated;
rollback;
