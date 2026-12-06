-- LOYABLE isolated candidate. Apply after N1/N2/N3/N4/N5, never directly to shared production.
begin;
create table public.ly_n6_event(
 id uuid primary key,org_id uuid not null references public.ly_auth_orgs(id),kind text not null,object_id uuid not null,
 site_id uuid,subject_id uuid references public.ly_auth_accounts(id),membership_id uuid references public.ly_auth_tenant_memberships(id),
 capability text,created_at timestamptz not null default now(),foreign key(site_id,org_id) references public.ly_auth_sites(id,org_id)
);
create table public.ly_n6_notification(
 event_id uuid not null references public.ly_n6_event(id),account_id uuid not null references public.ly_auth_accounts(id),
 scope text not null,read_at timestamptz,archived_at timestamptz,primary key(event_id,account_id)
);
create table public.ly_n6_notification_preference(
 account_id uuid primary key references public.ly_auth_accounts(id),push_enabled boolean not null default true,
 quiet_start time,quiet_end time,check((quiet_start is null)=(quiet_end is null))
);
create table public.ly_n6_delivery(
 event_id uuid not null,account_id uuid not null,channel text not null check(channel in ('push','mail')),
 state text not null default 'queued' check(state in ('queued','dispatching','accepted','failed','unknown','cancelled')),
 attempt_id uuid,provider_ref text,changed_at timestamptz not null default now(),
 primary key(event_id,account_id,channel),foreign key(event_id,account_id) references public.ly_n6_notification(event_id,account_id)
);
create table public.ly_n6_ticket(
 central_ref text unique,central_state text,
 id uuid primary key, requester uuid not null references public.ly_auth_accounts(id),org_id uuid not null references public.ly_auth_orgs(id),
 category text not null check(category in ('account','rent','subscription','documents','maintenance','camera','technical')),
 subject text not null check(length(trim(subject)) between 3 and 160),state text not null default 'open' check(state in ('open','assigned','waiting_customer','resolved','closed')),
 assigned_to uuid references public.ly_auth_accounts(id),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 foreign key(requester,org_id) references public.ly_auth_accounts(id,org_id)
);
create table public.ly_n6_central_message(id uuid primary key,ticket_id uuid not null references public.ly_n6_ticket(id),body text not null check(length(trim(body)) between 1 and 2000),created_at timestamptz not null default now());
create table public.ly_n6_ticket_message(
 id uuid primary key,ticket_id uuid not null references public.ly_n6_ticket(id),actor uuid not null references public.ly_auth_accounts(id),
 body text not null check(length(trim(body)) between 1 and 4000),internal boolean not null default false,created_at timestamptz not null default now()
);
create table public.ly_n6_gateway(
 id uuid primary key,org_id uuid not null,site_id uuid not null,label text not null check(length(trim(label)) between 1 and 100),
 secret_hash bytea not null,active boolean not null default true,last_seen_at timestamptz,created_at timestamptz not null default now(),
 foreign key(site_id,org_id) references public.ly_auth_sites(id,org_id)
);
create table public.ly_n6_camera(
 link_id uuid primary key references public.ly_n5_camera_link(id),gateway_id uuid not null references public.ly_n6_gateway(id),
 label text not null check(length(trim(label)) between 1 and 120),zone text not null check(zone in ('entrance','parking','corridor','common_area','perimeter')),
 protocol text not null check(protocol in ('onvif','rtsp','rtsps','nvr_channel','analog_encoder','https_api','vendor_sdk','cloud_api')),
 model text not null default '',firmware text not null default '',capabilities text[] not null default '{}'
 check(capabilities <@ array['live','replay','ptz','audio','events','recording','io']),
 state text not null default 'testing' check(state in ('testing','connected','limited','unsupported','failed','disabled')),
 last_seen_at timestamptz,privacy_approved boolean not null default false
);
create table public.ly_n6_camera_session(
 id uuid primary key default gen_random_uuid(),link_id uuid not null references public.ly_n6_camera(link_id),
 account_id uuid not null references public.ly_auth_accounts(id),device_id uuid not null references public.ly_auth_devices(id),
 token_hash bytea not null unique,kind text not null check(kind in ('live','replay')),expires_at timestamptz not null,revoked boolean not null default false
);
create table public.ly_n6_camera_event(
 id uuid primary key,link_id uuid not null references public.ly_n6_camera(link_id),kind text not null check(kind in ('motion','tamper','offline','online','alarm','smoke','fire','other')),
 occurred_at timestamptz not null,received_at timestamptz not null default now()
);
create table public.ly_n6_recording(
 id uuid primary key,link_id uuid not null references public.ly_n6_camera(link_id),starts_at timestamptz not null,ends_at timestamptz not null,
 sha256 text not null check(sha256 ~ '^[0-9a-f]{64}$'),stored_at timestamptz,check(ends_at>starts_at),unique(link_id,starts_at,ends_at)
);
create table public.ly_n6_media(
 id uuid primary key,org_id uuid not null references public.ly_auth_orgs(id),object_id uuid not null,kind text not null check(kind in ('listing_photo','maintenance_proof','message_attachment','support_attachment')),
 actor uuid not null references public.ly_auth_accounts(id),mime text not null check(mime in ('image/jpeg','image/png','application/pdf')),
 bytes bytea not null check(octet_length(bytes) between 1 and 2097152),created_at timestamptz not null default now(),withdrawn boolean not null default false
);
create index ly_n6_notification_account_idx on public.ly_n6_notification(account_id,event_id);
create index ly_n6_ticket_requester_idx on public.ly_n6_ticket(requester,updated_at);
create index ly_n6_recording_camera_idx on public.ly_n6_recording(link_id,starts_at);
create index ly_n6_media_object_idx on public.ly_n6_media(kind,object_id);
create function public.ly_n6_account(p_actor uuid,p_org uuid,p_device uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $f$
 select exists(select 1 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_devices d on d.account_id=a.id and d.id=p_device and not d.revoked
 where a.id=p_actor and a.org_id=p_org and a.active and not a.reset_pending and not a.password_change_required and (a.role_code='owner' or (a.discovery_completed and a.tour_completed)))
$f$;
create function public.ly_n6_operator(p_actor uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $f$
 select exists(select 1 from public.ly_auth_operators x join public.ly_auth_accounts a on a.id=x.account_id where x.account_id=p_actor and x.active and a.active and a.role_code='support')
$f$;
create function public.ly_n6_video_access(p_actor uuid,p_link uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $f$
 select exists(select 1 from public.ly_n5_camera_link l join public.ly_auth_sites s on s.id=l.site_id and s.org_id=l.org_id and s.active
 join public.ly_auth_accounts a on a.id=p_actor and a.org_id=l.org_id and a.active
 join public.ly_auth_orgs o on o.id=a.org_id and o.active
 where l.id=p_link and l.state<>'revoked' and public.ly_bill_active(l.org_id)
 and (a.role_code='owner' or (a.role_code in ('manager','concierge') and exists(select 1 from public.ly_n5_camera_grant g join public.ly_auth_scopes sc on sc.account_id=g.account_id and sc.org_id=l.org_id and sc.site_id=l.site_id where g.link_id=l.id and g.account_id=a.id and g.active))))
$f$;
create function public.ly_n6_recipient(p_actor uuid,e public.ly_n6_event,p_scope text) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $f$
 select exists(select 1 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active where a.id=p_actor and a.active and not a.reset_pending
 and case p_scope
 when 'owner' then a.org_id=e.org_id and a.role_code='owner'
 when 'manager' then a.org_id=e.org_id and a.role_code='manager' and public.ly_arch_manager_access(a.id,e.org_id,e.site_id,e.capability,false)
 when 'tenant' then a.role_code='tenant' and exists(select 1 from public.ly_auth_tenant_memberships m where m.id=e.membership_id and m.tenant_id=a.id and m.landlord_org_id=e.org_id and m.state='active' and m.site_id=e.site_id)
 when 'self' then a.id=e.subject_id
 when 'assigned' then a.id=e.subject_id and a.role_code='concierge' and a.org_id=e.org_id and exists(select 1 from public.ly_auth_scopes s where s.account_id=a.id and s.org_id=e.org_id and s.site_id=e.site_id) and (e.kind='supervision.assigned' and exists(select 1 from public.ly_manager_task t where t.id=e.object_id and t.caretaker_id=a.id) or e.kind<>'supervision.assigned' and exists(select 1 from public.ly_n5_maintenance_request t where t.id=e.object_id and t.assignee_id=a.id))
 when 'video' then public.ly_n6_video_access(a.id,e.object_id)
 when 'ticket_owner' then exists(select 1 from public.ly_n6_ticket t where t.id=e.object_id and t.requester=a.id)
 when 'ticket_agent' then public.ly_n6_operator(a.id) and exists(select 1 from public.ly_n6_ticket t where t.id=e.object_id and t.assigned_to=a.id)
 else false end)
$f$;
create function public.ly_n6_emit(p_id uuid,p_org uuid,p_kind text,p_object uuid,p_site uuid,p_subject uuid,p_membership uuid,p_cap text,p_scopes text[]) returns void language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare e public.ly_n6_event; s text;
begin
 insert into public.ly_n6_event(id,org_id,kind,object_id,site_id,subject_id,membership_id,capability) values(p_id,p_org,p_kind,p_object,p_site,p_subject,p_membership,p_cap) on conflict(id) do nothing returning * into e;
 if not found then return;end if;
 foreach s in array p_scopes loop
  insert into public.ly_n6_notification(event_id,account_id,scope) select e.id,a.id,s from public.ly_auth_accounts a where public.ly_n6_recipient(a.id,e,s) on conflict do nothing;
 end loop;
 insert into public.ly_n6_delivery(event_id,account_id,channel) select n.event_id,n.account_id,'push' from public.ly_n6_notification n left join public.ly_n6_notification_preference p on p.account_id=n.account_id where n.event_id=e.id and coalesce(p.push_enabled,true) on conflict do nothing;
end $f$;
-- Actual committed domain rows drive notifications; not arbitrary client-supplied event names.
create function public.ly_n6_business_event() returns trigger language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare j jsonb:=to_jsonb(new); oldj jsonb; org uuid; obj uuid; ev uuid; l uuid; d uuid; s uuid; m uuid; subject uuid; k text; cap text; scopes text[]; q record;
begin
 if current_setting('loyable.business_restore',true)='on' then return new;end if;
 if TG_OP='UPDATE' then oldj:=to_jsonb(old);if oldj=j then return new;end if;end if;
 org:=nullif(j->>'org_id','')::uuid;obj:=nullif(j->>'id','')::uuid;
 case TG_TABLE_NAME
 when 'ly_property_declaration' then k:='rent.declared';d:=(j->>'due_id')::uuid;cap:='payment';scopes:=array['owner','manager'];
 when 'ly_property_payment' then k:='rent.confirmed';d:=(j->>'due_id')::uuid;cap:='payment';scopes:=array['owner','manager','tenant'];
 when 'ly_property_receipt' then k:='rent.receipt_available';select due_id into d from public.ly_property_payment where id=obj;scopes:=array['tenant'];
 when 'ly_property_quittance' then k:='rent.discharge_available';d:=obj;scopes:=array['tenant'];
 when 'ly_property_declaration_decision' then if j->>'decision'<>'rejected' then return new;end if;obj:=(j->>'declaration_id')::uuid;select org_id,due_id into org,d from public.ly_property_declaration where id=obj;k:='rent.rejected';scopes:=array['tenant'];
 when 'ly_property_contract' then k:='lease.contract_available';l:=(j->>'lease_id')::uuid;scopes:=array['tenant'];
 when 'ly_property_deposit' then k:='deposit.changed';l:=(j->>'lease_id')::uuid;cap:='deposit';scopes:=array['owner','manager','tenant'];
 when 'ly_property_advance' then k:='advance.changed';l:=(j->>'lease_id')::uuid;cap:='payment';scopes:=array['owner','manager','tenant'];
 when 'ly_property_rebill' then k:='charge.rebilled';l:=(j->>'lease_id')::uuid;cap:='expense';scopes:=array['owner','manager','tenant'];
 when 'ly_property_lease_request' then k:='lease.requested';l:=(j->>'lease_id')::uuid;cap:='lease';scopes:=array['owner','manager'];
 when 'ly_property_lease_request_decision' then obj:=(j->>'request_id')::uuid;select org_id,lease_id into org,l from public.ly_property_lease_request where id=obj;k:='lease.decided';scopes:=array['tenant'];
 when 'ly_property_reminder_delivery' then obj:=(j->>'reminder_id')::uuid;select org_id,due_id into org,d from public.ly_property_reminder where id=obj;k:='rent.reminder_published';scopes:=array['tenant'];
 when 'ly_property_mail_sent' then obj:=(j->>'job_id')::uuid;select org_id,due_id into org,d from public.ly_property_mail_job where id=obj;k:='mail.accepted';cap:='reminder';scopes:=array['owner','manager'];
 when 'ly_bill_reminder' then obj:=org;k:='subscription.expiring';scopes:=array['owner'];
 when 'ly_bill_subscription' then if TG_OP='UPDATE' and oldj->'valid_until'=j->'valid_until' and oldj->'administratively_suspended'=j->'administratively_suspended' then return new;end if;obj:=org;k:='subscription.changed';scopes:=array['owner'];
 when 'ly_bill_reward' then org:=(j->>'parent_org')::uuid;obj:=org;k:='referral.changed';scopes:=array['owner'];
 when 'ly_n5_maintenance_request' then l:=(j->>'lease_id')::uuid;subject:=nullif(j->>'assignee_id','')::uuid;cap:='supervision';if TG_OP='INSERT' then k:='maintenance.created';scopes:=array['owner','manager'];elsif oldj->'assignee_id' is distinct from j->'assignee_id' and subject is not null then k:='maintenance.assigned';scopes:=array['assigned','manager','tenant','owner'];elsif oldj->'state' is distinct from j->'state' then k:='maintenance.updated';scopes:=array['owner','manager','tenant','assigned'];else return new;end if;
 when 'ly_n5_listing' then if TG_OP='UPDATE' and oldj->'state'=j->'state' then return new;end if;if j->>'partner'='true' then k:='listing.changed';scopes:=array['owner'];else return new;end if;
 when 'ly_associate_notice' then subject:=(j->>'account_id')::uuid;k:='associate.changed';scopes:=array['self','owner'];
 when 'ly_manager_task' then subject:=(j->>'caretaker_id')::uuid;s:=(j->>'site_id')::uuid;k:='supervision.assigned';scopes:=array['assigned'];
 when 'ly_auth_tenant_memberships' then org:=(j->>'landlord_org_id')::uuid;subject:=(j->>'tenant_id')::uuid;s:=(j->>'site_id')::uuid;k:='tenant.membership';scopes:=array['self','owner'];if TG_OP='UPDATE' and oldj->'state'=j->'state' then return new;end if;
 else return new;end case;
 if d is not null then select lease_id into l from public.ly_property_due where id=d and org_id=org;end if;
 if l is not null then select x.membership_id,u.site_id into m,s from public.ly_property_lease x join public.ly_property_unit u on u.id=x.unit_id and u.org_id=x.org_id where x.id=l and x.org_id=org;end if;
 if org is null or obj is null then return new;end if;
 ev:=gen_random_uuid();
 perform public.ly_n6_emit(ev,org,k,obj,s,subject,m,cap,scopes);return new;
end $f$;
do $f$ declare t text;begin
 foreach t in array array['ly_property_declaration','ly_property_payment','ly_property_receipt','ly_property_quittance','ly_property_declaration_decision','ly_property_contract','ly_property_deposit','ly_property_advance','ly_property_rebill','ly_property_lease_request','ly_property_lease_request_decision','ly_property_reminder_delivery','ly_property_mail_sent','ly_bill_reminder','ly_associate_notice','ly_manager_task'] loop
 execute format('create trigger ly_n6_notify after insert on public.%I for each row execute function public.ly_n6_business_event()',t);end loop;
 foreach t in array array['ly_bill_subscription','ly_bill_reward','ly_n5_maintenance_request','ly_n5_listing','ly_auth_tenant_memberships'] loop
 execute format('create trigger ly_n6_notify after insert or update on public.%I for each row execute function public.ly_n6_business_event()',t);end loop;
end $f$;
-- Scheduler is service-only; durable dedup by due/stage, independent of Gmail availability.
create function public.ly_n6_schedule_due() returns integer language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare q record;n integer:=0;stage integer;key uuid;
begin
 for q in select d.id,d.org_id,d.due_on,l.membership_id,u.site_id from public.ly_property_due d join public.ly_property_lease l on l.id=d.lease_id and l.org_id=d.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_tenant_memberships m on m.id=l.membership_id and m.state='active' where not exists(select 1 from public.ly_property_lease_close c where c.lease_id=l.id) and d.amount>coalesce((select sum(p.amount) from public.ly_property_payment p where p.due_id=d.id),0)
 loop
 stage:=(now() at time zone 'Africa/Douala')::date-q.due_on;
 if stage in (-3,0,3,7,15) then key:=md5('ly-due:'||q.id::text||':'||stage::text)::uuid;
 if not exists(select 1 from public.ly_n6_event where id=key) then perform public.ly_n6_emit(key,q.org_id,case when stage>0 then 'rent.overdue' else 'rent.due' end,q.id,q.site_id,null,q.membership_id,'reminder',array['owner','manager','tenant']);n:=n+1;end if;end if;
 end loop;return n;
end $f$;
-- Authenticated application actions. Actor and organization are derived by the existing GoTrue adapter.
create function public.ly_n6_workspace(p_actor uuid,p_org uuid,p_device uuid,p_op text,p jsonb) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare role text; rid uuid; eid uuid; t public.ly_n6_ticket; g public.ly_n6_gateway; c public.ly_n6_camera; l public.ly_n5_camera_link; tok text; rows jsonb; flag boolean; nxt text; chosen_locale text;
begin
 if jsonb_typeof(p) is distinct from 'object' or not public.ly_n6_account(p_actor,p_org,p_device) then return null;end if;
 select role_code into role from public.ly_auth_accounts where id=p_actor;
 if p_op='n6_notification_list' then
 select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into rows from (select e.id,e.kind,e.object_id,e.created_at,n.read_at,n.archived_at from public.ly_n6_notification n join public.ly_n6_event e on e.id=n.event_id where n.account_id=p_actor and public.ly_n6_recipient(p_actor,e,n.scope) and (coalesce((p->>'archived')::boolean,false) or n.archived_at is null) order by e.created_at desc,e.id limit 100 offset greatest(0,least(coalesce((p->>'offset')::integer,0),10000))) x;
 return jsonb_build_object('rows',rows,'unread',(select count(*) from public.ly_n6_notification n join public.ly_n6_event e on e.id=n.event_id where n.account_id=p_actor and n.read_at is null and n.archived_at is null and public.ly_n6_recipient(p_actor,e,n.scope)));
 elsif p_op in ('n6_notification_read','n6_notification_archive') then
 update public.ly_n6_notification n set read_at=case when p_op='n6_notification_read' then coalesce(n.read_at,now()) else n.read_at end,archived_at=case when p_op='n6_notification_archive' then coalesce(n.archived_at,now()) else n.archived_at end from public.ly_n6_event e where n.event_id=e.id and n.account_id=p_actor and e.id=(p->>'event_id')::uuid and public.ly_n6_recipient(p_actor,e,n.scope);if not found then return null;end if;return jsonb_build_object('saved',true);
 elsif p_op='n6_notification_preferences' then
 if p ? 'push_enabled' then if jsonb_typeof(p->'push_enabled')<>'boolean' then return null;end if;insert into public.ly_n6_notification_preference(account_id,push_enabled,quiet_start,quiet_end) values(p_actor,(p->>'push_enabled')::boolean,(p->>'quiet_start')::time,(p->>'quiet_end')::time) on conflict(account_id) do update set push_enabled=excluded.push_enabled,quiet_start=excluded.quiet_start,quiet_end=excluded.quiet_end;end if;
 return coalesce((select to_jsonb(x)-'account_id' from public.ly_n6_notification_preference x where account_id=p_actor),jsonb_build_object('push_enabled',true));
 elsif p_op='n6_locale_set' then chosen_locale:=p->>'locale';if chosen_locale not in ('fr','en','ff-CM','ar') or chosen_locale is null then return null;end if;update public.ly_auth_accounts set locale=chosen_locale where id=p_actor;return jsonb_build_object('locale',chosen_locale);
 elsif p_op='n6_support_create' then
 if role='support' then return null;end if;eid:=(p->>'event_id')::uuid;
 insert into public.ly_n6_ticket(id,requester,org_id,category,subject) values(eid,p_actor,p_org,p->>'category',trim(p->>'subject')) on conflict do nothing;
 select * into t from public.ly_n6_ticket where id=eid and requester=p_actor and org_id=p_org and category=p->>'category' and subject=trim(p->>'subject');if not found then return null;end if;
 insert into public.ly_n6_ticket_message(id,ticket_id,actor,body) values(eid,eid,p_actor,trim(p->>'message')) on conflict do nothing;
 if not exists(select 1 from public.ly_n6_ticket_message where id=eid and ticket_id=eid and actor=p_actor and body=trim(p->>'message')) then return null;end if;
 return jsonb_build_object('id',eid,'state',t.state);
 elsif p_op='n6_support_list' then
 select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into rows from (select id,category,subject,coalesce(central_state,state) as state,central_ref,created_at,updated_at from public.ly_n6_ticket where requester=p_actor or (public.ly_n6_operator(p_actor) and central_ref is null and (assigned_to=p_actor or assigned_to is null and state='open')) order by updated_at desc limit 100) x;return jsonb_build_object('rows',rows);
 elsif p_op in ('n6_support_claim','n6_support_messages','n6_support_reply','n6_support_status') then
 rid:=(p->>'ticket_id')::uuid;select * into t from public.ly_n6_ticket where id=rid for update;if not found then return null;end if;
 if p_op='n6_support_claim' then if t.central_ref is not null or not public.ly_n6_operator(p_actor) or t.assigned_to is not null or t.state<>'open' then return null;end if;update public.ly_n6_ticket set assigned_to=p_actor,state='assigned',updated_at=now() where id=rid;perform public.ly_n6_emit(gen_random_uuid(),t.org_id,'support.created',rid,null,null,null,null,array['ticket_agent']);return jsonb_build_object('id',rid,'state','assigned');end if;
 if t.requester<>p_actor and not (t.assigned_to=p_actor and public.ly_n6_operator(p_actor)) then return null;end if;
 if p_op='n6_support_messages' then select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at,x.id),'[]'::jsonb) into rows from (select * from (select id,actor,body,internal,created_at from public.ly_n6_ticket_message where ticket_id=rid and (not internal or t.assigned_to=p_actor and public.ly_n6_operator(p_actor)) union all select id,null::uuid as actor,body,false as internal,created_at from public.ly_n6_central_message where ticket_id=rid) combined order by created_at desc,id desc limit 100 offset greatest(0,least(coalesce((p->>'offset')::integer,0),10000))) x;return jsonb_build_object('rows',rows);end if;
 if t.state='closed' or t.central_state='closed' or t.central_ref is not null and t.requester<>p_actor then return null;end if;
 if p_op='n6_support_reply' then
 flag:=coalesce((p->>'internal')::boolean,false);if flag and t.requester=p_actor then return null;end if;eid:=(p->>'event_id')::uuid;
 insert into public.ly_n6_ticket_message(id,ticket_id,actor,body,internal) values(eid,rid,p_actor,trim(p->>'message'),flag) on conflict do nothing;
 if not found then if not exists(select 1 from public.ly_n6_ticket_message where id=eid and ticket_id=rid and actor=p_actor and body=trim(p->>'message') and internal=flag) then return null;end if;return jsonb_build_object('id',eid);end if;
 if not flag then update public.ly_n6_ticket set updated_at=now(),state=case when t.requester=p_actor then case when assigned_to is null then 'open' else 'assigned' end else 'waiting_customer' end where id=rid;perform public.ly_n6_emit(eid,t.org_id,'support.reply',rid,null,null,null,null,case when t.requester=p_actor then array['ticket_agent'] else array['ticket_owner'] end);end if;return jsonb_build_object('id',eid);
 end if;
 nxt:=p->>'state';if t.central_ref is not null and not (t.requester=p_actor and t.central_state='resolved' and nxt='closed') then return null;end if;
 if not ((t.assigned_to=p_actor and public.ly_n6_operator(p_actor) and nxt in ('assigned','waiting_customer','resolved')) or (t.requester=p_actor and coalesce(t.central_state,t.state)='resolved' and nxt='closed')) then return null;end if;
 if t.state<>nxt then update public.ly_n6_ticket set state=nxt,updated_at=now() where id=rid;perform public.ly_n6_emit(gen_random_uuid(),t.org_id,'support.status',rid,null,null,null,null,array['ticket_owner','ticket_agent']);end if;return jsonb_build_object('state',nxt);
 elsif p_op='n6_gateway_enroll' then
 if role<>'owner' or not public.ly_bill_active(p_org) or p->>'privacy_approved' is distinct from 'true' then return null;end if;rid:=(p->>'site_id')::uuid;
 if not exists(select 1 from public.ly_auth_sites where id=rid and org_id=p_org and active) then return null;end if;
 tok:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');eid:=(p->>'event_id')::uuid;
 insert into public.ly_n6_gateway(id,org_id,site_id,label,secret_hash) values(eid,p_org,rid,trim(p->>'label'),sha256(convert_to(tok,'UTF8'))) on conflict do nothing;if not found then return null;end if;return jsonb_build_object('id',eid,'enrollment_secret',tok);
 elsif p_op='n6_gateway_revoke' then
 if role<>'owner' then return null;end if;update public.ly_n6_gateway set active=false where id=(p->>'gateway_id')::uuid and org_id=p_org and active;if not found then return null;end if;return jsonb_build_object('revoked',true);
 elsif p_op='n6_camera_register' then
 if role<>'owner' or not public.ly_bill_active(p_org) or p->>'privacy_approved' is distinct from 'true' then return null;end if;
 select * into l from public.ly_n5_camera_link where id=(p->>'link_id')::uuid and org_id=p_org and state<>'revoked';if not found then return null;end if;
 select * into g from public.ly_n6_gateway where id=(p->>'gateway_id')::uuid and org_id=p_org and site_id=l.site_id and active;if not found then return null;end if;
 insert into public.ly_n6_camera(link_id,gateway_id,label,zone,protocol,model,firmware,privacy_approved) values(l.id,g.id,trim(p->>'label'),p->>'zone',p->>'protocol',left(coalesce(p->>'model',''),120),left(coalesce(p->>'firmware',''),120),true) on conflict do nothing;if not found then return null;end if;return jsonb_build_object('id',l.id,'state','testing');
 elsif p_op='n6_camera_inventory' then
 select coalesce(jsonb_agg(jsonb_build_object('id',x.link_id,'label',x.label,'zone',x.zone,'protocol',x.protocol,'model',x.model,'firmware',x.firmware,'capabilities',x.capabilities,'state',case when not g.active or g.last_seen_at is null or g.last_seen_at<now()-interval '2 minutes' or x.last_seen_at is null or x.last_seen_at<now()-interval '15 minutes' then 'offline' else x.state end,'site_id',g.site_id)),'[]'::jsonb) into rows from public.ly_n6_camera x join public.ly_n6_gateway g on g.id=x.gateway_id where public.ly_n6_video_access(p_actor,x.link_id);return jsonb_build_object('rows',rows);
 elsif p_op in ('n6_camera_session','n6_camera_history') then
 rid:=(p->>'link_id')::uuid;if not public.ly_n6_video_access(p_actor,rid) then return null;end if;
 select * into c from public.ly_n6_camera where link_id=rid and privacy_approved;if not found then return null;end if;
 if p_op='n6_camera_history' then select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into rows from (select id,starts_at,ends_at,stored_at from public.ly_n6_recording where link_id=rid order by starts_at desc limit 100 offset greatest(0,least(coalesce((p->>'offset')::integer,0),10000))) x;return jsonb_build_object('rows',rows);end if;
 nxt:=p->>'kind';if nxt not in ('live','replay') or nxt is null or not nxt=any(c.capabilities) or c.state not in ('connected','limited') or c.last_seen_at is null or c.last_seen_at<now()-interval '15 minutes' or not exists(select 1 from public.ly_n6_gateway where id=c.gateway_id and active and last_seen_at>=now()-interval '2 minutes') then return null;end if;
 tok:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
 insert into public.ly_n6_camera_session(link_id,account_id,device_id,token_hash,kind,expires_at) values(rid,p_actor,p_device,sha256(convert_to(tok,'UTF8')),nxt,now()+interval '5 minutes') returning id into eid;return jsonb_build_object('session_id',eid,'token',tok,'expires_in',300,'kind',nxt);
 elsif p_op='n6_camera_session_revoke' then update public.ly_n6_camera_session set revoked=true where id=(p->>'session_id')::uuid and account_id=p_actor and device_id=p_device;return jsonb_build_object('revoked',found);
 end if;return null;
exception when invalid_text_representation or check_violation or not_null_violation or foreign_key_violation or numeric_value_out_of_range or invalid_datetime_format then return null;
end $f$;
-- A trusted media proxy must call this for every authorization, never accept client assertions.
create function public.ly_n6_media_authorize(p_token text,p_link uuid,p_kind text) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $f$
 select exists(select 1 from public.ly_n6_camera_session s join public.ly_n6_camera c on c.link_id=s.link_id join public.ly_n6_gateway g on g.id=c.gateway_id join public.ly_auth_accounts a on a.id=s.account_id where s.link_id=p_link and s.kind=p_kind and s.token_hash=sha256(convert_to(p_token,'UTF8')) and not s.revoked and s.expires_at>now() and public.ly_n6_account(s.account_id,a.org_id,s.device_id) and public.ly_n6_video_access(s.account_id,s.link_id) and c.privacy_approved and c.state in ('connected','limited') and s.kind=any(c.capabilities) and g.active and g.last_seen_at>=now()-interval '2 minutes' and c.last_seen_at>=now()-interval '15 minutes')
$f$;
-- Gateway reports are authenticated with the enrolled site secret; no credentials or stream URLs stored.
create function public.ly_n6_gateway_report(p_gateway uuid,p_secret text,p jsonb) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare g public.ly_n6_gateway;c public.ly_n6_camera;caps text[];event_kind text;eid uuid;at_time timestamptz;nxt text;
begin
 if jsonb_typeof(p) is distinct from 'object' then return false;end if;
 select * into g from public.ly_n6_gateway where id=p_gateway and active and secret_hash=sha256(convert_to(p_secret,'UTF8')) for update;if not found then return false;end if;
 if not public.ly_bill_active(g.org_id) or not exists(select 1 from public.ly_auth_sites where id=g.site_id and org_id=g.org_id and active) then return false;end if;
 if p->>'type'='heartbeat' then update public.ly_n6_gateway set last_seen_at=now() where id=g.id;return true;end if;
 select x.* into c from public.ly_n6_camera x join public.ly_n5_camera_link l on l.id=x.link_id and l.org_id=g.org_id and l.site_id=g.site_id and l.state<>'revoked' where x.link_id=(p->>'link_id')::uuid and x.gateway_id=g.id and x.privacy_approved for update of x;if not found then return false;end if;
 if p->>'type'='camera_health' then
 select coalesce(array_agg(distinct v),'{}') into caps from jsonb_array_elements_text(p->'capabilities') v;
 nxt:=p->>'state';if nxt not in ('connected','limited','unsupported','failed') or nxt is null or not caps<@array['live','replay','ptz','audio','events','recording','io'] or (nxt in ('connected','limited') and cardinality(caps)=0) then return false;end if;
 update public.ly_n6_camera set state=nxt,capabilities=caps,last_seen_at=now() where link_id=c.link_id;
 update public.ly_n5_camera_link set state=case when nxt in ('connected','limited') then 'verified' else 'pending_verification' end,last_seen_at=now() where id=c.link_id;
 if c.state<>nxt then perform public.ly_n6_emit(gen_random_uuid(),g.org_id,'camera.health',c.link_id,g.site_id,null,null,null,array['video']);end if;return true;
 elsif p->>'type'='event' then
 eid:=(p->>'event_id')::uuid;event_kind:=p->>'kind';at_time:=(p->>'occurred_at')::timestamptz;if at_time>now()+interval '30 seconds' then return false;end if;
 insert into public.ly_n6_camera_event(id,link_id,kind,occurred_at) values(eid,c.link_id,event_kind,at_time) on conflict do nothing;
 if found then perform public.ly_n6_emit(eid,g.org_id,'camera.alert',c.link_id,g.site_id,null,null,null,array['video']);end if;
 return exists(select 1 from public.ly_n6_camera_event where id=eid and link_id=c.link_id and ly_n6_camera_event.kind=event_kind and occurred_at=at_time);
 elsif p->>'type'='recording' then
 if not 'recording'=any(c.capabilities) then return false;end if;
 eid:=(p->>'event_id')::uuid;insert into public.ly_n6_recording(id,link_id,starts_at,ends_at,sha256) values(eid,c.link_id,(p->>'starts_at')::timestamptz,(p->>'ends_at')::timestamptz,p->>'sha256') on conflict do nothing;
 return exists(select 1 from public.ly_n6_recording x where x.id=eid and x.link_id=c.link_id and x.sha256=p->>'sha256');
 end if;return false;
exception when invalid_text_representation or check_violation or not_null_violation or invalid_datetime_format then return false;
end $f$;
do $f$ declare t text;f record;begin
 foreach t in array array['ly_n6_event','ly_n6_notification','ly_n6_notification_preference','ly_n6_delivery','ly_n6_ticket','ly_n6_ticket_message','ly_n6_gateway','ly_n6_camera','ly_n6_camera_session','ly_n6_camera_event','ly_n6_recording','ly_n6_media'] loop
 execute format('alter table public.%I enable row level security',t);execute format('alter table public.%I force row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select,insert,update on public.%I to service_role',t);end loop;
 for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and left(p.proname,6)='ly_n6_' loop
 execute format('revoke all on function %s from public,anon,authenticated',f.sig);execute format('grant execute on function %s to service_role',f.sig);end loop;
end $f$;
commit;

begin;
-- Explicit current object permissions for B5 and support attachments.
create function public.ly_n6_attachment_access(p_actor uuid,p_org uuid,p_kind text,p_object uuid,p_write boolean) returns boolean language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare a public.ly_auth_accounts; q record;
begin
 select * into a from public.ly_auth_accounts where id=p_actor and org_id=p_org and active;if not found then return false;end if;
 if p_kind='listing_photo' then
 return exists(select 1 from public.ly_n5_listing l where l.id=p_object and l.org_id=p_org and ((l.partner and a.role_code='owner' and (public.ly_bill_active(p_org) or public.ly_bill_free_active(p_org))) or (not l.partner and (a.role_code='publisher' and l.actor=p_actor or public.ly_n6_operator(p_actor)))));
 elsif p_kind='maintenance_proof' then
 select m.tenant_id,m.assignee_id,m.org_id,m.state,l.membership_id,u.site_id into q from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where m.id=p_object;if not found then return false;end if;
 return not public.ly_bill_free_enrolled(q.org_id) and (not p_write or q.state<>'closed') and ((a.role_code='tenant' and q.tenant_id=p_actor and exists(select 1 from public.ly_auth_tenant_memberships t where t.id=q.membership_id and t.tenant_id=p_actor and t.state='active')) or (q.org_id=p_org and public.ly_bill_active(p_org) and (a.role_code='owner' or a.role_code='manager' and public.ly_arch_manager_access(p_actor,p_org,q.site_id,'supervision',p_write) or a.role_code='concierge' and q.assignee_id=p_actor and exists(select 1 from public.ly_auth_scopes s where s.account_id=p_actor and s.org_id=p_org and s.site_id=q.site_id))));
 elsif p_kind='message_attachment' then
 return exists(select 1 from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where c.id=p_object and c.active and mi.state='accepted' and mi.org_id=p_org and public.ly_bill_active(p_org) and (a.role_code='owner' or a.role_code='manager' and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',p_write)));
 elsif p_kind='support_attachment' then
 return exists(select 1 from public.ly_n6_ticket t where t.id=p_object and (not p_write or t.state<>'closed') and (t.requester=p_actor or t.assigned_to=p_actor and public.ly_n6_operator(p_actor)));
 end if;return false;
end $f$;
create function public.ly_n6_attachment(p_actor uuid,p_org uuid,p_device uuid,p_op text,p jsonb) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare k text; obj uuid; eid uuid; content bytea; mt text; row_data public.ly_n6_media; target_org uuid; result jsonb; attachment_limit integer;
begin
 if not public.ly_n6_account(p_actor,p_org,p_device) or jsonb_typeof(p) is distinct from 'object' then return null;end if;
 k:=p->>'kind';obj:=(p->>'object_id')::uuid;
 if not public.ly_n6_attachment_access(p_actor,p_org,k,obj,p_op in ('n6_attachment_put','n6_attachment_withdraw')) then return null;end if;
 if p_op='n6_attachment_list' then
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'mime',mime,'size',octet_length(bytes),'created_at',created_at,'published',case when k='listing_photo' then published else null end) order by created_at,id),'[]'::jsonb) into result from public.ly_n6_media where kind=k and object_id=obj and not withdrawn;
 return jsonb_build_object('rows',result);
 end if;
 eid:=(p->>'attachment_id')::uuid;
 if p_op='n6_attachment_put' then
 mt:=p->>'mime';if mt not in ('image/jpeg','image/png','application/pdf') or mt is null or k='listing_photo' and mt='application/pdf' or length(p->>'content')>2796204 then return null;end if;
 content:=decode(p->>'content','base64');if content is null or octet_length(content) not between 1 and 2097152 then return null;end if;
 if (mt='image/png' and substring(content from 1 for 8)<>decode('89504e470d0a1a0a','hex')) or (mt='image/jpeg' and substring(content from 1 for 3)<>decode('ffd8ff','hex')) or (mt='application/pdf' and substring(content from 1 for 5)<>convert_to('%PDF-','UTF8')) then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended(k||obj::text,0));
 select * into row_data from public.ly_n6_media where id=eid;
 if found then if row_data.actor<>p_actor or row_data.object_id<>obj or row_data.kind<>k or row_data.mime<>mt or row_data.bytes<>content or row_data.withdrawn then return null;end if;return jsonb_build_object('id',eid);end if;
 attachment_limit:=case when k='listing_photo' then 6 else 20 end;
 if (select count(*) from public.ly_n6_media where object_id=obj and kind=k and not withdrawn)>=attachment_limit then return null;end if;
 target_org:=p_org;
 if k='maintenance_proof' then select org_id into target_org from public.ly_n5_maintenance_request where id=obj;elsif k='support_attachment' then select org_id into target_org from public.ly_n6_ticket where id=obj;end if;
 insert into public.ly_n6_media(id,org_id,object_id,kind,actor,mime,bytes) values(eid,target_org,obj,k,p_actor,mt,content);
 return jsonb_build_object('id',eid,'sha256',encode(sha256(content),'hex'));
 elsif p_op='n6_attachment_get' then
 select * into row_data from public.ly_n6_media where id=eid and object_id=obj and kind=k and not withdrawn;if not found then return null;end if;
 return jsonb_build_object('id',eid,'mime',row_data.mime,'content',encode(row_data.bytes,'base64'));
 elsif p_op='n6_attachment_withdraw' then
 update public.ly_n6_media set withdrawn=true where id=eid and object_id=obj and kind=k and actor=p_actor and not withdrawn;if not found then return null;end if;return jsonb_build_object('withdrawn',true);
 end if;return null;
exception when data_exception or check_violation or not_null_violation or foreign_key_violation then return null;
end $f$;
alter table public.ly_n6_media add column published boolean not null default false;
-- Public listing photos only if the listing is currently visible under its actual commercial rules.
create function public.ly_n6_public_photo(p_listing uuid,p_photo uuid default null) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $f$
 select case when p_photo is null then jsonb_build_object('rows',coalesce(jsonb_agg(jsonb_build_object('id',m.id,'mime',m.mime) order by m.created_at,m.id),'[]'::jsonb)) else (jsonb_agg(jsonb_build_object('id',m.id,'mime',m.mime,'content',encode(m.bytes,'base64')))->0) end
 from public.ly_n6_media m join public.ly_n5_listing l on l.id=m.object_id and l.org_id=m.org_id join public.ly_auth_orgs o on o.id=l.org_id and o.active
 where l.id=p_listing and m.kind='listing_photo' and not m.withdrawn and m.published and public.ly_n5_listing_visible(l.id) and (p_photo is null or m.id=p_photo)
$f$;
-- Outbox delivery: claim with a lease, revalidate rights and quiet hours; ambiguous outcomes are not blindly replayed.
create function public.ly_n6_delivery_claim(p_attempt uuid) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare x record; wall time:=(now() at time zone 'Africa/Douala')::time;
begin
 update public.ly_n6_delivery set state='unknown',changed_at=now() where state='dispatching' and changed_at<now()-interval '10 minutes';
 select d.event_id,d.account_id,d.channel,e.kind,a.locale into x from public.ly_n6_delivery d join public.ly_n6_event e on e.id=d.event_id join public.ly_n6_notification n on n.event_id=d.event_id and n.account_id=d.account_id join public.ly_auth_accounts a on a.id=n.account_id left join public.ly_n6_notification_preference p on p.account_id=a.id
 where d.state='queued' and d.channel='push' and n.archived_at is null and n.read_at is null and public.ly_n6_recipient(a.id,e,n.scope) and coalesce(p.push_enabled,true)
 and (e.kind in ('camera.alert','account.security','camera.access') or p.quiet_start is null or p.quiet_start=p.quiet_end or not (case when p.quiet_start<p.quiet_end then wall>=p.quiet_start and wall<p.quiet_end else wall>=p.quiet_start or wall<p.quiet_end end))
 order by e.created_at,d.event_id,d.account_id limit 1 for update of d skip locked;
 if not found then return null;end if;
 update public.ly_n6_delivery set state='dispatching',attempt_id=p_attempt,changed_at=now() where event_id=x.event_id and account_id=x.account_id and channel=x.channel;
 return jsonb_build_object('event_id',x.event_id,'account_id',x.account_id,'channel',x.channel,'kind',x.kind,'locale',x.locale);
end $f$;
create function public.ly_n6_delivery_finish(p_attempt uuid,p_state text,p_provider text default null) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $f$
begin
 if p_state not in ('accepted','failed','unknown','cancelled') or p_state is null or (p_state='accepted' and (p_provider is null or length(p_provider) not between 1 and 250)) then return false;end if;
 update public.ly_n6_delivery set state=p_state,provider_ref=case when p_state='accepted' then p_provider else null end,changed_at=now() where attempt_id=p_attempt and state='dispatching';return found;
end $f$;
create function public.ly_n6_delivery_authorize(p_attempt uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $f$
 select exists(select 1 from public.ly_n6_delivery d join public.ly_n6_notification n on n.event_id=d.event_id and n.account_id=d.account_id join public.ly_n6_event e on e.id=d.event_id left join public.ly_n6_notification_preference p on p.account_id=d.account_id where d.attempt_id=p_attempt and d.state='dispatching' and n.archived_at is null and n.read_at is null and coalesce(p.push_enabled,true) and public.ly_n6_recipient(d.account_id,e,n.scope))
$f$;
-- Maintenance expenses use the existing authoritative financial ledger rather than a second accounting system.
create table public.ly_n6_maintenance_expense(request_id uuid not null references public.ly_n5_maintenance_request(id),expense_id uuid primary key references public.ly_property_charge(id),actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now());
create function public.ly_n6_maintenance_expense_link(p_actor uuid,p_org uuid,p_device uuid,p_request uuid,p_expense uuid) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare q record;
begin
 if not public.ly_n6_account(p_actor,p_org,p_device) or not public.ly_bill_active(p_org) then return false;end if;
 select m.id,u.site_id,c.amount into q from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_property_charge c on c.unit_id=u.id and c.org_id=u.org_id and c.kind='expense' where m.id=p_request and m.org_id=p_org and c.id=p_expense;
 if not found or not exists(select 1 from public.ly_auth_accounts a where a.id=p_actor and (a.role_code='owner' or a.role_code='manager' and public.ly_arch_manager_access(p_actor,p_org,q.site_id,'expense',true,q.amount))) then return false;end if;
 insert into public.ly_n6_maintenance_expense values(p_request,p_expense,p_actor,now()) on conflict do nothing;
 return exists(select 1 from public.ly_n6_maintenance_expense where request_id=p_request and expense_id=p_expense);
end $f$;
-- Real integration boundary, transport not fabricated. Only voluntary mission state changes create outbox rows.
create table public.ly_n6_mission_outbox(id uuid primary key default gen_random_uuid(),mission_id uuid not null references public.ly_n5_mission(id),kind text not null check(kind in ('invite','publish','withdraw')),state text not null default 'queued' check(state in ('queued','dispatching','acknowledged','failed','unknown')),remote_ref text,created_at timestamptz not null default now());
create function public.ly_n6_mission_event() returns trigger language plpgsql security invoker set search_path=pg_catalog,public as $f$
begin
 if current_setting('loyable.business_restore',true)='on' then return new;end if;
 if old.state=new.state then return new;end if;
 if new.state='pending_transmission' and old.state='draft' then insert into public.ly_n6_mission_outbox(mission_id,kind) values(new.id,case when new.mode='direct' then 'invite' else 'publish' end);
 elsif new.state='withdrawn' and old.state in ('pending_transmission','acknowledged','accepted') then insert into public.ly_n6_mission_outbox(mission_id,kind) values(new.id,'withdraw');end if;return new;
end $f$;
create trigger ly_n6_mission_outbox_trigger after update on public.ly_n5_mission for each row execute function public.ly_n6_mission_event();
create function public.ly_n6_mission_claim() returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare x record;
begin
 select o.id,o.kind,m.id as mission_id,m.org_id,m.category,m.city,m.neighborhood,m.description,m.provider_id into x from public.ly_n6_mission_outbox o join public.ly_n5_mission m on m.id=o.mission_id where o.state='queued' and ((o.kind='withdraw' and m.state='withdrawn') or (o.kind<>'withdraw' and m.state='pending_transmission' and public.ly_bill_active(m.org_id))) order by o.created_at,o.id limit 1 for update of o skip locked;
 if not found then return null;end if;update public.ly_n6_mission_outbox set state='dispatching' where id=x.id;
 return to_jsonb(x)-'org_id'||jsonb_build_object('app','loyable');
end $f$;
create function public.ly_n6_mission_ack(p_id uuid,p_outcome text,p_remote_ref text) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare x public.ly_n6_mission_outbox;m public.ly_n5_mission;
begin
 if p_outcome not in ('acknowledged','failed','unknown') or p_outcome is null or (p_outcome='acknowledged' and (p_remote_ref is null or length(p_remote_ref) not between 1 and 250)) then return false;end if;
 select * into x from public.ly_n6_mission_outbox where id=p_id and state='dispatching' for update;if not found then return false;end if;
 update public.ly_n6_mission_outbox set state=p_outcome,remote_ref=case when p_outcome='acknowledged' then p_remote_ref end where id=p_id;
 if p_outcome='acknowledged' and x.kind<>'withdraw' then update public.ly_n5_mission set state='acknowledged',acknowledged_at=now() where id=x.mission_id and state='pending_transmission' returning * into m;
 if found then perform public.ly_n6_emit(p_id,m.org_id,'mission.remote_status',m.id,null,null,null,null,array['owner']);end if;end if;return true;
end $f$;
do $f$ declare t text;f record;begin
 foreach t in array array['ly_n6_maintenance_expense','ly_n6_mission_outbox'] loop
 execute format('alter table public.%I enable row level security',t);execute format('alter table public.%I force row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select,insert,update on public.%I to service_role',t);end loop;
 for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and left(p.proname,6)='ly_n6_' loop execute format('revoke all on function %s from public,anon,authenticated',f.sig);execute format('grant execute on function %s to service_role',f.sig);end loop;
end $f$;
commit;

begin;
-- Support calls: consent and state are authoritative; no media connection is claimed before transport confirmation.
create table public.ly_n6_support_call(
 id uuid primary key,ticket_id uuid not null references public.ly_n6_ticket(id),requester uuid not null references public.ly_auth_accounts(id),
 agent uuid not null references public.ly_auth_accounts(id),state text not null default 'requested' check(state in ('requested','accepted','connected','declined','cancelled','ended','expired')),
 requested_at timestamptz not null default now(),accepted_at timestamptz,connected_at timestamptz,ended_at timestamptz
);
create unique index ly_n6_one_open_call on public.ly_n6_support_call(ticket_id) where state in ('requested','accepted','connected');
create table public.ly_n6_support_share(
 id uuid primary key,call_id uuid not null references public.ly_n6_support_call(id),requester uuid not null references public.ly_auth_accounts(id),
 started_at timestamptz not null default now(),stopped_at timestamptz
);
create unique index ly_n6_one_open_share on public.ly_n6_support_share(call_id) where stopped_at is null;
create function public.ly_n6_support_call_action(p_actor uuid,p_org uuid,p_device uuid,p_op text,p jsonb) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare t public.ly_n6_ticket;c public.ly_n6_support_call;eid uuid;action text;
begin
 if not public.ly_n6_account(p_actor,p_org,p_device) or jsonb_typeof(p) is distinct from 'object' then return null;end if;
 if p_op='n6_call_request' then
 select * into t from public.ly_n6_ticket where id=(p->>'ticket_id')::uuid and requester=p_actor and state not in ('resolved','closed') and assigned_to is not null for update;
 if not found or not public.ly_n6_operator(t.assigned_to) then return null;end if;
 update public.ly_n6_support_call set state='expired',ended_at=now() where ticket_id=t.id and state in ('requested','accepted') and requested_at<now()-interval '10 minutes';
 eid:=(p->>'event_id')::uuid;
 select * into c from public.ly_n6_support_call where id=eid and ticket_id=t.id and requester=p_actor;
 if found then return jsonb_build_object('id',c.id,'state',c.state);end if;
 insert into public.ly_n6_support_call(id,ticket_id,requester,agent) values(eid,t.id,p_actor,t.assigned_to);return jsonb_build_object('id',eid,'state','requested');
 end if;
 select * into c from public.ly_n6_support_call where id=(p->>'call_id')::uuid for update;if not found then return null;end if;
 select * into t from public.ly_n6_ticket where id=c.ticket_id;if not found then return null;end if;
 if p_actor<>c.requester and not (p_actor=c.agent and t.assigned_to=p_actor and public.ly_n6_operator(p_actor)) then return null;end if;
 if c.state in ('requested','accepted') and c.requested_at<now()-interval '10 minutes' then update public.ly_n6_support_call set state='expired',ended_at=now() where id=c.id;c.state:='expired';end if;
 if p_op='n6_call_get' then return jsonb_build_object('id',c.id,'state',c.state,'screen_share',exists(select 1 from public.ly_n6_support_share where call_id=c.id and stopped_at is null));end if;
 if p_op='n6_call_transition' then
 action:=p->>'action';
 if p_actor=c.agent and t.assigned_to=p_actor and public.ly_n6_operator(p_actor) and c.state='requested' and action in ('accept','decline') then
 update public.ly_n6_support_call set state=case action when 'accept' then 'accepted' else 'declined' end,accepted_at=case when action='accept' then now() end,ended_at=case when action='decline' then now() end where id=c.id returning * into c;
 elsif p_actor=c.requester and c.state in ('requested','accepted') and action='cancel' then update public.ly_n6_support_call set state='cancelled',ended_at=now() where id=c.id returning * into c;
 elsif c.state in ('accepted','connected') and action='end' then update public.ly_n6_support_call set state='ended',ended_at=now() where id=c.id returning * into c;update public.ly_n6_support_share set stopped_at=now() where call_id=c.id and stopped_at is null;
 else return null;end if;
 return jsonb_build_object('id',c.id,'state',c.state);
 elsif p_op='n6_share_start' then
 if p_actor<>c.requester or c.state<>'connected' or p->>'consent' is distinct from 'true' or t.state='closed' or t.assigned_to is distinct from c.agent or not public.ly_n6_operator(c.agent) then return null;end if;
 eid:=(p->>'event_id')::uuid;insert into public.ly_n6_support_share(id,call_id,requester) values(eid,c.id,p_actor) on conflict do nothing;
 if not exists(select 1 from public.ly_n6_support_share where id=eid and call_id=c.id and requester=p_actor and stopped_at is null) then return null;end if;return jsonb_build_object('id',eid,'active',true);
 elsif p_op='n6_share_stop' then update public.ly_n6_support_share set stopped_at=now() where call_id=c.id and stopped_at is null;return jsonb_build_object('active',false);
 end if;return null;
exception when data_exception or unique_violation or not_null_violation or foreign_key_violation then return null;
end $f$;
-- Service-only confirmation from the actual RTC transport, not from a client button.
create function public.ly_n6_call_connected(p_call uuid) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $f$
begin
 update public.ly_n6_support_call c set state='connected',connected_at=now() from public.ly_n6_ticket t where c.id=p_call and c.state='accepted' and c.requested_at>=now()-interval '10 minutes' and t.id=c.ticket_id and t.assigned_to=c.agent and t.state not in ('closed','resolved') and public.ly_n6_operator(c.agent) and exists(select 1 from public.ly_auth_accounts where id=c.requester and active and not reset_pending);return found;
end $f$;
-- Explicit publication of listing photos: private uploads do not automatically become public.
create function public.ly_n6_photo_publish(p_actor uuid,p_org uuid,p_device uuid,p_photo uuid,p_listing uuid,p_publish boolean) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $f$
begin
 if p_publish is null or not public.ly_n6_account(p_actor,p_org,p_device) or not public.ly_n6_attachment_access(p_actor,p_org,'listing_photo',p_listing,true) then return false;end if;
 update public.ly_n6_media set published=p_publish where id=p_photo and object_id=p_listing and kind='listing_photo' and org_id=p_org and not withdrawn;return found;
end $f$;
create or replace function public.ly_n6_public_photo(p_listing uuid,p_photo uuid default null) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $f$
 select case when p_photo is null then jsonb_build_object('rows',coalesce(jsonb_agg(jsonb_build_object('id',m.id,'mime',m.mime) order by m.created_at,m.id),'[]'::jsonb)) else (jsonb_agg(jsonb_build_object('id',m.id,'mime',m.mime,'content',encode(m.bytes,'base64')))->0) end
 from public.ly_n6_media m join public.ly_n5_listing l on l.id=m.object_id and l.org_id=m.org_id join public.ly_auth_orgs o on o.id=l.org_id and o.active
 where l.id=p_listing and m.kind='listing_photo' and m.published and not m.withdrawn and public.ly_n5_listing_visible(l.id) and (p_photo is null or m.id=p_photo)
$f$;
-- Historical tenant dossier: metadata only for own archived receipts, independent of active relationship.
create function public.ly_n6_tenant_archive(p_actor uuid,p_org uuid,p_device uuid,p_offset integer) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $f$
 select case when public.ly_n6_account(p_actor,p_org,p_device) and exists(select 1 from public.ly_auth_personal_tenants where account_id=p_actor and personal_org_id=p_org) then
 jsonb_build_object('rows',coalesce((select jsonb_agg(to_jsonb(q)) from (select x.lookup_id,x.issued_at,x.kind from (select lookup_id,issued_at,'receipt'::text kind from public.ly_property_receipt where tenant_id=p_actor union all select lookup_id,issued_at,'discharge' from public.ly_property_quittance where tenant_id=p_actor union all select lookup_id,issued_at,'deposit' from public.ly_property_deposit_receipt where tenant_id=p_actor) x order by x.issued_at desc,x.lookup_id limit 100 offset greatest(0,least(coalesce(p_offset,0),10000))) q),'[]'::jsonb)) else null end
$f$;
-- Support-reviewed export of external settlement records, not a proof of actual bank settlement.
create function public.ly_n6_publication_export(p_actor uuid,p_org uuid,p_device uuid,p_offset integer) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $f$
 select case when public.ly_n6_account(p_actor,p_org,p_device) and public.ly_n6_operator(p_actor) then jsonb_build_object('rows',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,external_landlord_ref,payment_reference,amount,approved_publications,declared_on,channel,created_at from public.ly_n5_assisted_settlement where org_id=p_org order by created_at desc,id limit 100 offset greatest(0,least(coalesce(p_offset,0),10000))) x),'[]'::jsonb)) else null end
$f$;
do $f$ declare t text;f record;begin
 foreach t in array array['ly_n6_support_call','ly_n6_support_share'] loop execute format('alter table public.%I enable row level security',t);execute format('alter table public.%I force row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select,insert,update on public.%I to service_role',t);end loop;
 for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and left(p.proname,6)='ly_n6_' loop execute format('revoke all on function %s from public,anon,authenticated',f.sig);execute format('grant execute on function %s to service_role',f.sig);end loop;
end $f$;
commit;

begin;
create table public.ly_n6_push_device(device_id uuid primary key references public.ly_auth_devices(id),account_id uuid not null references public.ly_auth_accounts(id),token text not null unique check(length(token) between 20 and 4096),active boolean not null default true,updated_at timestamptz not null default now());
alter table public.ly_n6_push_device enable row level security;alter table public.ly_n6_push_device force row level security;revoke all on public.ly_n6_push_device from public,anon,authenticated;grant select,insert,update on public.ly_n6_push_device to service_role;
create function public.ly_n6_push_registration(p_actor uuid,p_org uuid,p_device uuid,p_token text,p_enable boolean) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $f$
begin
 if not public.ly_n6_account(p_actor,p_org,p_device) or p_enable is null then return false;end if;
 if not p_enable then update public.ly_n6_push_device set active=false,updated_at=now() where device_id=p_device and account_id=p_actor;return true;end if;
 if p_token is null or length(p_token) not between 20 and 4096 or p_token ~ '[[:space:]]' then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended(p_token,0));
 if exists(select 1 from public.ly_n6_push_device where token=p_token and device_id<>p_device and account_id<>p_actor and active) then return false;end if;
 update public.ly_n6_push_device set active=false,token='revoked-'||device_id::text,updated_at=now() where token=p_token and device_id<>p_device;
 insert into public.ly_n6_push_device(device_id,account_id,token) values(p_device,p_actor,p_token) on conflict(device_id) do update set token=excluded.token,active=true,updated_at=now() where ly_n6_push_device.account_id=p_actor;return found;
end $f$;
create function public.ly_n6_push_targets(p_attempt uuid) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $f$
 select coalesce(jsonb_agg(jsonb_build_object('device_id',x.device_id,'token',x.token)),'[]'::jsonb) from public.ly_n6_delivery d join public.ly_n6_push_device x on x.account_id=d.account_id and x.active join public.ly_auth_devices a on a.id=x.device_id and a.account_id=x.account_id and not a.revoked where d.attempt_id=p_attempt and d.state='dispatching' and public.ly_n6_delivery_authorize(p_attempt)
$f$;
create function public.ly_n6_push_invalid(p_device uuid,p_token text) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $f$
begin update public.ly_n6_push_device set active=false,updated_at=now() where device_id=p_device and token=p_token;return found;end $f$;
revoke all on function public.ly_n6_push_registration(uuid,uuid,uuid,text,boolean),public.ly_n6_push_targets(uuid),public.ly_n6_push_invalid(uuid,text) from public,anon,authenticated;
grant execute on function public.ly_n6_push_registration(uuid,uuid,uuid,text,boolean),public.ly_n6_push_targets(uuid),public.ly_n6_push_invalid(uuid,text) to service_role;
commit;

begin;
-- Inventory of the owner's own gateways and support calls, without exposing stored credentials.
create function public.ly_n6_lists(p_actor uuid,p_org uuid,p_device uuid,p_op text,p jsonb) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare result jsonb;role text;
begin
 if not public.ly_n6_account(p_actor,p_org,p_device) or jsonb_typeof(p) is distinct from 'object' then return null;end if;
 select role_code into role from public.ly_auth_accounts where id=p_actor;
 if p_op='n6_gateway_list' and role='owner' then
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'site_id',site_id,'label',label,'active',active,'last_seen_at',last_seen_at) order by created_at),'[]'::jsonb) into result from public.ly_n6_gateway where org_id=p_org;
 elsif p_op='n6_camera_pending' and role='owner' then
 select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'site_id',l.site_id,'camera_id',l.camera_id,'state',l.state) order by l.created_at),'[]'::jsonb) into result from public.ly_n5_camera_link l where l.org_id=p_org and l.state<>'revoked' and not exists(select 1 from public.ly_n6_camera c where c.link_id=l.id);
 elsif p_op='n6_call_list' then
 select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into result from (select c.id,c.state,c.requested_at,c.ticket_id from public.ly_n6_support_call c join public.ly_n6_ticket t on t.id=c.ticket_id where c.ticket_id=(p->>'ticket_id')::uuid and (c.requester=p_actor or c.agent=p_actor and t.assigned_to=p_actor and public.ly_n6_operator(p_actor)) and (c.state='connected' or c.state in ('requested','accepted') and c.requested_at>=now()-interval '10 minutes') order by c.requested_at desc limit 1)x;
 elsif p_op='n6_camera_events' then
 if not public.ly_n6_video_access(p_actor,(p->>'link_id')::uuid) then return null;end if;
 select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into result from (select id,kind,occurred_at from public.ly_n6_camera_event where link_id=(p->>'link_id')::uuid order by occurred_at desc limit 100)x;
 else return null;end if;return jsonb_build_object('rows',result);
exception when data_exception then return null;
end $f$;
revoke all on function public.ly_n6_lists(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;grant execute on function public.ly_n6_lists(uuid,uuid,uuid,text,jsonb) to service_role;
commit;

begin;
-- Scoped relay credentials, recordings and WebRTC signalling. No donor tables or public buckets.
create function public.ly_n6_publish_authorize(p_gateway uuid,p_secret text,p_link uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $f$
 select exists(select 1 from public.ly_n6_gateway g join public.ly_n6_camera c on c.gateway_id=g.id join public.ly_n5_camera_link l on l.id=c.link_id and l.org_id=g.org_id and l.site_id=g.site_id join public.ly_auth_sites s on s.id=g.site_id and s.org_id=g.org_id and s.active where g.id=p_gateway and g.active and g.secret_hash=sha256(convert_to(p_secret,'UTF8')) and c.link_id=p_link and c.privacy_approved and l.state<>'revoked' and public.ly_bill_active(g.org_id) and g.last_seen_at>=now()-interval '2 minutes')
$f$;

create function public.ly_n6_recording_upload_authorize(p_gateway uuid,p_secret text,p_recording uuid,p_sha text) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $f$
 select exists(select 1 from public.ly_n6_recording r where r.id=p_recording and r.sha256=p_sha and public.ly_n6_publish_authorize(p_gateway,p_secret,r.link_id))
$f$;
create function public.ly_n6_recording_stored(p_gateway uuid,p_secret text,p_recording uuid,p_sha text) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $f$
begin
 if not public.ly_n6_recording_upload_authorize(p_gateway,p_secret,p_recording,p_sha) then return false;end if;
 update public.ly_n6_recording set stored_at=coalesce(stored_at,now()) where id=p_recording and sha256=p_sha;return found;
end $f$;
create function public.ly_n6_replay_authorize(p_token text,p_recording uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $f$
 select exists(select 1 from public.ly_n6_recording r where r.id=p_recording and r.stored_at is not null and public.ly_n6_media_authorize(p_token,r.link_id,'replay'))
$f$;
create function public.ly_n6_replay_available(p_actor uuid,p_org uuid,p_device uuid,p_link uuid,p_recording uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $f$
 select public.ly_n6_account(p_actor,p_org,p_device) and public.ly_n6_video_access(p_actor,p_link) and exists(select 1 from public.ly_n6_recording r where r.id=p_recording and r.link_id=p_link and r.stored_at is not null)
$f$;
-- Signalling messages are private to the two participants and expire with the call.
create table public.ly_n6_rtc_signal(id bigint generated always as identity primary key,call_id uuid not null references public.ly_n6_support_call(id),sender uuid not null references public.ly_auth_accounts(id),kind text not null check(kind in ('ready','offer','answer','candidate','share_started','share_stopped')),payload jsonb not null,created_at timestamptz not null default now());
create index ly_n6_rtc_signal_call_idx on public.ly_n6_rtc_signal(call_id,id);
create table public.ly_n6_rtc_presence(call_id uuid not null references public.ly_n6_support_call(id),account_id uuid not null references public.ly_auth_accounts(id),last_seen timestamptz not null default now(),connected boolean not null default false,primary key(call_id,account_id));
create function public.ly_n6_rtc(p_actor uuid,p_org uuid,p_device uuid,p_op text,p jsonb) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare c public.ly_n6_support_call;t public.ly_n6_ticket;k text;other uuid;result jsonb;cursor_id bigint;connected_now boolean;
begin
 if not public.ly_n6_account(p_actor,p_org,p_device) or jsonb_typeof(p) is distinct from 'object' then return null;end if;
 select * into c from public.ly_n6_support_call where id=(p->>'call_id')::uuid for update;if not found or c.state not in ('accepted','connected') then return null;end if;
 select * into t from public.ly_n6_ticket where id=c.ticket_id and assigned_to=c.agent and state not in ('closed','resolved');if not found or not public.ly_n6_operator(c.agent) or not exists(select 1 from public.ly_auth_accounts where id=c.requester and active and not reset_pending) or p_actor not in (c.requester,c.agent) then return null;end if;
 if c.state='accepted' and c.requested_at<now()-interval '10 minutes' then return null;end if;
 other:=case when p_actor=c.agent then c.requester else c.agent end;
 if p_op='n6_rtc_signal' then
 k:=p->>'kind';if k is null or k not in ('ready','offer','answer','candidate','share_started','share_stopped') or length(coalesce(p->'payload','{}'::jsonb)::text)>60000 then return null;end if;
 if (k='offer' and p_actor<>c.agent) or (k='answer' and p_actor<>c.requester) or (k in ('share_started','share_stopped') and p_actor<>c.requester) then return null;end if;
 if k in ('offer','answer') and (jsonb_typeof(p->'payload'->'sdp') is distinct from 'string' or length(p->'payload'->>'sdp') not between 1 and 55000) then return null;end if;
 if k='candidate' and (jsonb_typeof(p->'payload'->'candidate') is distinct from 'object' or length((p->'payload'->'candidate')::text)>10000) then return null;end if;
 if k='share_started' and not exists(select 1 from public.ly_n6_support_share where call_id=c.id and requester=p_actor and stopped_at is null) then return null;end if;
 if (select count(*) from public.ly_n6_rtc_signal where call_id=c.id and sender=p_actor and created_at>=now()-interval '1 minute')>=300 then return null;end if;
 insert into public.ly_n6_rtc_signal(call_id,sender,kind,payload) values(c.id,p_actor,k,coalesce(p->'payload','{}'::jsonb));return jsonb_build_object('accepted',true);
 elsif p_op='n6_rtc_poll' then
 cursor_id:=greatest(0,coalesce((p->>'after')::bigint,0));
 select coalesce(jsonb_agg(to_jsonb(x) order by x.id),'[]'::jsonb) into result from (select id,kind,payload from public.ly_n6_rtc_signal where call_id=c.id and sender=other and id>cursor_id and created_at>=now()-interval '15 minutes' order by id limit 100)x;
 return jsonb_build_object('rows',result,'state',c.state,'screen_share',exists(select 1 from public.ly_n6_support_share where call_id=c.id and stopped_at is null));
 elsif p_op='n6_rtc_presence' then
 connected_now:=coalesce((p->>'connected')::boolean,false);
 insert into public.ly_n6_rtc_presence(call_id,account_id,connected) values(c.id,p_actor,connected_now) on conflict(call_id,account_id) do update set last_seen=now(),connected=excluded.connected;
 -- Both authenticated endpoints must report their own RTC connection. This is peer confirmation, not independent network attestation.
 if c.state='accepted' and (select count(*) from public.ly_n6_rtc_presence where call_id=c.id and connected and last_seen>=now()-interval '45 seconds')=2 then update public.ly_n6_support_call set state='connected',connected_at=now() where id=c.id;c.state:='connected';end if;
 return jsonb_build_object('state',c.state);
 elsif p_op='n6_rtc_ice' then return jsonb_build_object('allowed',true);
 end if;return null;
exception when data_exception or check_violation or not_null_violation then return null;
end $f$;
create function public.ly_n6_rtc_cleanup() returns integer language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare n integer;
begin
 update public.ly_n6_support_call c set state='expired',ended_at=now() where c.state in ('accepted','connected') and (c.state='accepted' and c.requested_at<now()-interval '10 minutes' or c.state='connected' and (select count(*) from public.ly_n6_rtc_presence p where p.call_id=c.id and p.last_seen>=now()-interval '90 seconds')<2);
 get diagnostics n=row_count;
 update public.ly_n6_support_share s set stopped_at=now() from public.ly_n6_support_call c where c.id=s.call_id and c.state not in ('accepted','connected') and s.stopped_at is null;
 delete from public.ly_n6_rtc_signal where created_at<now()-interval '15 minutes';
 return n;
end $f$;
do $f$ declare t text;f record;begin
 foreach t in array array['ly_n6_rtc_signal','ly_n6_rtc_presence'] loop execute format('alter table public.%I enable row level security',t);execute format('alter table public.%I force row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select,insert,update,delete on public.%I to service_role',t);end loop;
 for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and left(p.proname,6)='ly_n6_' loop execute format('revoke all on function %s from public,anon,authenticated',f.sig);execute format('grant execute on function %s to service_role',f.sig);end loop;
end $f$;
grant usage,select on sequence public.ly_n6_rtc_signal_id_seq to service_role;
commit;

begin;
-- Additional authoritative domain events, covering the remaining local sources.
create function public.ly_n6_additional_event() returns trigger language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare j jsonb:=to_jsonb(new);oldj jsonb;org uuid;obj uuid;lease uuid;site uuid;membership uuid;subject uuid;kind text;cap text;scopes text[];mission uuid;
begin
 if current_setting('loyable.business_restore',true)='on' then return new;end if;
 if TG_OP='UPDATE' then oldj:=to_jsonb(old);if oldj=j then return new;end if;end if;
 org:=nullif(j->>'org_id','')::uuid;obj:=nullif(j->>'id','')::uuid;
 case TG_TABLE_NAME
 when 'ly_property_mail_attempt' then
 if j->>'phase' not in ('retry','unknown') or TG_OP='UPDATE' and j->>'phase'=oldj->>'phase' and j->>'attempts'=oldj->>'attempts' then return new;end if;
 obj:=(j->>'job_id')::uuid;select m.org_id,d.lease_id into org,lease from public.ly_property_mail_job m join public.ly_property_due d on d.id=m.due_id where m.id=obj;
 kind:='mail.failed';cap:='reminder';scopes:=array['owner','manager'];
 when 'ly_property_lease_renewal' then obj:=(j->>'next_id')::uuid;lease:=obj;select org_id into org from public.ly_property_lease where id=lease;kind:='lease.changed';cap:='lease';scopes:=array['owner','manager','tenant'];
 when 'ly_property_lease_close' then lease:=(j->>'lease_id')::uuid;obj:=lease;select org_id into org from public.ly_property_lease where id=lease;kind:='lease.changed';cap:='lease';scopes:=array['owner','manager','tenant'];
 when 'ly_property_lease_notice' then lease:=(j->>'lease_id')::uuid;kind:='lease.changed';cap:='lease';scopes:=array['owner','manager','tenant'];
 when 'ly_property_advance_refund' then select a.lease_id into lease from public.ly_property_advance a where a.id=(j->>'advance_id')::uuid and a.org_id=org;kind:='advance.changed';cap:='payment';scopes:=array['owner','manager','tenant'];
 when 'ly_property_advance_allocation' then obj:=(j->>'payment_id')::uuid;select a.org_id,a.lease_id into org,lease from public.ly_property_advance a where a.id=(j->>'advance_id')::uuid;kind:='advance.changed';cap:='payment';scopes:=array['owner','manager','tenant'];
 when 'ly_n5_quote' then if TG_OP='UPDATE' and oldj->>'state'=j->>'state' then return new;end if;mission:=(j->>'mission_id')::uuid;kind:='maintenance.quote_review';cap:='supervision';scopes:=array['owner','manager'];
 when 'ly_n5_mission' then if TG_OP='UPDATE' and oldj->>'state'=j->>'state' or j->>'state' not in ('accepted','refused','completed') then return new;end if;mission:=obj;kind:='mission.remote_status';cap:='supervision';scopes:=array['owner','manager'];
 when 'ly_n5_message' then
 if nullif(j->>'actor','') is not null or j->>'state' not in ('server_received','delivered','read') then return new;end if;
 select c.mission_id into mission from public.ly_n5_conversation c where c.id=(j->>'conversation_id')::uuid and c.active;kind:='message.received';cap:='supervision';scopes:=array['owner','manager'];
 when 'ly_auth_audit' then subject:=(j->>'target_id')::uuid;select org_id into org from public.ly_auth_accounts where id=subject;kind:='account.security';scopes:=array['owner','self'];
 when 'ly_manager_grant' then subject:=(j->>'account_id')::uuid;obj:=subject;kind:='account.security';scopes:=array['owner','self'];site:=(j->>'site_id')::uuid;
 when 'ly_n5_camera_grant' then
 if TG_OP='UPDATE' and oldj->>'active'=j->>'active' then return new;end if;obj:=(j->>'link_id')::uuid;subject:=(j->>'account_id')::uuid;select org_id,site_id into org,site from public.ly_n5_camera_link where id=obj;kind:='camera.access';scopes:=array['owner','self'];
 when 'ly_n5_listing' then
 if j->>'partner'='true' or (TG_OP='UPDATE' and oldj->>'state'=j->>'state') then return new;end if;subject:=(j->>'actor')::uuid;kind:='publication.review';scopes:=array['self'];
 else return new;end case;
 if mission is not null then select m.org_id,r.lease_id into org,lease from public.ly_n5_mission m join public.ly_n5_maintenance_request r on r.id=m.request_id and r.org_id=m.org_id where m.id=mission;end if;
 if lease is not null then select l.membership_id,u.site_id into membership,site from public.ly_property_lease l join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where l.id=lease and l.org_id=org;end if;
 if obj is not null and org is not null and kind is not null then perform public.ly_n6_emit(gen_random_uuid(),org,kind,obj,site,subject,membership,cap,scopes);end if;return new;
end $f$;
do $f$ declare t text;begin
 foreach t in array array['ly_property_lease_renewal','ly_property_lease_close','ly_property_lease_notice','ly_property_advance_refund','ly_property_advance_allocation','ly_auth_audit','ly_n5_message'] loop execute format('create trigger ly_n6_additional_notify after insert on public.%I for each row execute function public.ly_n6_additional_event()',t);end loop;
 foreach t in array array['ly_property_mail_attempt','ly_n5_quote','ly_n5_mission','ly_manager_grant','ly_n5_camera_grant','ly_n5_listing'] loop execute format('create trigger ly_n6_additional_notify after insert or update on public.%I for each row execute function public.ly_n6_additional_event()',t);end loop;
end $f$;
create function public.ly_n6_schedule_lease() returns integer language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare x record;event_id uuid;n integer:=0;
begin
 for x in select r.id,r.org_id,r.lease_id,r.remind_on,l.membership_id,u.site_id from public.ly_property_renewal_reminder r join public.ly_property_lease l on l.id=r.lease_id and l.org_id=r.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where r.remind_on<=(now() at time zone 'Africa/Douala')::date and l.ends_on>=(now() at time zone 'Africa/Douala')::date and not exists(select 1 from public.ly_property_lease_close z where z.lease_id=l.id) and not exists(select 1 from public.ly_property_lease_renewal z where z.previous_id=l.id)
 loop event_id:=md5('ly-lease:'||x.id::text)::uuid;if not exists(select 1 from public.ly_n6_event where id=event_id) then perform public.ly_n6_emit(event_id,x.org_id,'lease.expiring',x.lease_id,x.site_id,null,x.membership_id,'lease',array['owner','manager','tenant']);n:=n+1;end if;end loop;return n;
end $f$;
-- Signed external integration queue. A local ticket/mission is never marked remotely accepted without an acknowledged transport.
create table public.ly_n6_external_outbox(
 id uuid primary key default gen_random_uuid(),destination text not null check(destination in ('naxa_support','naxa_services')),kind text not null check(kind in ('ticket','ticket_reply','ticket_state','provider_message','quote_decision','provider_message_read')),object_id uuid not null,event_id uuid not null,payload jsonb not null,
 state text not null default 'queued' check(state in ('queued','dispatching','acknowledged','failed','unknown')),remote_ref text,created_at timestamptz not null default clock_timestamp(),changed_at timestamptz not null default now(),unique(destination,kind,event_id)
);
create function public.ly_n6_external_event() returns trigger language plpgsql security invoker set search_path=pg_catalog,public as $f$
begin
 if current_setting('loyable.business_restore',true)='on' then return new;end if;
 if TG_TABLE_NAME='ly_n6_ticket' then
 if TG_OP='INSERT' then insert into public.ly_n6_external_outbox(destination,kind,object_id,event_id,payload) values('naxa_support','ticket',new.id,new.id,jsonb_build_object('app','loyable','ticket_id',new.id,'requester_id',new.requester,'org_id',new.org_id,'category',new.category,'subject',new.subject)) on conflict do nothing;
 elsif old.state<>new.state and new.state='closed' then insert into public.ly_n6_external_outbox(destination,kind,object_id,event_id,payload) values('naxa_support','ticket_state',new.id,gen_random_uuid(),jsonb_build_object('app','loyable','ticket_id',new.id,'state',new.state));end if;
 elsif TG_TABLE_NAME='ly_n6_ticket_message' then
 if not new.internal and exists(select 1 from public.ly_n6_ticket where id=new.ticket_id and requester=new.actor) then insert into public.ly_n6_external_outbox(destination,kind,object_id,event_id,payload) values('naxa_support','ticket_reply',new.ticket_id,new.id,jsonb_build_object('app','loyable','ticket_id',new.ticket_id,'message_id',new.id,'body',new.body)) on conflict do nothing;end if;
 elsif TG_TABLE_NAME='ly_n5_message_read' then
 insert into public.ly_n6_external_outbox(destination,kind,object_id,event_id,payload)
 select 'naxa_services','provider_message_read',c.id,msg.id,jsonb_build_object('app','loyable','conversation_id',c.id,'mission_id',m.id,'provider_id',m.provider_id,'message_id',msg.id)
 from public.ly_n5_conversation c join public.ly_n5_mission m on m.id=c.mission_id and m.provider_id=c.provider_id join public.ly_n5_message msg on msg.conversation_id=c.id and msg.actor is null
 where c.id=new.conversation_id and c.active and m.state='accepted' and msg.created_at<=new.read_at on conflict do nothing;
 elsif TG_TABLE_NAME='ly_n5_message' then
 if new.actor is not null and new.state='pending_transmission' then insert into public.ly_n6_external_outbox(destination,kind,object_id,event_id,payload) values('naxa_services','provider_message',new.conversation_id,new.id,jsonb_build_object('app','loyable','conversation_id',new.conversation_id,'mission_id',(select mission_id from public.ly_n5_conversation where id=new.conversation_id),'provider_id',(select provider_id from public.ly_n5_conversation where id=new.conversation_id),'message_id',new.id,'body',new.body)) on conflict do nothing;end if;
 end if;return new;
end $f$;
create trigger ly_n6_ticket_sync after insert or update on public.ly_n6_ticket for each row execute function public.ly_n6_external_event();
create trigger ly_n6_ticket_message_sync after insert on public.ly_n6_ticket_message for each row execute function public.ly_n6_external_event();
create trigger ly_n6_provider_message_sync after insert on public.ly_n5_message for each row execute function public.ly_n6_external_event();
create trigger ly_n6_provider_read_sync after insert or update on public.ly_n5_message_read for each row execute function public.ly_n6_external_event();
create function public.ly_n6_external_claim(p_destination text) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare x public.ly_n6_external_outbox;
begin
 update public.ly_n6_external_outbox set state='unknown',changed_at=now() where destination=p_destination and state='dispatching' and changed_at<now()-interval '10 minutes';
 select * into x from public.ly_n6_external_outbox o where o.destination=p_destination and o.state='queued' and (o.kind not in ('provider_message','provider_message_read') or exists(select 1 from public.ly_n5_conversation c join public.ly_n5_mission m on m.id=c.mission_id and m.provider_id=c.provider_id where c.id=o.object_id and c.active and m.state='accepted' and public.ly_bill_active(m.org_id))) and (o.kind<>'quote_decision' or exists(select 1 from public.ly_n5_mission m where m.id=o.object_id and m.state='accepted' and public.ly_bill_active(m.org_id))) and not exists(select 1 from public.ly_n6_external_outbox q where q.destination=o.destination and q.object_id=o.object_id and (q.created_at,q.id)<(o.created_at,o.id) and q.state in ('queued','dispatching','unknown')) order by o.created_at,o.id limit 1 for update skip locked;
 if not found then return null;end if;update public.ly_n6_external_outbox set state='dispatching',changed_at=now() where id=x.id;return jsonb_build_object('id',x.id,'kind',x.kind,'payload',x.payload);
end $f$;
create function public.ly_n6_external_finish(p_id uuid,p_state text,p_ref text) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare x public.ly_n6_external_outbox;
begin
 if p_state not in ('acknowledged','failed','unknown') or p_state is null or p_state='acknowledged' and (p_ref is null or length(p_ref) not between 1 and 250) then return false;end if;
 update public.ly_n6_external_outbox set state=p_state,remote_ref=case when p_state='acknowledged' then p_ref end,changed_at=now() where id=p_id and state='dispatching' returning * into x;if not found then return false;end if;
 if p_state='acknowledged' and x.kind='ticket' then update public.ly_n6_ticket set central_ref=p_ref,central_state='open' where id=x.object_id and central_ref is null;end if;
 if p_state='acknowledged' and x.kind='provider_message' then update public.ly_n5_message set state='server_received' where id=x.event_id and conversation_id=x.object_id and state='pending_transmission';end if;return true;
end $f$;
alter table public.ly_n6_external_outbox enable row level security;alter table public.ly_n6_external_outbox force row level security;revoke all on public.ly_n6_external_outbox from public,anon,authenticated;grant select,insert,update on public.ly_n6_external_outbox to service_role;
do $f$ declare f record;begin for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and left(p.proname,6)='ly_n6_' loop execute format('revoke all on function %s from public,anon,authenticated',f.sig);execute format('grant execute on function %s to service_role',f.sig);end loop;end $f$;
commit;

begin;
-- Explicit remote receipts, never a client assertion. Existing local data stays private.
create table public.ly_n6_remote_event(id uuid primary key,source text not null check(source in ('naxa_support','naxa_services')),payload jsonb not null,received_at timestamptz not null default now());
create function public.ly_n6_quote_total(p jsonb) returns bigint language plpgsql immutable security invoker set search_path=pg_catalog,public as $f$
declare x jsonb; qty bigint; price bigint; total numeric:=0;
begin
 if jsonb_typeof(p->'lines') is distinct from 'array' or jsonb_array_length(p->'lines') not between 1 and 100 or coalesce(length(trim(p->>'diagnosis')),0) not between 3 and 2000 or coalesce(length(trim(p->>'scope')),0) not between 3 and 2000 or coalesce(length(trim(p->>'duration')),0) not between 1 and 160 or coalesce(length(p->>'warranty'),0)>500 then return null;end if;
 for x in select value from jsonb_array_elements(p->'lines') loop
  if jsonb_typeof(x) is distinct from 'object' or coalesce(x->>'category','') not in ('labor','parts','consumables','travel') or coalesce(length(trim(x->>'label')),0) not between 1 and 160 or jsonb_typeof(x->'quantity') is distinct from 'number' or jsonb_typeof(x->'unit_price') is distinct from 'number' or coalesce(x->>'quantity','') !~ '^[0-9]{1,6}$' or coalesce(x->>'unit_price','') !~ '^[0-9]{1,10}$' then return null;end if;
  qty:=(x->>'quantity')::bigint;price:=(x->>'unit_price')::bigint;
  if qty<1 or price<0 or price>1000000000 then return null;end if;
  total:=total+qty::numeric*price;if total>1000000000 then return null;end if;
 end loop;
 if total<1 then return null;end if;return total::bigint;
exception when data_exception then return null;
end $f$;
create function public.ly_n6_remote_receive(p_source text,p_event uuid,p jsonb) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare t public.ly_n6_ticket;m public.ly_n5_mission;c public.ly_n5_conversation;k text;remote text;provider uuid;next_state text;v integer;parent uuid;last_quote public.ly_n5_quote;total bigint;
begin
 if p_source not in ('naxa_support','naxa_services') or jsonb_typeof(p) is distinct from 'object' or p->>'app' is distinct from 'loyable' then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended(p_event::text,0));
 if exists(select 1 from public.ly_n6_remote_event where id=p_event) then return exists(select 1 from public.ly_n6_remote_event where id=p_event and source=p_source and payload=p);end if;
 k:=p->>'kind';remote:=p->>'remote_ref';if remote is null or length(remote) not between 1 and 250 then return false;end if;
 if p_source='naxa_support' then
 select * into t from public.ly_n6_ticket where id=(p->>'ticket_id')::uuid and central_ref=remote for update;if not found then return false;end if;
 if k='support_reply' then
 if p->>'internal' is distinct from 'false' or t.state='closed' or p->>'body' is null or length(trim(p->>'body')) not between 1 and 2000 then return false;end if;
 insert into public.ly_n6_central_message(id,ticket_id,body) values(p_event,t.id,trim(p->>'body'));
 update public.ly_n6_ticket set central_state='waiting_customer',updated_at=now() where id=t.id;
 perform public.ly_n6_emit(p_event,t.org_id,'support.reply',t.id,null,null,null,null,array['ticket_owner']);
 elsif k='support_state' then
 next_state:=p->>'state';if next_state not in ('open','assigned','waiting_customer','resolved','closed') or next_state is null then return false;end if;
 if t.central_state='closed' and next_state<>'closed' then return false;end if;
 update public.ly_n6_ticket set central_state=next_state,updated_at=now() where id=t.id;
 perform public.ly_n6_emit(p_event,t.org_id,'support.status',t.id,null,null,null,null,array['ticket_owner']);
 else return false;end if;
 else
 select x.* into m from public.ly_n5_mission x where x.id=(p->>'mission_id')::uuid and exists(select 1 from public.ly_n6_mission_outbox o where o.mission_id=x.id and o.state='acknowledged' and o.remote_ref=remote and o.kind in ('invite','publish')) for update;
 if not found or m.state in ('withdrawn','refused','completed') or not public.ly_bill_active(m.org_id) then return false;end if;
 provider:=nullif(p->>'provider_id','')::uuid;
 if provider is null or not exists(select 1 from public.ly_n5_provider v where v.id=provider and v.active and v.category=m.category and lower(v.city)=lower(m.city)) or m.provider_id is not null and m.provider_id<>provider then return false;end if;
 if k='mission_state' then
 next_state:=p->>'state';
 if not ((m.state='acknowledged' and next_state in ('accepted','refused')) or (m.state='accepted' and next_state='completed')) then return false;end if;
 if next_state='completed' and not exists(select 1 from public.ly_n5_quote q join public.ly_n6_external_outbox o on o.object_id=m.id and o.kind='quote_decision' and o.state='acknowledged' and o.payload->>'quote_id'=q.id::text and o.payload->>'decision'='approved' where q.mission_id=m.id and q.version=(select max(version) from public.ly_n5_quote where mission_id=m.id) and q.state='approved') then return false;end if;
 update public.ly_n5_mission set state=next_state,provider_id=provider where id=m.id;
 if next_state='accepted' then insert into public.ly_n5_conversation(id,mission_id,provider_id,active,authorized_at) select md5('loyable:conversation:'||m.id::text||':'||provider::text)::uuid,m.id,provider,true,now() where not exists(select 1 from public.ly_n5_conversation where mission_id=m.id and provider_id=provider);end if;
 if next_state='completed' then update public.ly_n5_conversation set active=false where mission_id=m.id;update public.ly_n5_maintenance_request set state='work_completed' where id=m.request_id and org_id=m.org_id and state not in ('closed','awaiting_landlord_reactivation') and not exists(select 1 from public.ly_n5_mission other where other.request_id=m.request_id and other.id<>m.id and other.state not in ('draft','withdrawn','refused','completed'));end if;
 elsif k='provider_quote' then
 -- New external quotes must be itemized. Legacy local fixtures remain readable, never upgraded by inference.
 if m.state<>'accepted' or coalesce(p->>'version','') !~ '^[0-9]{1,6}$' or (p->>'valid_until')::timestamptz<=now() then return false;end if;
 v:=(p->>'version')::integer;parent:=nullif(p->>'parent_id','')::uuid;total:=public.ly_n6_quote_total(p->'detail');
 if total is null or total is distinct from (p->>'amount')::bigint then return false;end if;
 select * into last_quote from public.ly_n5_quote where mission_id=m.id and version is not null order by version desc limit 1 for update;
 if not found then if v<>1 or parent is not null then return false;end if;
 else
  if v<>last_quote.version+1 or parent is distinct from last_quote.id or last_quote.state not in ('approved','revision_requested','declined') then return false;end if;
 end if;
 insert into public.ly_n5_quote(id,mission_id,amount,state,valid_until,received_at,version,parent_id,detail) values(p_event,m.id,total,'submitted',(p->>'valid_until')::timestamptz,now(),v,parent,p->'detail');
 elsif k='provider_message' then
 if m.state<>'accepted' or length(trim(p->>'body')) not between 1 and 2000 then return false;end if;
 select * into c from public.ly_n5_conversation where mission_id=m.id and provider_id=provider and active and id=(p->>'conversation_id')::uuid;if not found then return false;end if;
 insert into public.ly_n5_message(id,conversation_id,actor,body,state) values(p_event,c.id,null,trim(p->>'body'),'server_received');
 elsif k='message_delivery' then
 if m.state<>'accepted' or p->>'state' not in ('delivered','read') then return false;end if;
 update public.ly_n5_message msg set state=p->>'state' from public.ly_n5_conversation conv where msg.id=(p->>'message_id')::uuid and msg.actor is not null and msg.conversation_id=conv.id and conv.mission_id=m.id and conv.provider_id=provider and conv.active and (msg.state='server_received' or msg.state='delivered' and p->>'state'='read');if not found then return false;end if;
 else return false;end if;
 end if;
 insert into public.ly_n6_remote_event(id,source,payload) values(p_event,p_source,p);return true;
exception when data_exception or check_violation or not_null_violation or unique_violation or foreign_key_violation then return false;
end $f$;
alter table public.ly_n6_remote_event enable row level security;alter table public.ly_n6_remote_event force row level security;revoke all on public.ly_n6_remote_event from public,anon,authenticated;grant select,insert on public.ly_n6_remote_event to service_role;
alter table public.ly_n6_central_message enable row level security;alter table public.ly_n6_central_message force row level security;revoke all on public.ly_n6_central_message from public,anon,authenticated;grant select,insert on public.ly_n6_central_message to service_role;
revoke all on function public.ly_n6_remote_receive(text,uuid,jsonb),public.ly_n6_quote_total(jsonb) from public,anon,authenticated;grant execute on function public.ly_n6_remote_receive(text,uuid,jsonb),public.ly_n6_quote_total(jsonb) to service_role;
commit;

-- CAP-27: immutable local maintenance follow-up, not a remote provider acknowledgement.
begin;
create table public.ly_n6_maintenance_followup(
 id uuid primary key,request_id uuid not null references public.ly_n5_maintenance_request(id),actor uuid not null references public.ly_auth_accounts(id),
 kind text not null check(kind in ('clarification_request','clarification_reply','internal_note','visit','visit_cancel','tenant_report','work_step','proof_before','proof_during','proof_after')),
 body text not null check(length(trim(body)) between 3 and 2000),starts_at timestamptz,ends_at timestamptz,
 input jsonb not null,created_at timestamptz not null default clock_timestamp(),
 check((kind='visit' and starts_at is not null and ends_at is not null and ends_at>starts_at) or (kind<>'visit' and starts_at is null and ends_at is null))
);
create index ly_n6_maintenance_followup_request_idx on public.ly_n6_maintenance_followup(request_id,created_at,id);
alter table public.ly_n6_maintenance_followup enable row level security;
alter table public.ly_n6_maintenance_followup force row level security;
revoke all on public.ly_n6_maintenance_followup from public,anon,authenticated;
grant select,insert on public.ly_n6_maintenance_followup to service_role;
create function public.ly_n6_maintenance_followup(p_actor uuid,p_org uuid,p_device uuid,p_op text,p jsonb) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare q record; role text; req uuid; eid uuid; k text; note text; start_time timestamptz; end_time timestamptz; old public.ly_n6_maintenance_followup; latest public.ly_n6_maintenance_followup; rows jsonb; offst integer; today date:=(now() at time zone 'Africa/Douala')::date;
begin
 if not public.ly_n6_account(p_actor,p_org,p_device) or jsonb_typeof(p) is distinct from 'object' then return null;end if;
 select role_code into role from public.ly_auth_accounts where id=p_actor;
 req:=(p->>'request_id')::uuid;
 select m.id,m.org_id,m.tenant_id,m.state,m.assignee_id,l.membership_id,l.starts_on,l.ends_on,u.site_id into q
 from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id
 join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active
 join public.ly_auth_orgs o on o.id=m.org_id and o.active where m.id=req for update of m;
 if not found then return null;end if;
 if public.ly_bill_free_enrolled(q.org_id) then return null;end if;
 if role='tenant' then
  if q.tenant_id<>p_actor or not exists(select 1 from public.ly_auth_personal_tenants t where t.account_id=p_actor and t.personal_org_id=p_org)
  or not exists(select 1 from public.ly_auth_tenant_memberships m where m.id=q.membership_id and m.tenant_id=p_actor and m.landlord_org_id=q.org_id and m.site_id=q.site_id and m.state='active') then return null;end if;
 elsif role in ('owner','manager','concierge') then
  if q.org_id<>p_org or not public.ly_bill_active(p_org) or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,q.site_id,'supervision',p_op<>'n6_maintenance_history')
   or role='concierge' and (q.assignee_id is distinct from p_actor or not exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=q.site_id)) then return null;end if;
 else return null;end if;
 if p_op='n6_maintenance_history' then
  offst:=coalesce((p->>'offset')::integer,0);if offst not between 0 and 10000 then return null;end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id),'[]'::jsonb) into rows from
   (select id,kind,body,starts_at,ends_at,created_at,case when role<>'tenant' then input->>'attachment_id' end as attachment_id from public.ly_n6_maintenance_followup f where f.request_id=req and (role<>'tenant' or f.kind not in ('internal_note','work_step','proof_before','proof_during','proof_after')) order by created_at desc,id limit 100 offset offst) x;
  return jsonb_build_object('rows',rows,'state',q.state);
 end if;
 if p_op<>'n6_maintenance_followup_add' or p->'confirmed' is distinct from 'true'::jsonb then return null;end if;
 k:=p->>'kind';eid:=(p->>'event_id')::uuid;note:=trim(p->>'body');
 if eid is null or k is null or note is null or length(note) not between 3 and 2000 then return null;end if;
 if role='tenant' then
  if k<>'clarification_reply' or today not between q.starts_on and q.ends_on or exists(select 1 from public.ly_property_lease_close c join public.ly_n5_maintenance_request m on m.lease_id=c.lease_id where m.id=req) then return null;end if;
 elsif role='concierge' and k not in ('clarification_request','internal_note','work_step','proof_before','proof_during','proof_after') then return null;
 elsif role='manager' and k='tenant_report' then return null;end if;
 if role<>'tenant' and k not in ('clarification_request','internal_note','visit','visit_cancel','tenant_report','work_step','proof_before','proof_during','proof_after') then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-maintenance-followup:'||eid::text,0));
 select * into old from public.ly_n6_maintenance_followup where id=eid;
 if found then
  if old.actor<>p_actor or old.request_id<>req or old.input<>p then return null;end if;
  return jsonb_build_object('id',eid,'kind',old.kind);
 end if;
 if k='tenant_report' then
  if role<>'owner' or q.state<>'closed' then return null;end if;
 elsif q.state='closed' then return null;
 elsif k='clarification_request' then
  if q.state<>'clarification_requested' then return null;end if;
 elsif k='clarification_reply' then
  if q.state<>'clarification_requested' then return null;end if;
 elsif k='work_step' then
  if q.state not in ('in_progress','rework_requested') then return null;end if;
 elsif k in ('proof_before','proof_during','proof_after') then
  if (k='proof_before' and q.state not in ('qualified','assigned','rework_requested')) or (k='proof_during' and q.state<>'in_progress') or (k='proof_after' and q.state not in ('in_progress','work_completed')) then return null;end if;
  if not exists(select 1 from public.ly_n6_media m where m.id=(p->>'attachment_id')::uuid and m.object_id=req and m.org_id=q.org_id and m.kind='maintenance_proof' and not m.withdrawn) then return null;end if;
 elsif k in ('visit','visit_cancel') then
  if q.state not in ('qualified','assigned','in_progress','rework_requested') then return null;end if;
  select * into latest from public.ly_n6_maintenance_followup where request_id=req and kind in ('visit','visit_cancel') order by created_at desc,id limit 1;
  if k='visit_cancel' then
   if not found or latest.kind<>'visit' then return null;end if;
  else
   start_time:=(p->>'starts_at')::timestamptz;end_time:=(p->>'ends_at')::timestamptz;
   if start_time is null or end_time is null or start_time<now() or end_time<=start_time then return null;end if;
   if found and latest.kind='visit' and latest.ends_at>now() then return null;end if;
  end if;
 end if;
 insert into public.ly_n6_maintenance_followup(id,request_id,actor,kind,body,starts_at,ends_at,input) values(eid,req,p_actor,k,note,start_time,end_time,p);
 if k in ('clarification_request','visit','visit_cancel','tenant_report') then
  perform public.ly_n6_emit(eid,q.org_id,'maintenance.updated',req,q.site_id,q.assignee_id,q.membership_id,'supervision',array['tenant']);
 elsif k='clarification_reply' then
  perform public.ly_n6_emit(eid,q.org_id,'maintenance.updated',req,q.site_id,q.assignee_id,q.membership_id,'supervision',array['owner','manager','assigned']);
 end if;
 return jsonb_build_object('id',eid,'kind',k);
exception when data_exception or check_violation or not_null_violation or foreign_key_violation or unique_violation then return null;
end $f$;
revoke all on function public.ly_n6_maintenance_followup(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_n6_maintenance_followup(uuid,uuid,uuid,text,jsonb) to service_role;
commit;

-- CAP-27 quote review and quality: local decision distinct from remote delivery.
begin;
create function public.ly_n6_maintenance_review(p_actor uuid,p_org uuid,p_device uuid,p_op text,p jsonb) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare role text; req uuid; site uuid; q public.ly_n5_quote; m public.ly_n5_mission; st text; decision text; reason text; eid uuid; old public.ly_n5_app_event; rows jsonb; result jsonb; since date; until_date date;
begin
 if not public.ly_n6_account(p_actor,p_org,p_device) or not public.ly_bill_active(p_org) or jsonb_typeof(p) is distinct from 'object' then return null;end if;
 select role_code into role from public.ly_auth_accounts where id=p_actor;
 if role not in ('owner','manager') then return null;end if;
 req:=(p->>'request_id')::uuid;
 select u.site_id,r.state into site,st from public.ly_n5_maintenance_request r join public.ly_property_lease l on l.id=r.lease_id and l.org_id=r.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=r.org_id join public.ly_auth_sites x on x.id=u.site_id and x.org_id=u.org_id and x.active where r.id=req and r.org_id=p_org;
 if not found or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,site,'supervision',false) then return null;end if;
 if p_op='n6_maintenance_quote_list' then
  select coalesce(jsonb_agg(to_jsonb(x) order by x.received_at desc,x.id),'[]'::jsonb) into rows from (select q1.id,q1.mission_id,q1.version,q1.parent_id,q1.detail,q1.amount,q1.state,q1.valid_until,q1.received_at,(select o.state from public.ly_n6_external_outbox o where o.kind='quote_decision' and o.payload->>'quote_id'=q1.id::text order by o.created_at desc limit 1) as transmission from public.ly_n5_quote q1 join public.ly_n5_mission m1 on m1.id=q1.mission_id where m1.request_id=req and m1.org_id=p_org order by q1.received_at desc limit 100) x;
  return jsonb_build_object('rows',rows);
 elsif p_op='n6_maintenance_quality' then
  since:=coalesce((p->>'from')::date,(now() at time zone 'Africa/Douala')::date-30);until_date:=coalesce((p->>'to')::date,(now() at time zone 'Africa/Douala')::date);
  if since>until_date or until_date-since>366 then return null;end if;
  with scoped as (select r.id,r.state,r.created_at from public.ly_n5_maintenance_request r join public.ly_property_lease l on l.id=r.lease_id and l.org_id=r.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=r.org_id where r.org_id=p_org and u.site_id=site and (r.created_at at time zone 'Africa/Douala')::date between since and until_date),
  measures as (select x.*, (select min(e.created_at) from public.ly_n5_app_event e where e.org_id=p_org and e.operation='n5_maintenance_triage' and e.input->>'record_id'=x.id::text) as triaged,(select min(e.created_at) from public.ly_n5_app_event e where e.org_id=p_org and e.operation='n5_maintenance_close' and e.input->>'record_id'=x.id::text) as closed_at,exists(select 1 from public.ly_n5_app_event e where e.org_id=p_org and e.operation='n5_maintenance_rework' and e.input->>'record_id'=x.id::text) as reworked from scoped x)
  select jsonb_build_object('from',since,'to',until_date,'site_id',site,'requests',count(*),'closed',count(*) filter(where state='closed'),'open',count(*) filter(where state<>'closed'),'reworked',count(*) filter(where reworked),'triage_samples',count(triaged),'closure_samples',count(closed_at),'avg_triage_hours',round(avg(extract(epoch from (triaged-created_at))/3600),2),'avg_closure_hours',round(avg(extract(epoch from (closed_at-created_at))/3600),2)) into result from measures;
  return result;
 end if;
 if p_op<>'n6_maintenance_quote_decide' or role<>'owner' or p->'confirmed' is distinct from 'true'::jsonb then return null;end if;
 decision:=p->>'decision';reason:=trim(p->>'reason');eid:=(p->>'event_id')::uuid;
 if decision is null or decision not in ('approved','revision_requested','declined') or reason is null or length(reason) not between 3 and 500 or eid is null then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-quote-decision:'||eid::text,0));
 select * into old from public.ly_n5_app_event where id=eid;
 if found then if old.actor=p_actor and old.org_id=p_org and old.operation=p_op and old.input=p then return old.result;end if;return null;end if;
 select m1.* into m from public.ly_n5_mission m1 join public.ly_n5_quote q1 on q1.mission_id=m1.id where q1.id=(p->>'quote_id')::uuid and m1.request_id=req and m1.org_id=p_org and m1.state='accepted' for update of m1;
 if not found or st in ('received','awaiting_landlord_reactivation','closed') then return null;end if;
 select * into q from public.ly_n5_quote where id=(p->>'quote_id')::uuid and mission_id=m.id for update;
 if not found or q.version is null or q.version is distinct from (select max(version) from public.ly_n5_quote where mission_id=m.id) or q.state<>'submitted' or q.valid_until<=now() then return null;end if;
 update public.ly_n5_quote set state=decision where id=q.id;
 insert into public.ly_n6_external_outbox(destination,kind,object_id,event_id,payload) values('naxa_services','quote_decision',m.id,eid,jsonb_build_object('app','loyable','mission_id',m.id,'provider_id',m.provider_id,'quote_id',q.id,'version',q.version,'decision',decision,'reason',reason));
 result:=jsonb_build_object('id',q.id,'state',decision,'transmission','queued');
 insert into public.ly_n5_app_event values(eid,p_org,p_actor,p_op,p,result,now());return result;
exception when data_exception or check_violation or unique_violation or foreign_key_violation then return null;
end $f$;
revoke all on function public.ly_n6_maintenance_review(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_n6_maintenance_review(uuid,uuid,uuid,text,jsonb) to service_role;
commit;

-- CAP-24 proposal, private to the owning organization. The public endpoint returns only a receipt.
begin;
create table public.ly_n6_market_proposal(
 id uuid primary key,listing_id uuid not null references public.ly_n5_listing(id),org_id uuid not null references public.ly_auth_orgs(id),
 listing_revision integer not null,listing_title text not null,city text not null,neighborhood text not null,initial_rent bigint not null,caution bigint not null,initial_advance integer not null,
 full_name text not null check(length(trim(full_name)) between 2 and 120),age integer not null check(age between 18 and 120),profession text not null check(length(trim(profession)) between 1 and 120),occupants integer not null check(occupants between 1 and 100),rent bigint not null check(rent between 1 and 1000000000),advance_months integer not null check(advance_months between 1 and 120),
 whatsapp text not null check(whatsapp ~ '^\+[1-9][0-9]{7,14}$'),wait_hours integer not null check(wait_hours in (24,48,72)),created_at timestamptz not null default now(),expires_at timestamptz not null,
 state text not null default 'pending' check(state in ('pending','interested','declined','expired','unavailable')),decision_at timestamptz,decision_actor uuid references public.ly_auth_accounts(id)
);
create index ly_n6_market_proposal_org on public.ly_n6_market_proposal(org_id,created_at desc,id);
alter table public.ly_n6_market_proposal enable row level security;
alter table public.ly_n6_market_proposal force row level security;
revoke all on public.ly_n6_market_proposal from public,anon,authenticated;
grant select,insert,update on public.ly_n6_market_proposal to service_role;
create function public.ly_n6_market_submit(p jsonb) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare l public.ly_n5_listing; v public.ly_n6_market_proposal; eid uuid; hours integer; phone text; st uuid;
begin
 if jsonb_typeof(p) is distinct from 'object' or p->'consent' is distinct from 'true'::jsonb then return null;end if;
 eid:=(p->>'event_id')::uuid;hours:=(p->>'wait_hours')::integer;phone:=p->>'whatsapp';
 if eid is null or hours is null or hours not in (24,48,72) or phone is null or phone !~ '^\+[1-9][0-9]{7,14}$' then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('ly-proposal:'||eid::text,0));
 select * into l from public.ly_n5_listing where id=(p->>'listing_id')::uuid and partner for update;
 if not found or not public.ly_n5_listing_visible(l.id) or l.caution is null or l.advance_months is null or l.revision is distinct from (p->>'listing_revision')::integer then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('ly-proposal-phone:'||l.id::text||phone,0));
 select * into v from public.ly_n6_market_proposal where id=eid;
 if found then
  if v.listing_id<>l.id or v.listing_revision<>l.revision or v.full_name is distinct from trim(p->>'full_name') or v.age is distinct from (p->>'age')::integer or v.profession is distinct from trim(p->>'profession') or v.occupants is distinct from (p->>'occupants')::integer or v.rent is distinct from (p->>'rent')::bigint or v.advance_months is distinct from (p->>'advance_months')::integer or v.whatsapp<>phone or v.wait_hours<>hours then return null;end if;
  return jsonb_build_object('id',eid,'received',true,'expires_at',v.expires_at);
 end if;
 if exists(select 1 from public.ly_n6_market_proposal where listing_id=l.id and whatsapp=phone and state='pending' and expires_at>now()) then return null;end if;
 if (select count(*) from public.ly_n6_market_proposal where listing_id=l.id and created_at>now()-interval '1 hour')>=100 then return null;end if;
 insert into public.ly_n6_market_proposal(id,listing_id,org_id,listing_revision,listing_title,city,neighborhood,initial_rent,caution,initial_advance,full_name,age,profession,occupants,rent,advance_months,whatsapp,wait_hours,expires_at) values(eid,l.id,l.org_id,l.revision,l.title,l.city,l.neighborhood,l.rent,l.caution,l.advance_months,trim(p->>'full_name'),(p->>'age')::integer,trim(p->>'profession'),(p->>'occupants')::integer,(p->>'rent')::bigint,(p->>'advance_months')::integer,phone,hours,now()+make_interval(hours=>hours)) returning * into v;
 select site_id into st from public.ly_property_unit where id=l.unit_id and org_id=l.org_id;
 perform public.ly_n6_emit(eid,l.org_id,'market.proposal',eid,st,null,null,null,array['owner']);
 return jsonb_build_object('id',eid,'received',true,'expires_at',v.expires_at);
exception when data_exception or check_violation or not_null_violation or unique_violation or foreign_key_violation then return null;
end $f$;
create function public.ly_n6_market_owner(p_actor uuid,p_org uuid,p_device uuid,p_op text,p jsonb) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare v public.ly_n6_market_proposal; l public.ly_n5_listing; r jsonb; decision text;
begin
 if not public.ly_n6_account(p_actor,p_org,p_device) or not public.ly_bill_core_active(p_org) or not exists(select 1 from public.ly_auth_accounts where id=p_actor and org_id=p_org and role_code='owner') then return null;end if;
 if p_op='n6_market_proposals' then
  update public.ly_n6_market_proposal x set state=case when x.expires_at<=now() then 'expired' else 'unavailable' end where x.org_id=p_org and x.state='pending' and (x.expires_at<=now() or exists(select 1 from public.ly_n5_listing listing_row where listing_row.id=x.listing_id and not public.ly_n5_listing_visible(listing_row.id)));
  select jsonb_build_object('rows',coalesce(jsonb_agg(to_jsonb(z)),'[]'::jsonb)) into r from (select id,listing_id,listing_title,city,neighborhood,initial_rent,caution,initial_advance,full_name,age,profession,occupants,rent,advance_months,whatsapp,expires_at,state from public.ly_n6_market_proposal where org_id=p_org order by created_at desc,id limit 100)z;return r;
 end if;
 if p_op<>'n6_market_decide' or p->'confirmed' is distinct from 'true'::jsonb then return null;end if;
 decision:=p->>'decision';if decision is null or decision not in ('interested','declined') then return null;end if;
 select * into v from public.ly_n6_market_proposal where id=(p->>'id')::uuid and org_id=p_org;if not found then return null;end if;
 select * into l from public.ly_n5_listing where id=v.listing_id and org_id=p_org for update;if not found then return null;end if;
 select * into v from public.ly_n6_market_proposal where id=v.id and org_id=p_org for update;if not found then return null;end if;
 if v.state=decision and v.decision_actor=p_actor then return jsonb_build_object('id',v.id,'state',v.state);end if;
 if v.state<>'pending' or v.expires_at<=now() or not public.ly_n5_listing_visible(l.id) then return null;end if;
 update public.ly_n6_market_proposal set state=decision,decision_at=now(),decision_actor=p_actor where id=v.id;
 return jsonb_build_object('id',v.id,'state',decision);
exception when data_exception or check_violation then return null;
end $f$;
revoke all on function public.ly_n6_market_submit(jsonb),public.ly_n6_market_owner(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_n6_market_submit(jsonb),public.ly_n6_market_owner(uuid,uuid,uuid,text,jsonb) to service_role;
commit;

-- CAP35/CAP36: owner-only read model. No session, camera credentials, bearer token or restoration write.
begin;
create table public.ly_n6_backup_business_manifest(
 id uuid primary key default gen_random_uuid(),org_id uuid not null references public.ly_auth_orgs(id),digest text not null check(digest~'^[a-f0-9]{64}$'),created_at timestamptz not null default now(),restore_count integer not null default 0,last_restore_at timestamptz,last_restore_actor uuid references public.ly_auth_accounts(id),unique(org_id,digest)
);
alter table public.ly_n6_backup_business_manifest enable row level security;
alter table public.ly_n6_backup_business_manifest force row level security;
revoke all on public.ly_n6_backup_business_manifest from public,anon,authenticated;
grant select,insert on public.ly_n6_backup_business_manifest to service_role;
grant update(restore_count,last_restore_at,last_restore_actor) on public.ly_n6_backup_business_manifest to service_role;
-- Explicit versioned allowlist: no credentials, grants, tokens, publication or external outbox.
create function public.ly_n6_backup_catalog() returns table(ord integer,k text,t text,scope_sql text,legacy boolean)
language sql immutable security invoker set search_path=pg_catalog,public as $catalog$
 values
 (1,'buildings','ly_property_building','x.org_id=$1',true),
 (2,'units','ly_property_unit','x.org_id=$1',true),
 (3,'leases','ly_property_lease','x.org_id=$1',true),
 (4,'dues','ly_property_due','x.org_id=$1',true),
 (5,'advances','ly_property_advance','x.org_id=$1',true),
 (6,'payments','ly_property_payment','x.org_id=$1',true),
 (7,'advance_allocations','ly_property_advance_allocation','exists(select 1 from public.ly_property_payment p where p.id=x.payment_id and p.org_id=$1)',true),
 (8,'charges','ly_property_charge','x.org_id=$1',true),
 (9,'deposits','ly_property_deposit','x.org_id=$1',true),
 (10,'receipts','ly_property_receipt','x.org_id=$1',true),
 (11,'discharges','ly_property_quittance','x.org_id=$1',true),
 (12,'month_targets','ly_property_month_target','x.org_id=$1',false),
 (13,'unit_profiles','ly_property_unit_profile','x.org_id=$1',false),
 (14,'principals','ly_property_principal','x.org_id=$1',false),
 (15,'commission_agreements','ly_property_commission_agreement','x.org_id=$1',false),
 (16,'principal_assignments','ly_property_principal_assignment','x.org_id=$1',false),
 (17,'tenant_contacts','ly_property_tenant_contact','x.org_id=$1 and exists(select 1 from public.ly_auth_tenant_memberships p where p.id=x.membership_id and p.landlord_org_id=$1)',false),
 (18,'deposit_receipts','ly_property_deposit_receipt','x.org_id=$1',false),
 (19,'declarations','ly_property_declaration','x.org_id=$1',false),
 (20,'declaration_decisions','ly_property_declaration_decision','exists(select 1 from public.ly_property_declaration p where p.id=x.declaration_id and p.org_id=$1)',false),
 (21,'batches','ly_property_batch','x.org_id=$1',false),
 (22,'reminders','ly_property_reminder','x.org_id=$1',false),
 (23,'reminder_decisions','ly_property_reminder_decision','exists(select 1 from public.ly_property_reminder p where p.id=x.reminder_id and p.org_id=$1)',false),
 (24,'reminder_deliveries','ly_property_reminder_delivery','exists(select 1 from public.ly_property_reminder p where p.id=x.reminder_id and p.org_id=$1)',false),
 (25,'reminder_reads','ly_property_reminder_read','exists(select 1 from public.ly_property_reminder p where p.id=x.reminder_id and p.org_id=$1)',false),
 (26,'reminder_attestations','ly_property_reminder_external_attestation','x.org_id=$1',false),
 (27,'rebills','ly_property_rebill','x.org_id=$1',false),
 (28,'rebill_payments','ly_property_rebill_payment','x.org_id=$1',false),
 (29,'advance_refunds','ly_property_advance_refund','x.org_id=$1',false),
 (30,'finance_receipts','ly_property_finance_receipt','x.org_id=$1',false),
 (31,'lease_requests','ly_property_lease_request','x.org_id=$1',false),
 (32,'lease_request_decisions','ly_property_lease_request_decision','exists(select 1 from public.ly_property_lease_request p where p.id=x.request_id and p.org_id=$1)',false),
 (33,'renewal_reminders','ly_property_renewal_reminder','x.org_id=$1',false),
 (34,'lease_notices','ly_property_lease_notice','x.org_id=$1',false),
 (35,'lease_closures','ly_property_lease_close','exists(select 1 from public.ly_property_lease p where p.id=x.lease_id and p.org_id=$1)',false),
 (36,'lease_renewals','ly_property_lease_renewal','exists(select 1 from public.ly_property_lease p where p.id=x.previous_id and p.org_id=$1)',false),
 (37,'associate_shares','ly_associate_share','x.org_id=$1',false),
 (38,'associate_payments','ly_associate_payment','x.org_id=$1',false),
 (39,'associate_reversals','ly_associate_payment_reversal','exists(select 1 from public.ly_associate_payment p where p.id=x.payment_id and p.org_id=$1)',false),
 (40,'associate_closed_months','ly_associate_closed_month','x.org_id=$1',false),
 (41,'manager_tasks','ly_manager_task','x.org_id=$1',false),
 (42,'manager_task_events','ly_manager_task_event','exists(select 1 from public.ly_manager_task p where p.id=x.task_id and p.org_id=$1)',false),
 (43,'maintenance_requests','ly_n5_maintenance_request','x.org_id=$1',false),
 (44,'maintenance_followups','ly_n6_maintenance_followup','exists(select 1 from public.ly_n5_maintenance_request p where p.id=x.request_id and p.org_id=$1)',false),
 (45,'maintenance_expenses','ly_n6_maintenance_expense','exists(select 1 from public.ly_n5_maintenance_request p where p.id=x.request_id and p.org_id=$1)',false),
 (46,'listings','ly_n5_listing','x.org_id=$1',false),
 (47,'listing_views','ly_n5_listing_view','exists(select 1 from public.ly_n5_listing p where p.id=x.listing_id and p.org_id=$1)',false),
 (48,'market_proposals','ly_n6_market_proposal','x.org_id=$1 and exists(select 1 from public.ly_n5_listing p where p.id=x.listing_id and p.org_id=$1)',false),
 (49,'missions','ly_n5_mission','x.org_id=$1',false),
 (50,'mission_quotes','ly_n5_quote','exists(select 1 from public.ly_n5_mission p where p.id=x.mission_id and p.org_id=$1)',false),
 (51,'mission_conversations','ly_n5_conversation','exists(select 1 from public.ly_n5_mission p where p.id=x.mission_id and p.org_id=$1)',false),
 (52,'mission_messages','ly_n5_message','exists(select 1 from public.ly_n5_conversation c join public.ly_n5_mission p on p.id=c.mission_id where c.id=x.conversation_id and p.org_id=$1)',false),
 (53,'mission_message_reads','ly_n5_message_read','exists(select 1 from public.ly_n5_conversation c join public.ly_n5_mission p on p.id=c.mission_id where c.id=x.conversation_id and p.org_id=$1)',false),
 (54,'unit_photos','ly_property_unit_photo','x.org_id=$1',false),
 (55,'expense_proofs','ly_property_expense_proof','x.org_id=$1',false),
 (56,'declaration_proofs','ly_property_declaration_proof','exists(select 1 from public.ly_property_declaration p where p.id=x.declaration_id and p.org_id=$1)',false),
 (57,'contracts','ly_property_contract','x.org_id=$1',false),
 (58,'contract_revocations','ly_property_contract_revocation','exists(select 1 from public.ly_property_contract p where p.id=x.contract_id and p.org_id=$1)',false)
$catalog$;
revoke all on function public.ly_n6_backup_catalog() from public,anon,authenticated;
grant execute on function public.ly_n6_backup_catalog() to service_role;
create function public.ly_n6_owner_tools(p_actor uuid,p_org uuid,p_device uuid,p_op text,p jsonb)
returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $f$
declare snap jsonb; digest text; manifest_id uuid; spec record; extra_rows jsonb; legacy_digest text; v2_digest text; v3_digest text; start_on date; end_on date; as_of date:=(now() at time zone 'Africa/Douala')::date; expected numeric; allocated numeric; overdue numeric; charges numeric; units integer; occupied integer; site_filter uuid; horizon integer;
begin
 if not public.ly_n6_account(p_actor,p_org,p_device) or not public.ly_bill_active(p_org) or not exists(select 1 from public.ly_auth_accounts where id=p_actor and org_id=p_org and role_code='owner') or jsonb_typeof(p) is distinct from 'object' then return null;end if;
 if p_op in ('n6_backup_snapshot','n6_backup_compare') then
  perform public.ly_property_backup_lock();
  -- Explicit business tables only. No auth, support, sessions, tokens, video, or secret tables.
  snap:=jsonb_build_object(
   'units',coalesce((select jsonb_agg(to_jsonb(x) order by x.id) from public.ly_property_unit x where x.org_id=p_org),'[]'::jsonb),
   'buildings',coalesce((select jsonb_agg(to_jsonb(x) order by x.id) from public.ly_property_building x where x.org_id=p_org),'[]'::jsonb),
   'leases',coalesce((select jsonb_agg(to_jsonb(x) order by x.id) from public.ly_property_lease x where x.org_id=p_org),'[]'::jsonb),
   'dues',coalesce((select jsonb_agg(to_jsonb(x) order by x.id) from public.ly_property_due x where x.org_id=p_org),'[]'::jsonb),
   'payments',coalesce((select jsonb_agg(to_jsonb(x) order by x.id) from public.ly_property_payment x where x.org_id=p_org),'[]'::jsonb),
   'charges',coalesce((select jsonb_agg(to_jsonb(x) order by x.id) from public.ly_property_charge x where x.org_id=p_org),'[]'::jsonb),
   'deposits',coalesce((select jsonb_agg(to_jsonb(x) order by x.id) from public.ly_property_deposit x where x.org_id=p_org),'[]'::jsonb),
   'receipts',coalesce((select jsonb_agg(to_jsonb(x) order by x.id) from public.ly_property_receipt x where x.org_id=p_org),'[]'::jsonb),
   'discharges',coalesce((select jsonb_agg(to_jsonb(x) order by x.id) from public.ly_property_quittance x where x.org_id=p_org),'[]'::jsonb),
   'advance_allocations',coalesce((select jsonb_agg(to_jsonb(x) order by x.payment_id) from public.ly_property_advance_allocation x join public.ly_property_payment pay on pay.id=x.payment_id and pay.org_id=p_org),'[]'::jsonb),
   'advances',coalesce((select jsonb_agg(to_jsonb(x) order by x.id) from public.ly_property_advance x where x.org_id=p_org),'[]'::jsonb));
  legacy_digest:=encode(sha256(convert_to(snap::text,'UTF8')),'hex');
  for spec in select * from public.ly_n6_backup_catalog() where not legacy and ord<=45 order by ord loop
   execute format('select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),''[]''::jsonb) from public.%I x where %s',spec.t,spec.scope_sql) into extra_rows using p_org;
   snap:=snap||jsonb_build_object(spec.k,extra_rows);
  end loop;
  v2_digest:=encode(sha256(convert_to(snap::text,'UTF8')),'hex');
  for spec in select * from public.ly_n6_backup_catalog() where ord>45 and ord<=53 order by ord loop
   execute format('select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),''[]''::jsonb) from public.%I x where %s',spec.t,spec.scope_sql) into extra_rows using p_org;
   snap:=snap||jsonb_build_object(spec.k,extra_rows);
  end loop;
  v3_digest:=encode(sha256(convert_to(snap::text,'UTF8')),'hex');
  for spec in select * from public.ly_n6_backup_catalog() where ord>53 order by ord loop
   execute format('select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),''[]''::jsonb) from public.%I x where %s',spec.t,spec.scope_sql) into extra_rows using p_org;
   snap:=snap||jsonb_build_object(spec.k,extra_rows);
  end loop;
  digest:=encode(sha256(convert_to(snap::text,'UTF8')),'hex');
  if p_op='n6_backup_compare' then
   if p->>'organization' is distinct from p_org::text or coalesce(p->>'digest','')!~'^[a-f0-9]{64}$' then return null;end if;
   return jsonb_build_object('same',(digest=p->>'digest' or legacy_digest=p->>'digest' or v2_digest=p->>'digest' or v3_digest=p->>'digest'),'restore_allowed',false,'reason',case when digest=p->>'digest' or legacy_digest=p->>'digest' or v2_digest=p->>'digest' or v3_digest=p->>'digest' then 'identical_snapshot_no_write' else 'different_server_state_no_write' end);
  end if;
  if octet_length(convert_to(snap::text,'UTF8'))>6000000 then return null;end if;
  insert into public.ly_n6_backup_business_manifest(org_id,digest) values(p_org,digest) on conflict on constraint ly_n6_backup_business_manifest_org_id_digest_key do nothing;
  select m.id into manifest_id from public.ly_n6_backup_business_manifest m where m.org_id=p_org and m.digest=encode(sha256(convert_to(snap::text,'UTF8')),'hex');
  return jsonb_build_object('format',1,'organization',p_org,'created_at',now(),'digest',digest,'manifest_id',manifest_id,'coverage','business_ledger_v4','records',snap);
 end if;
 if p_op='n6_owner_insights' and p->>'mode'='sites' then return jsonb_build_object('sites',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'name',s.name) order by s.name,s.id) from public.ly_auth_sites s where s.org_id=p_org and s.active),'[]'::jsonb));end if;
 if p_op<>'n6_owner_insights' or coalesce(p->>'month','')!~'^[0-9]{4}-(0[1-9]|1[0-2])$' then return null;end if;
 start_on:=(p->>'month'||'-01')::date;end_on:=(start_on+interval '1 month')::date;
 if start_on<date '2000-01-01' or start_on>date '2100-01-01' then return null;end if;
 site_filter:=nullif(p->>'site_id','')::uuid;
 if site_filter is not null and not exists(select 1 from public.ly_auth_sites where id=site_filter and org_id=p_org and active) then return null;end if;
 with due_rows as (
 select d.id,d.due_on,d.amount,coalesce((select sum(pay.amount) from public.ly_property_payment pay where pay.due_id=d.id and pay.org_id=p_org),0) paid
 from public.ly_property_due d join public.ly_property_lease l on l.id=d.lease_id and l.org_id=d.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id
 where d.org_id=p_org and d.due_on>=start_on and d.due_on<end_on and (site_filter is null or u.site_id=site_filter)
 ) select coalesce(sum(amount),0),coalesce(sum(paid),0),coalesce(sum(greatest(amount-paid,0)) filter(where due_on<as_of),0) into expected,allocated,overdue from due_rows;
 select coalesce(sum(c.amount),0) into charges from public.ly_property_charge c join public.ly_property_unit u on u.id=c.unit_id and u.org_id=c.org_id where c.org_id=p_org and c.kind='expense' and c.occurred_on>=start_on and c.occurred_on<end_on and (site_filter is null or u.site_id=site_filter);
 select count(*),count(*) filter(where exists(select 1 from public.ly_property_lease l where l.unit_id=u.id and l.org_id=u.org_id and l.starts_on<=as_of and l.ends_on>=as_of and not exists(select 1 from public.ly_property_lease_close cl where cl.lease_id=l.id) and not exists(select 1 from public.ly_property_lease_renewal rn join public.ly_property_lease nx on nx.id=rn.next_id where rn.previous_id=l.id and nx.starts_on<=as_of))) into units,occupied from public.ly_property_unit u where u.org_id=p_org and (site_filter is null or u.site_id=site_filter);
 select count(*) into horizon from public.ly_property_lease l join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where l.org_id=p_org and l.ends_on between as_of and as_of+30 and not exists(select 1 from public.ly_property_lease_close cl where cl.lease_id=l.id) and not exists(select 1 from public.ly_property_lease_renewal rn where rn.previous_id=l.id) and (site_filter is null or u.site_id=site_filter);
 return jsonb_build_object('month',p->>'month','as_of',as_of,'expected',expected,'allocated',allocated,'overdue',overdue,'expenses',charges,'indicative_margin',allocated-charges,'units',units,'occupied',occupied,'vacant',units-occupied,'expiring_30d',horizon,'no_dues',expected=0,'next_month_contractual',coalesce((select sum(l.monthly_rent) from public.ly_property_lease l join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where l.org_id=p_org and l.starts_on<=end_on and l.ends_on>=end_on and not exists(select 1 from public.ly_property_lease_close cl where cl.lease_id=l.id) and not exists(select 1 from public.ly_property_lease_renewal rn join public.ly_property_lease nx on nx.id=rn.next_id where rn.previous_id=l.id and nx.starts_on<=end_on) and (site_filter is null or u.site_id=site_filter)),0),'method','due_cohort_not_cashflow','advice',jsonb_build_object('review_arrears',overdue>0,'review_vacancy',units>occupied,'review_expiring_leases',horizon>0,'review_expenses',charges>allocated and charges>0));
exception when data_exception or lock_not_available then return null;
end $f$;
revoke all on function public.ly_n6_owner_tools(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_n6_owner_tools(uuid,uuid,uuid,text,jsonb) to service_role;
commit;

begin;
create table public.ly_n6_backup_media_manifest(
 id uuid primary key default gen_random_uuid(),org_id uuid not null references public.ly_auth_orgs(id),
 digest text not null check(digest~'^[a-f0-9]{64}$'),created_at timestamptz not null default now(),unique(org_id,digest)
);
alter table public.ly_n6_backup_media_manifest enable row level security;
alter table public.ly_n6_backup_media_manifest force row level security;
revoke all on public.ly_n6_backup_media_manifest from public,anon,authenticated;
grant select,insert on public.ly_n6_backup_media_manifest to service_role;
create function public.ly_n6_backup_media(p_actor uuid,p_org uuid,p_device uuid,p_op text,p jsonb)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare items jsonb; archive_digest text; x jsonb; row_id uuid; target_object uuid; k text; mt text; raw bytea; inserted integer:=0; skipped integer:=0; manifest_id uuid;
begin
 if not public.ly_n6_account(p_actor,p_org,p_device) or not public.ly_bill_active(p_org) or not exists(select 1 from public.ly_auth_accounts where id=p_actor and org_id=p_org and role_code='owner') or jsonb_typeof(p) is distinct from 'object' then return null;end if;
 if p_op='n6_backup_media_export' then
  -- Only currently authorized, non-withdrawn N6 attachments. Support and surveillance excluded.
  if (select coalesce(sum(octet_length(m.bytes)),0) from public.ly_n6_media m where m.org_id=p_org and not m.withdrawn and m.kind in ('listing_photo','maintenance_proof','message_attachment') and public.ly_n6_attachment_access(p_actor,p_org,m.kind,m.object_id,false))>4194304 then return null;end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'object_id',m.object_id,'kind',m.kind,'mime',m.mime,'content',encode(m.bytes,'base64'),'sha256',encode(sha256(m.bytes),'hex')) order by m.id),'[]'::jsonb) into items
  from public.ly_n6_media m where m.org_id=p_org and not m.withdrawn and m.kind in ('listing_photo','maintenance_proof','message_attachment') and public.ly_n6_attachment_access(p_actor,p_org,m.kind,m.object_id,false);
  archive_digest:=encode(sha256(convert_to(items::text,'UTF8')),'hex');
  insert into public.ly_n6_backup_media_manifest(org_id,digest) values(p_org,archive_digest) on conflict(org_id,digest) do nothing;
  select id into manifest_id from public.ly_n6_backup_media_manifest where org_id=p_org and ly_n6_backup_media_manifest.digest=encode(sha256(convert_to(items::text,'UTF8')),'hex');
  return jsonb_build_object('organization',p_org,'manifest_id',manifest_id,'digest',archive_digest,'items',items);
 end if;
 if p_op<>'n6_backup_media_restore' or p->'confirmed' is distinct from 'true'::jsonb or p->>'organization' is distinct from p_org::text or jsonb_typeof(p->'items') is distinct from 'array' then return null;end if;
 items:=p->'items';if jsonb_array_length(items)>200 or octet_length(convert_to(items::text,'UTF8'))>6000000 then return null;end if;
 archive_digest:=encode(sha256(convert_to(items::text,'UTF8')),'hex');
 if archive_digest is distinct from p->>'digest' or not exists(select 1 from public.ly_n6_backup_media_manifest m where m.id=(p->>'manifest_id')::uuid and m.org_id=p_org and m.digest=encode(sha256(convert_to(items::text,'UTF8')),'hex')) then return null;end if;
 -- No replacement, no resurrection of existing withdrawn rows, no automatic publication.
 perform pg_advisory_xact_lock(hashtextextended('loyable-backup-media:'||p_org::text,0));
 for x in select value from jsonb_array_elements(items) loop
  row_id:=(x->>'id')::uuid;target_object:=(x->>'object_id')::uuid;k:=x->>'kind';mt:=x->>'mime';
  if exists(select 1 from public.ly_n6_media m where m.id=row_id) then skipped:=skipped+1;continue;end if;
  if k not in ('listing_photo','maintenance_proof','message_attachment') or not public.ly_n6_attachment_access(p_actor,p_org,k,target_object,true) then skipped:=skipped+1;continue;end if;
  raw:=decode(x->>'content','base64');
  if octet_length(raw) not between 1 and 2097152 or encode(sha256(raw),'hex') is distinct from x->>'sha256' or mt not in ('image/jpeg','image/png','application/pdf') then raise exception 'invalid media';end if;
  perform pg_advisory_xact_lock(hashtextextended(k||target_object::text,0));
  if (select count(*) from public.ly_n6_media m where m.object_id=target_object and m.kind=k and not m.withdrawn)>=(case when k='listing_photo' then 6 else 20 end) then skipped:=skipped+1;continue;end if;
  insert into public.ly_n6_media(id,org_id,object_id,kind,actor,mime,bytes,published) values(row_id,p_org,target_object,k,p_actor,mt,raw,false) on conflict(id) do nothing;
  if found then inserted:=inserted+1;else skipped:=skipped+1;end if;
 end loop;
 return jsonb_build_object('restored',inserted,'skipped',skipped,'financial_writes',false);
exception when data_exception or check_violation or foreign_key_violation then return null;
end $f$;
revoke all on function public.ly_n6_backup_media(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_n6_backup_media(uuid,uuid,uuid,text,jsonb) to service_role;
commit;

-- CAP-35: server-attested recovery of the eleven core business collections. No replacement or external dispatch.
begin;
-- Narrow privilege bridge: static table locks only; no data access, dynamic SQL or mutation.
create function public.ly_property_backup_lock() returns void language plpgsql security definer set search_path=pg_catalog,public as $lock$
begin
 lock table public.ly_property_building,public.ly_property_unit,public.ly_property_lease,public.ly_property_due,public.ly_property_advance,public.ly_property_payment,public.ly_property_advance_allocation,public.ly_property_charge,public.ly_property_deposit,public.ly_property_receipt,public.ly_property_quittance,public.ly_property_month_target,public.ly_property_unit_profile,public.ly_property_principal,public.ly_property_commission_agreement,public.ly_property_principal_assignment,public.ly_property_tenant_contact,public.ly_property_deposit_receipt,public.ly_property_declaration,public.ly_property_declaration_decision,public.ly_property_batch,public.ly_property_reminder,public.ly_property_reminder_decision,public.ly_property_reminder_delivery,public.ly_property_reminder_read,public.ly_property_reminder_external_attestation,public.ly_property_rebill,public.ly_property_rebill_payment,public.ly_property_advance_refund,public.ly_property_finance_receipt,public.ly_property_lease_request,public.ly_property_lease_request_decision,public.ly_property_renewal_reminder,public.ly_property_lease_notice,public.ly_property_lease_close,public.ly_property_lease_renewal,public.ly_associate_share,public.ly_associate_payment,public.ly_associate_payment_reversal,public.ly_associate_closed_month,public.ly_manager_task,public.ly_manager_task_event,public.ly_n5_maintenance_request,public.ly_n6_maintenance_followup,public.ly_n6_maintenance_expense,public.ly_n5_listing,public.ly_n5_listing_view,public.ly_n6_market_proposal,public.ly_n5_mission,public.ly_n5_quote,public.ly_n5_conversation,public.ly_n5_message,public.ly_n5_message_read,public.ly_property_unit_photo,public.ly_property_expense_proof,public.ly_property_declaration_proof,public.ly_property_contract,public.ly_property_contract_revocation in share row exclusive mode nowait;
end $lock$;
revoke all on function public.ly_property_backup_lock() from public,anon,authenticated;
grant execute on function public.ly_property_backup_lock() to service_role;
create function public.ly_n6_backup_business_restore(p_actor uuid,p_org uuid,p_device uuid,p_op text,p jsonb)
returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $f$
declare snap jsonb; h text; mid uuid; spec record; row_data jsonb; live jsonb; scope_sql text; missing integer:=0; existing_count integer:=0; inserted integer:=0; per_table jsonb:='{}'; count_missing integer; previous_setting text;
begin
 if not public.ly_n6_account(p_actor,p_org,p_device) or not public.ly_bill_active(p_org) or not exists(select 1 from public.ly_auth_accounts where id=p_actor and org_id=p_org and role_code='owner') or jsonb_typeof(p) is distinct from 'object' or p_op not in ('n6_backup_business_preview','n6_backup_business_restore') then return null;end if;
 if p_op='n6_backup_business_restore' and p->'confirmed' is distinct from 'true'::jsonb then return null;end if;
 if p->>'organization' is distinct from p_org::text or coalesce(p->>'coverage','') not in ('core_ledger_only','business_ledger_v2','business_ledger_v3','business_ledger_v4') or p->'format' is distinct from '1'::jsonb or jsonb_typeof(p->'records') is distinct from 'object' then return null;end if;
 snap:=p->'records';h:=encode(sha256(convert_to(snap::text,'UTF8')),'hex');mid:=(p->>'manifest_id')::uuid;
 if octet_length(convert_to(snap::text,'UTF8'))>6000000 or h is distinct from p->>'digest' or not exists(select 1 from public.ly_n6_backup_business_manifest m where m.id=mid and m.org_id=p_org and m.digest=h) then return null;end if;
 if (select count(*) from jsonb_object_keys(snap))<>(case p->>'coverage' when 'core_ledger_only' then 11 when 'business_ledger_v2' then 45 when 'business_ledger_v3' then 53 else 58 end) then return null;end if;
 -- All core mutations serialized against normal INSERT/UPDATE/DELETE; no destructive rollback to an older snapshot.
 perform public.ly_property_backup_lock();
 for spec in select * from public.ly_n6_backup_catalog() where legacy or (ord<=45 and p->>'coverage'='business_ledger_v2') or (ord<=53 and p->>'coverage'='business_ledger_v3') or p->>'coverage'='business_ledger_v4' order by ord loop
  if jsonb_typeof(snap->spec.k) is distinct from 'array' then return null;end if;
  scope_sql:=spec.scope_sql;
  execute format('select coalesce(jsonb_agg(to_jsonb(x)),''[]''::jsonb) from public.%I x where %s',spec.t,scope_sql) into live using p_org;
  -- Existing rows must be a subset of the attested snapshot, byte-for-byte in canonical JSONB.
  -- A newer row, changed row, or conflict blocks all writes, not just that row.
  if exists(select 1 from jsonb_array_elements(live) l where not exists(select 1 from jsonb_array_elements(snap->spec.k) a where a.value=l.value)) then
    return jsonb_build_object('restore_allowed',false,'reason','newer_or_changed_data','collection',spec.k,'restored',0);
  end if;
  -- Historical recovery must not reopen a public listing, reauthorize a provider or replay an external send.
  for row_data in select a.value from jsonb_array_elements(snap->spec.k) a where not exists(select 1 from jsonb_array_elements(live) l where l.value=a.value) loop
   if (spec.k='listings' and (row_data->>'state' not in ('draft','withdrawn') or row_data->>'partner' is distinct from 'true'))
    or (spec.k='market_proposals' and row_data->>'state' not in ('declined','expired','unavailable'))
    or (spec.k='missions' and row_data->>'state' not in ('draft','completed','refused','withdrawn'))
    or (spec.k='mission_conversations' and row_data->>'active' is distinct from 'false')
    or (spec.k='mission_messages' and row_data->>'state'='pending_transmission')
    or (spec.k='leases' and exists(select 1 from public.ly_n5_listing l where l.org_id=p_org and l.unit_id=(row_data->>'unit_id')::uuid and l.partner and l.state='published'))
   then return jsonb_build_object('restore_allowed',false,'reason','active_relationship_reconciliation_required','collection',spec.k,'restored',0);end if;
  end loop;
  -- Prerequisite checks: no fabricated identity, site or provider. Internal ledger parents may themselves be restored.
  for row_data in select a.value from jsonb_array_elements(snap->spec.k) a where not exists(select 1 from jsonb_array_elements(live) l where l.value=a.value) loop
   if (row_data ? 'site_id' and row_data->>'site_id' is not null and not exists(select 1 from public.ly_auth_sites s where s.id=(row_data->>'site_id')::uuid and s.org_id=p_org))
    or (spec.k='leases' and not exists(select 1 from public.ly_auth_tenant_memberships m where m.id=(row_data->>'membership_id')::uuid and m.landlord_org_id=p_org))
    or (spec.k='missions' and row_data->>'provider_id' is not null and not exists(select 1 from public.ly_n5_provider v where v.id=(row_data->>'provider_id')::uuid))
    or (row_data ? 'actor' and row_data->>'actor' is not null and not exists(select 1 from public.ly_auth_accounts a where a.id=(row_data->>'actor')::uuid))
   then return jsonb_build_object('restore_allowed',false,'reason','missing_identity_or_site_dependency','collection',spec.k,'restored',0);end if;
  end loop;
  count_missing:=jsonb_array_length(snap->spec.k)-jsonb_array_length(live);
  if count_missing<0 then return null;end if;
  missing:=missing+count_missing;existing_count:=existing_count+jsonb_array_length(live);per_table:=per_table||jsonb_build_object(spec.k,count_missing);
 end loop;
 if p_op='n6_backup_business_preview' then return jsonb_build_object('restore_allowed',true,'missing',missing,'existing',existing_count,'collections',per_table,'restored',0);end if;
 -- Keep DB constraints enabled. Suppress historical notification/receipt mail only within this transaction.
 previous_setting:=current_setting('loyable.business_restore',true);
 perform set_config('loyable.business_restore','on',true);
 for spec in select * from public.ly_n6_backup_catalog() where legacy or (ord<=45 and p->>'coverage'='business_ledger_v2') or (ord<=53 and p->>'coverage'='business_ledger_v3') or p->>'coverage'='business_ledger_v4' order by ord loop
  execute format('select coalesce(jsonb_agg(to_jsonb(x)),''[]''::jsonb) from public.%I x where %s',spec.t,spec.scope_sql) into live using p_org;
  for row_data in select a.value from jsonb_array_elements(snap->spec.k) a where not exists(select 1 from jsonb_array_elements(live) l where l.value=a.value) order by case when spec.k='charges' and a.value->>'kind'='quote' then 0 when spec.k='mission_quotes' then coalesce((a.value->>'version')::integer,0) else 1 end,a.value::text loop
   if row_data ? 'org_id' and row_data->>'org_id' is distinct from p_org::text then raise exception 'scope';end if;
   execute format('insert into public.%I select * from jsonb_populate_record(null::public.%I,$1)',spec.t,spec.t) using row_data;
   inserted:=inserted+1;
  end loop;
  -- Recheck exact row set in organization scope, including indirect dependencies and composite keys.
  execute format('select coalesce(jsonb_agg(to_jsonb(x)),''[]''::jsonb) from public.%I x where %s',spec.t,spec.scope_sql) into live using p_org;
  if jsonb_array_length(live)<>jsonb_array_length(snap->spec.k) or exists(select 1 from jsonb_array_elements(snap->spec.k) a where not exists(select 1 from jsonb_array_elements(live) l where l.value=a.value)) then raise exception 'scope or restore mismatch';end if;
 end loop;
 perform set_config('loyable.business_restore',coalesce(previous_setting,''),true);
 if inserted<>missing then raise exception 'restore count';end if;
 if inserted>0 then update public.ly_n6_backup_business_manifest set restore_count=restore_count+1,last_restore_at=now(),last_restore_actor=p_actor where id=mid and org_id=p_org;end if;
 return jsonb_build_object('restore_allowed',true,'restored',inserted,'existing',existing_count,'collections',per_table,'notifications_replayed',false);
exception when others then
 -- PL/pgSQL exception block rolls back every write and local setting of the failed attempt.
 return null;
end $f$;
revoke all on function public.ly_n6_backup_business_restore(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_n6_backup_business_restore(uuid,uuid,uuid,text,jsonb) to service_role;
commit;

-- CAP35 N4 private storage recovery: metadata must still authorize the document.
begin;
create function public.ly_n6_backup_n4_documents(p_actor uuid,p_org uuid,p_device uuid)
returns jsonb language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare items jsonb;
begin
 if not public.ly_n6_account(p_actor,p_org,p_device) or not public.ly_bill_active(p_org) or not exists(select 1 from public.ly_auth_accounts where id=p_actor and org_id=p_org and role_code='owner') then return null;end if;
 select coalesce(jsonb_agg(to_jsonb(m) order by m.kind,m.id),'[]'::jsonb) into items from (
 select 'unit_photo'::text kind,p.id,p.org_id,p.uploaded_by,'unit-photo-'||p.unit_id::text as storage_scope,p.mime,p.byte_count,p.sha256 from public.ly_property_unit_photo p join public.ly_property_unit u on u.id=p.unit_id and u.org_id=p.org_id where p.org_id=p_org
 union all
 select 'expense_proof',p.id,p.org_id,p.uploaded_by,'expense-proof-'||p.expense_id::text,p.mime,p.byte_count,p.sha256 from public.ly_property_expense_proof p join public.ly_property_charge c on c.id=p.expense_id and c.org_id=p.org_id where p.org_id=p_org
 union all
 select 'declaration_proof',p.id,d.org_id,d.tenant_id,'proof-'||p.declaration_id::text,p.mime,p.byte_count,p.sha256 from public.ly_property_declaration_proof p join public.ly_property_declaration d on d.id=p.declaration_id where d.org_id=p_org
 union all
 select 'contract',p.id,p.org_id,p.uploaded_by,'contract-'||p.lease_id::text,p.mime,p.byte_count,p.sha256 from public.ly_property_contract p join public.ly_property_lease l on l.id=p.lease_id and l.org_id=p.org_id where p.org_id=p_org and not exists(select 1 from public.ly_property_contract_revocation r where r.contract_id=p.id)
 ) m;
 if jsonb_array_length(items)>200 then return null;end if;
 return jsonb_build_object('organization',p_org,'items',items);
end $f$;
revoke all on function public.ly_n6_backup_n4_documents(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.ly_n6_backup_n4_documents(uuid,uuid,uuid) to service_role;
commit;

-- CAP36 technical quota: singleton, never part of customer archives. Atomic cross-instance global cap.
create table public.ly_n6_ai_budget(
 id boolean primary key default true check(id),
 day_utc date not null, attempts integer not null check(attempts between 0 and 20),
 last_attempt timestamptz not null
);
alter table public.ly_n6_ai_budget enable row level security;
alter table public.ly_n6_ai_budget force row level security;
revoke all on public.ly_n6_ai_budget from public,anon,authenticated;
grant select,insert,update on public.ly_n6_ai_budget to service_role;
create function public.ly_n6_ai_reserve(p_actor uuid,p_org uuid,p_device uuid)
returns boolean language plpgsql volatile security invoker set search_path=pg_catalog,public as $f$
declare t timestamptz:=clock_timestamp(); d date:=(t at time zone 'UTC')::date; accepted boolean;
begin
 if not public.ly_n6_account(p_actor,p_org,p_device) or not public.ly_bill_active(p_org) or not exists(select 1 from public.ly_auth_accounts where id=p_actor and org_id=p_org and role_code='owner') then return false;end if;
 insert into public.ly_n6_ai_budget(id,day_utc,attempts,last_attempt) values(true,d,1,t)
 on conflict(id) do update set day_utc=d,attempts=case when ly_n6_ai_budget.day_utc=d then ly_n6_ai_budget.attempts+1 else 1 end,last_attempt=t
 where ly_n6_ai_budget.last_attempt<=t-interval '60 seconds' and (ly_n6_ai_budget.day_utc<d or (ly_n6_ai_budget.day_utc=d and ly_n6_ai_budget.attempts<20))
 returning true into accepted;
 return coalesce(accepted,false);
end $f$;
revoke all on function public.ly_n6_ai_reserve(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.ly_n6_ai_reserve(uuid,uuid,uuid) to service_role;

-- Only scoped counts; no identities, free text, documents or external communications.
create function public.ly_n6_ai_context(p_actor uuid,p_org uuid,p_device uuid,p jsonb)
returns jsonb language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare start_on date; end_on date; site_filter uuid; n integer; urgent integer; listings integer; quotes integer;
begin
 if not public.ly_n6_account(p_actor,p_org,p_device) or not public.ly_bill_active(p_org) or not exists(select 1 from public.ly_auth_accounts where id=p_actor and org_id=p_org and role_code='owner') or jsonb_typeof(p) is distinct from 'object' or coalesce(p->>'month','')!~'^[0-9]{4}-(0[1-9]|1[0-2])$' then return null;end if;
 start_on:=(p->>'month'||'-01')::date; end_on:=(start_on+interval '1 month')::date;
 if start_on<date '2000-01-01' or start_on>date '2100-01-01' then return null;end if;
 site_filter:=nullif(p->>'site_id','')::uuid;
 if site_filter is not null and not exists(select 1 from public.ly_auth_sites where id=site_filter and org_id=p_org and active) then return null;end if;
 select count(*),count(*) filter(where r.perceived_urgency in ('urgent','critical')) into n,urgent
 from public.ly_n5_maintenance_request r join public.ly_property_lease l on l.id=r.lease_id and l.org_id=r.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id
 where r.org_id=p_org and (r.created_at at time zone 'Africa/Douala')::date>=start_on and (r.created_at at time zone 'Africa/Douala')::date<end_on and (site_filter is null or u.site_id=site_filter);
 select count(*) into listings from public.ly_n5_listing x join public.ly_property_unit u on u.id=x.unit_id and u.org_id=x.org_id where x.org_id=p_org and x.partner and x.state='draft' and (site_filter is null or u.site_id=site_filter);
 select count(*) into quotes from public.ly_n5_quote q join public.ly_n5_mission m on m.id=q.mission_id join public.ly_n5_maintenance_request r on r.id=m.request_id and r.org_id=m.org_id join public.ly_property_lease l on l.id=r.lease_id and l.org_id=r.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where m.org_id=p_org and q.state='submitted' and q.valid_until>now() and m.state not in ('completed','withdrawn','refused') and (site_filter is null or u.site_id=site_filter);
 return jsonb_build_object('month',p->>'month','maintenance_requests',n,'urgent_requests',urgent,'draft_listings',listings,'submitted_quotes',quotes);
exception when data_exception then return null;
end $f$;
revoke all on function public.ly_n6_ai_context(uuid,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.ly_n6_ai_context(uuid,uuid,uuid,jsonb) to service_role;

-- Public conversation quota; no raw IP or message persistence.
create table public.ly_n6_market_ai_quota(
 day date not null, ip_key text not null check(ip_key~'^[a-f0-9]{64}$'),
 nonces uuid[] not null check(cardinality(nonces) between 1 and 20),
 provider_nonces uuid[] not null default '{}' check(cardinality(provider_nonces)<=20 and provider_nonces <@ nonces),
 last_message_at timestamptz not null default clock_timestamp(),
 primary key(day,ip_key)
);
alter table public.ly_n6_market_ai_quota enable row level security;
alter table public.ly_n6_market_ai_quota force row level security;
revoke all on public.ly_n6_market_ai_quota from public,anon,authenticated;
grant select,insert,update,delete on public.ly_n6_market_ai_quota to service_role;
create function public.ly_n6_market_ai_take(p_key text,p_nonce uuid)
returns integer language plpgsql volatile security invoker set search_path=pg_catalog,public as $f$
declare t timestamptz:=clock_timestamp(); d date:=(t at time zone 'Africa/Douala')::date; n integer; prior public.ly_n6_market_ai_quota%rowtype;
begin
 if p_key is null or p_key!~'^[a-f0-9]{64}$' or p_nonce is null then return -1;end if;
 delete from public.ly_n6_market_ai_quota where day<d-1;
 -- Serialize a given day's IP quota, including the first concurrent insert.
 perform pg_advisory_xact_lock(hashtextextended('loyable-market-ai:'||d::text||':'||p_key,0));
 select * into prior from public.ly_n6_market_ai_quota where day=d and ip_key=p_key;
 if found then
  if cardinality(prior.nonces)>=20 or p_nonce=any(prior.nonces) then return -1;end if;
  if prior.last_message_at>t-interval '2 seconds' then return -2;end if;
 end if;
 insert into public.ly_n6_market_ai_quota(day,ip_key,nonces,last_message_at) values(d,p_key,array[p_nonce],t)
 on conflict(day,ip_key) do update set nonces=ly_n6_market_ai_quota.nonces||p_nonce,last_message_at=t
 returning cardinality(nonces) into n;
 return 20-n;
end $f$;
revoke all on function public.ly_n6_market_ai_take(text,uuid) from public,anon,authenticated;
grant execute on function public.ly_n6_market_ai_take(text,uuid) to service_role;

-- Same singleton global provider ceiling as authenticated owner assistant.
create function public.ly_n6_market_ai_provider_reserve(p_key text,p_nonce uuid)
returns boolean language plpgsql volatile security invoker set search_path=pg_catalog,public as $f$
declare t timestamptz:=clock_timestamp(); d date:=(t at time zone 'UTC')::date; accepted boolean;
begin
 update public.ly_n6_market_ai_quota set provider_nonces=provider_nonces||p_nonce where day=(t at time zone 'Africa/Douala')::date and ip_key=p_key and p_nonce=any(nonces) and not(p_nonce=any(provider_nonces));
 if not found then return false;end if;
 insert into public.ly_n6_ai_budget(id,day_utc,attempts,last_attempt) values(true,d,1,t)
 on conflict(id) do update set day_utc=d,attempts=case when ly_n6_ai_budget.day_utc=d then ly_n6_ai_budget.attempts+1 else 1 end,last_attempt=t
 where ly_n6_ai_budget.last_attempt<=t-interval '60 seconds' and (ly_n6_ai_budget.day_utc<d or (ly_n6_ai_budget.day_utc=d and ly_n6_ai_budget.attempts<20))
 returning true into accepted;
 return coalesce(accepted,false);
end $f$;
revoke all on function public.ly_n6_market_ai_provider_reserve(text,uuid) from public,anon,authenticated;
grant execute on function public.ly_n6_market_ai_provider_reserve(text,uuid) to service_role;

-- Append-only recommendation review journal. Approval is an acknowledgement, NEVER execution.
create table public.ly_n6_owner_decision_review(
 org_id uuid not null references public.ly_auth_orgs(id),
 actor uuid not null references public.ly_auth_accounts(id),
 device_id uuid not null references public.ly_auth_devices(id),
 event_id uuid not null, site_id uuid not null,
 kind text not null check(kind in ('rent','lease','unit')),
 record_id uuid not null, decision text not null check(decision in ('approved','dismissed')),
 unit_label text not null, record_date date, amount bigint,
 created_at timestamptz not null default clock_timestamp(),
 primary key(org_id,actor,event_id),
 foreign key(site_id,org_id) references public.ly_auth_sites(id,org_id),
 check((kind='rent' and amount>0 and record_date is not null) or (kind='lease' and amount is null and record_date is not null) or (kind='unit' and amount is null and record_date is null))
);
create index ly_n6_owner_decision_history on public.ly_n6_owner_decision_review(org_id,created_at desc,event_id desc);
alter table public.ly_n6_owner_decision_review enable row level security;
alter table public.ly_n6_owner_decision_review force row level security;
revoke all on public.ly_n6_owner_decision_review from public,anon,authenticated,service_role;
grant select,insert on public.ly_n6_owner_decision_review to service_role;
create function public.ly_n6_owner_decision_journal(p_actor uuid,p_org uuid,p_device uuid,p_op text,p jsonb)
returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $f$
declare today date:=(now() at time zone 'Africa/Douala')::date; target uuid; event uuid; site_filter uuid; target_site uuid; label text; target_date date; target_amount bigint; k text; choice text; prior public.ly_n6_owner_decision_review%rowtype; off_n integer;
begin
 if not public.ly_n6_account(p_actor,p_org,p_device) or not public.ly_bill_core_active(p_org) or not exists(select 1 from public.ly_auth_accounts where id=p_actor and org_id=p_org and role_code='owner') or jsonb_typeof(p) is distinct from 'object' then return null;end if;
 if p_op='n6_owner_decision_history' then
  if (p-'site_id'-'offset')<>'{}'::jsonb or coalesce(p->>'offset','0')!~'^[0-9]{1,6}$' then return null;end if;
  site_filter:=nullif(p->>'site_id','')::uuid;off_n:=coalesce((p->>'offset')::integer,0);
  if site_filter is not null and not exists(select 1 from public.ly_auth_sites where id=site_filter and org_id=p_org and active) then return null;end if;
  return jsonb_build_object('rows',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc,x.event_id desc) from (select r.event_id,r.kind,r.record_id,r.decision,r.unit_label,r.record_date,r.amount,r.created_at,a.display_name as actor_label,st.name as site_label from public.ly_n6_owner_decision_review r join public.ly_auth_accounts a on a.id=r.actor and a.org_id=r.org_id join public.ly_auth_sites st on st.id=r.site_id and st.org_id=r.org_id where r.org_id=p_org and (site_filter is null or r.site_id=site_filter) order by r.created_at desc,r.event_id desc limit 20 offset off_n)x),'[]'::jsonb),'has_more',exists(select 1 from public.ly_n6_owner_decision_review where org_id=p_org and (site_filter is null or site_id=site_filter) order by created_at desc,event_id desc limit 1 offset off_n+20));
 end if;
 if p_op<>'n6_owner_decision_record' or (p-'kind'-'record_id'-'event_id'-'decision'-'record_date'-'amount'-'site_id')<>'{}'::jsonb or not (p ?& array['kind','record_id','event_id','decision','record_date','amount','site_id']) then return null;end if;
 k:=p->>'kind';choice:=p->>'decision';target:=(p->>'record_id')::uuid;event:=(p->>'event_id')::uuid;site_filter:=nullif(p->>'site_id','')::uuid;
 if target is null or event is null or k is null or k not in ('rent','lease','unit') or choice is null or choice not in ('approved','dismissed') then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable:decision:'||p_org::text||':'||p_actor::text||':'||event::text,0));
 select * into prior from public.ly_n6_owner_decision_review where org_id=p_org and actor=p_actor and event_id=event;
 if found then
  if prior.kind<>k or prior.record_id<>target or prior.decision<>choice or prior.record_date is distinct from (p->>'record_date')::date or prior.amount is distinct from (p->>'amount')::bigint or (site_filter is not null and prior.site_id<>site_filter) then return null;end if;
  return jsonb_build_object('saved',true,'event_id',prior.event_id,'created_at',prior.created_at);
 end if;
 if k='rent' then
  select u.site_id,u.label,d.due_on,d.amount-coalesce((select sum(pay.amount) from public.ly_property_payment pay where pay.due_id=d.id and pay.org_id=p_org),0) into target_site,label,target_date,target_amount from public.ly_property_due d join public.ly_property_lease l on l.id=d.lease_id and l.org_id=d.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where d.id=target and d.org_id=p_org and d.kind='rent' and d.due_on<today;
  if target_amount is null or target_amount<=0 then return null;end if;
 elsif k='lease' then
  select u.site_id,u.label,l.ends_on into target_site,label,target_date from public.ly_property_lease l join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where l.id=target and l.org_id=p_org and l.starts_on<=today and l.ends_on between today and today+30 and not exists(select 1 from public.ly_property_lease_close c where c.lease_id=l.id);
 else
  select u.site_id,u.label into target_site,label from public.ly_property_unit u where u.id=target and u.org_id=p_org and not exists(select 1 from public.ly_property_lease l where l.unit_id=u.id and l.org_id=p_org and l.starts_on<=today and l.ends_on>=today and not exists(select 1 from public.ly_property_lease_close c where c.lease_id=l.id));
 end if;
 if target_site is null or (site_filter is not null and target_site<>site_filter) or not exists(select 1 from public.ly_auth_sites where id=target_site and org_id=p_org and active) or target_date is distinct from (p->>'record_date')::date or target_amount is distinct from (p->>'amount')::bigint then return null;end if;
 insert into public.ly_n6_owner_decision_review(org_id,actor,device_id,event_id,site_id,kind,record_id,decision,unit_label,record_date,amount) values(p_org,p_actor,p_device,event,target_site,k,target,choice,label,target_date,target_amount) returning * into prior;
 return jsonb_build_object('saved',true,'event_id',prior.event_id,'created_at',prior.created_at);
exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then return null;
end $f$;
revoke all on function public.ly_n6_owner_decision_journal(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_n6_owner_decision_journal(uuid,uuid,uuid,text,jsonb) to service_role;
