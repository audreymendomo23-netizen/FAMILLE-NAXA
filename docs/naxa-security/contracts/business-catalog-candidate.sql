-- Operational catalog: linked customers, contracts, teams, assets, parts, partners and access profiles.
-- No physical access authorization or automatic device operation is implied.
begin;
create table public.sec_business_catalog(
 id uuid primary key,organization_id uuid not null,site_id uuid not null,kind text not null check(kind in ('customer','contract','team','asset','part','partner','access_profile')),
 label text not null check(length(trim(label)) between 1 and 120),reference text not null check(reference ~ '^[A-Za-z0-9._-]{1,80}$'),
 parent_id uuid references public.sec_business_catalog(id),member_id uuid references auth.users(id),device_id uuid,
 valid_from date,valid_until date,amount_fcfa bigint check(amount_fcfa between 0 and 1000000000),
 quantity bigint not null default 0 check(quantity between 0 and 100000000),minimum bigint not null default 0 check(minimum between 0 and 100000000),
 state text not null default 'active' check(state in ('active','archived')),
 created_by uuid not null references auth.users(id),created_at timestamptz not null default now(),
 unique(organization_id,site_id,kind,reference),foreign key(organization_id,site_id) references public.sec_sites(organization_id,id),
 foreign key(organization_id,site_id,device_id) references public.sec_devices(organization_id,site_id,id),
 check(valid_until is null or valid_from is not null and valid_until>=valid_from),
 check((kind='contract')=(parent_id is not null)),check((kind='team')=(member_id is not null)),
 check((kind='asset')=(device_id is not null)),check(kind='part' or (quantity=0 and minimum=0)),
 check(kind in ('contract','asset','partner') or (valid_from is null and valid_until is null)),
 check(kind='contract' or amount_fcfa is null)
);
create unique index sec_catalog_device on public.sec_business_catalog(organization_id,site_id,device_id) where kind='asset' and state='active';
create table public.sec_business_catalog_events(
 id uuid primary key,organization_id uuid not null,site_id uuid not null,actor_id uuid not null references auth.users(id),
 operation text not null,target_id uuid not null references public.sec_business_catalog(id),delta bigint,detail_hash text not null,receipt jsonb not null,created_at timestamptz not null default now(),
 foreign key(organization_id,site_id) references public.sec_sites(organization_id,id)
);
alter table public.sec_business_catalog enable row level security;
alter table public.sec_business_catalog_events enable row level security;
revoke all on public.sec_business_catalog,public.sec_business_catalog_events from public,anon,authenticated;
grant select on public.sec_business_catalog,public.sec_business_catalog_events to authenticated;
create policy catalog_read on public.sec_business_catalog for select to authenticated using(sec_private.field_role(organization_id,site_id) in ('owner','manager'));
create policy catalog_event_read on public.sec_business_catalog_events for select to authenticated using(sec_private.field_role(organization_id,site_id) in ('owner','manager'));
create function sec_private.catalog_action(p_org uuid,p_site uuid,p_event uuid,p_op text,p_target uuid,p_detail jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog as $f$
declare k text;row public.sec_business_catalog%rowtype;old public.sec_business_catalog_events%rowtype;h text;v jsonb;delta bigint;parent uuid;member uuid;device uuid;d1 date;d2 date;money bigint;minimum_value bigint;before_revision jsonb;after_revision jsonb;new_label text;new_until date;revision_reason text;link_id uuid;link_row public.sec_business_catalog%rowtype;active_link uuid;link_reason text;shift_row public.sec_shifts%rowtype;assignment_event public.sec_business_catalog_events%rowtype;budget bigint;committed bigint;cost_event public.sec_business_catalog_events%rowtype;cost_ref uuid;
begin
 if coalesce(sec_private.field_role(p_org,p_site),'') not in ('owner','manager') then raise exception 'manager required' using errcode='42501';end if;
 if p_event is null or p_op is null or jsonb_typeof(p_detail) is distinct from 'object' or octet_length(p_detail::text)>4096 then raise exception 'invalid request' using errcode='22023';end if;
 h:=encode(sha256(convert_to(jsonb_build_array(p_target,p_detail)::text,'UTF8')),'hex');
 perform pg_advisory_xact_lock(hashtextextended(p_event::text,271));
 select * into old from public.sec_business_catalog_events where id=p_event;
 if found then
  if old.organization_id<>p_org or old.site_id<>p_site or old.actor_id<>auth.uid() or old.operation<>p_op or old.detail_hash<>h then raise exception 'event conflict' using errcode='23505';end if;
  return old.receipt;
 end if;
 -- Serialize catalog dependency changes and inventory movements per site.
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_site::text,272));
 if p_op='create' then
  k:=p_detail->>'kind';
  if p_target is not null or k is null or k not in ('customer','contract','team','asset','part','partner','access_profile') or p_detail-'kind'-'label'-'reference'-'parent_id'-'member_id'-'device_id'-'valid_from'-'valid_until'-'amount_fcfa'-'minimum'<>'{}'::jsonb then raise exception 'invalid catalog' using errcode='22023';end if;
  parent:=(p_detail->>'parent_id')::uuid;member:=(p_detail->>'member_id')::uuid;device:=(p_detail->>'device_id')::uuid;d1:=(p_detail->>'valid_from')::date;d2:=(p_detail->>'valid_until')::date;money:=(p_detail->>'amount_fcfa')::bigint;minimum_value:=coalesce((p_detail->>'minimum')::bigint,0);
  if k='contract' and (d1 is null or d2 is null or money is null or not exists(select 1 from public.sec_business_catalog c where c.id=parent and c.organization_id=p_org and c.site_id=p_site and c.kind='customer' and c.state='active')) then raise exception 'contract customer or dates invalid' using errcode='22023';end if;
  if k='team' and not exists(select 1 from public.sec_site_memberships sm join public.sec_memberships m using(organization_id,user_id) where sm.organization_id=p_org and sm.site_id=p_site and sm.user_id=member and sm.active and m.active and m.role in ('owner','manager','operator')) then raise exception 'member denied' using errcode='42501';end if;
  if k='partner' and (d1 is null or d2 is null) then raise exception 'partner authorization dates required' using errcode='22023';end if;
  insert into public.sec_business_catalog(id,organization_id,site_id,kind,label,reference,parent_id,member_id,device_id,valid_from,valid_until,amount_fcfa,minimum,created_by)
  values(p_event,p_org,p_site,k,trim(p_detail->>'label'),p_detail->>'reference',parent,member,device,d1,d2,money,minimum_value,auth.uid()) returning * into row;
 elsif p_op in ('archive','stock_move','revise','contract_assign','contract_release','contract_shift_link','contract_budget_set','contract_cost_commit','contract_cost_release') then
  select * into row from public.sec_business_catalog where id=p_target and organization_id=p_org and site_id=p_site for update;
  if not found then raise exception 'target denied' using errcode='42501';end if;
  if row.state<>'active' then raise exception 'inactive target' using errcode='22023';end if;
  if p_op in ('contract_budget_set','contract_cost_commit','contract_cost_release') then
   if row.kind<>'contract' or jsonb_typeof(p_detail->'reason') is distinct from 'string' then raise exception 'invalid budget request' using errcode='22023';end if;
   link_reason:=trim(p_detail->>'reason');if length(link_reason) not between 1 and 200 or link_reason ~ '[[:cntrl:]]' then raise exception 'invalid budget reason' using errcode='22023';end if;
   select (receipt->>'budget_fcfa')::bigint into budget from public.sec_business_catalog_events where organization_id=p_org and site_id=p_site and target_id=row.id and operation='contract_budget_set' order by created_at desc,id desc limit 1;
   select coalesce(sum((receipt->>'cost_fcfa')::bigint),0) into committed from public.sec_business_catalog_events e where e.organization_id=p_org and e.site_id=p_site and e.target_id=row.id and e.operation='contract_cost_commit' and not exists(select 1 from public.sec_business_catalog_events z where z.organization_id=p_org and z.site_id=p_site and z.target_id=row.id and z.operation='contract_cost_release' and z.receipt->>'cost_id'=e.id::text);
   if p_op in ('contract_budget_set','contract_cost_commit') then
    if p_detail-'amount_fcfa'-'reason'<>'{}'::jsonb or jsonb_typeof(p_detail->'amount_fcfa') is distinct from 'number' or (p_detail->>'amount_fcfa') !~ '^[0-9]+$' then raise exception 'invalid amount' using errcode='22023';end if;
    money:=(p_detail->>'amount_fcfa')::bigint;
    if money not between 1 and 1000000000 then raise exception 'amount range' using errcode='22023';end if;
    if p_op='contract_budget_set' then
     if money<committed then raise exception 'budget below committed' using errcode='22023';end if;budget:=money;
    else
     if budget is null or committed+money>budget or (now() at time zone 'Africa/Douala')::date not between row.valid_from and row.valid_until then raise exception 'budget or contract unavailable' using errcode='22023';end if;committed:=committed+money;cost_ref:=p_event;
    end if;
   else
    if p_detail-'cost_id'-'reason'<>'{}'::jsonb or jsonb_typeof(p_detail->'cost_id') is distinct from 'string' then raise exception 'invalid release' using errcode='22023';end if;
    cost_ref:=(p_detail->>'cost_id')::uuid;
    select * into cost_event from public.sec_business_catalog_events e where e.id=cost_ref and e.organization_id=p_org and e.site_id=p_site and e.target_id=row.id and e.operation='contract_cost_commit' and not exists(select 1 from public.sec_business_catalog_events z where z.organization_id=p_org and z.site_id=p_site and z.target_id=row.id and z.operation='contract_cost_release' and z.receipt->>'cost_id'=e.id::text);
    if not found then raise exception 'cost unavailable' using errcode='42501';end if;
    money:=(cost_event.receipt->>'cost_fcfa')::bigint;committed:=committed-money;
   end if;
  elsif p_op='contract_shift_link' then
   if row.kind<>'team' or p_detail-'assignment_id'-'shift_id'-'reason'<>'{}'::jsonb or jsonb_typeof(p_detail->'assignment_id') is distinct from 'string' or jsonb_typeof(p_detail->'shift_id') is distinct from 'string' or jsonb_typeof(p_detail->'reason') is distinct from 'string' then raise exception 'invalid shift link' using errcode='22023';end if;
   link_reason:=trim(p_detail->>'reason');
   if length(link_reason) not between 1 and 200 or link_reason ~ '[[:cntrl:]]' then raise exception 'invalid link reason' using errcode='22023';end if;
   select * into assignment_event from public.sec_business_catalog_events e where e.id=(p_detail->>'assignment_id')::uuid and e.organization_id=p_org and e.site_id=p_site and e.target_id=row.id and e.operation='contract_assign' and not exists(select 1 from public.sec_business_catalog_events z where z.organization_id=p_org and z.site_id=p_site and z.operation='contract_release' and z.receipt->>'assignment_id'=e.id::text);
   if not found then raise exception 'active assignment denied' using errcode='42501';end if;
   link_id:=(assignment_event.receipt->>'contract_id')::uuid;
   select * into link_row from public.sec_business_catalog where id=link_id and organization_id=p_org and site_id=p_site and kind='contract' and state='active';
   if not found then raise exception 'contract denied' using errcode='42501';end if;
   select * into shift_row from public.sec_shifts where id=(p_detail->>'shift_id')::uuid and organization_id=p_org and site_id=p_site and agent_id=row.member_id for update;
   if not found then raise exception 'shift denied' using errcode='42501';end if;
   if shift_row.state not in ('planned','accepted') or shift_row.starts_at<=clock_timestamp() or (shift_row.starts_at at time zone 'Africa/Douala')::date<link_row.valid_from or ((shift_row.ends_at-interval '1 microsecond') at time zone 'Africa/Douala')::date>link_row.valid_until then raise exception 'shift outside active contract' using errcode='22023';end if;
   if not exists(select 1 from public.sec_site_memberships sm join public.sec_memberships m using(organization_id,user_id) where sm.organization_id=p_org and sm.site_id=p_site and sm.user_id=row.member_id and sm.active and m.active and m.role in ('owner','manager','operator')) then raise exception 'member denied' using errcode='42501';end if;
   if exists(select 1 from public.sec_business_catalog_events where organization_id=p_org and site_id=p_site and operation='contract_shift_link' and receipt->>'shift_id'=shift_row.id::text) then raise exception 'shift already linked' using errcode='23505';end if;
  elsif p_op in ('contract_assign','contract_release') then
   if row.kind<>'team' or p_detail-'contract_id'-'reason'<>'{}'::jsonb or jsonb_typeof(p_detail->'contract_id') is distinct from 'string' or jsonb_typeof(p_detail->'reason') is distinct from 'string' then raise exception 'invalid assignment' using errcode='22023';end if;
   link_id:=(p_detail->>'contract_id')::uuid;link_reason:=trim(p_detail->>'reason');
   if length(link_reason) not between 1 and 200 or link_reason ~ '[[:cntrl:]]' then raise exception 'invalid assignment reason' using errcode='22023';end if;
   select * into link_row from public.sec_business_catalog where id=link_id and organization_id=p_org and site_id=p_site and kind='contract' for update;
   if not found then raise exception 'contract denied' using errcode='42501';end if;
   select (e.receipt->>'contract_id')::uuid into active_link from public.sec_business_catalog_events e where e.organization_id=p_org and e.site_id=p_site and e.target_id=row.id and e.operation='contract_assign' and not exists(select 1 from public.sec_business_catalog_events z where z.organization_id=p_org and z.site_id=p_site and z.target_id=row.id and z.operation='contract_release' and z.receipt->>'assignment_id'=e.id::text);
   if p_op='contract_assign' then
    if active_link is not null or link_row.state<>'active' or (now() at time zone 'Africa/Douala')::date not between link_row.valid_from and link_row.valid_until then raise exception 'contract unavailable or team already assigned' using errcode='22023';end if;
    if not exists(select 1 from public.sec_site_memberships sm join public.sec_memberships m using(organization_id,user_id) where sm.organization_id=p_org and sm.site_id=p_site and sm.user_id=row.member_id and sm.active and m.active and m.role in ('owner','manager','operator')) then raise exception 'member denied' using errcode='42501';end if;
   elsif active_link is distinct from link_id then raise exception 'no matching active assignment' using errcode='22023';
   elsif exists(select 1 from public.sec_business_catalog_events e join public.sec_shifts s on s.id=(e.receipt->>'shift_id')::uuid and s.organization_id=p_org and s.site_id=p_site where e.organization_id=p_org and e.site_id=p_site and e.target_id=row.id and e.operation='contract_shift_link' and e.receipt->>'contract_id'=link_id::text and s.state in ('planned','accepted')) then raise exception 'linked shifts still open' using errcode='22023';end if;
  elsif p_op='archive' then
   if p_detail<>'{}'::jsonb or exists(select 1 from public.sec_business_catalog_events e where e.organization_id=p_org and e.site_id=p_site and e.target_id=row.id and e.operation='contract_cost_commit' and not exists(select 1 from public.sec_business_catalog_events z where z.organization_id=p_org and z.site_id=p_site and z.target_id=row.id and z.operation='contract_cost_release' and z.receipt->>'cost_id'=e.id::text)) or (row.kind='part' and row.quantity<>0) or exists(select 1 from public.sec_business_catalog where parent_id=row.id and state='active') or exists(select 1 from public.sec_business_catalog_events e where e.organization_id=p_org and e.site_id=p_site and e.operation='contract_assign' and (e.target_id=row.id or e.receipt->>'contract_id'=row.id::text) and not exists(select 1 from public.sec_business_catalog_events z where z.organization_id=p_org and z.site_id=p_site and z.target_id=e.target_id and z.operation='contract_release' and z.receipt->>'assignment_id'=e.id::text)) then raise exception 'active dependencies or stock' using errcode='22023';end if;
   update public.sec_business_catalog set state='archived' where id=row.id returning * into row;
  elsif p_op='revise' then
   if p_detail-'label'-'reason'-'expected'-'minimum'-'valid_until'<>'{}'::jsonb or jsonb_typeof(p_detail->'label') is distinct from 'string' or jsonb_typeof(p_detail->'reason') is distinct from 'string' then raise exception 'invalid revision' using errcode='22023';end if;
   before_revision:=jsonb_build_object('label',row.label,'minimum',row.minimum,'valid_until',row.valid_until);
   if p_detail->'expected' is distinct from before_revision then raise exception 'stale revision' using errcode='40001';end if;
   new_label:=trim(p_detail->>'label');revision_reason:=trim(p_detail->>'reason');minimum_value:=row.minimum;new_until:=row.valid_until;
   if length(new_label) not between 1 and 120 or length(revision_reason) not between 1 and 200 then raise exception 'invalid revision text' using errcode='22023';end if;
   if p_detail?'minimum' then
    if row.kind<>'part' or jsonb_typeof(p_detail->'minimum') is distinct from 'number' or (p_detail->>'minimum') !~ '^[0-9]+$' then raise exception 'invalid minimum' using errcode='22023';end if;
    minimum_value:=(p_detail->>'minimum')::bigint;if minimum_value not between 0 and 100000000 then raise exception 'invalid minimum' using errcode='22023';end if;
   end if;
   if p_detail?'valid_until' then
    if row.kind not in ('contract','partner','asset') or row.valid_until is null or jsonb_typeof(p_detail->'valid_until') is distinct from 'string' or (p_detail->>'valid_until') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'invalid extension' using errcode='22023';end if;
    new_until:=(p_detail->>'valid_until')::date;if new_until<row.valid_until then raise exception 'extension cannot shorten validity' using errcode='22023';end if;
   end if;
   after_revision:=jsonb_build_object('label',new_label,'minimum',minimum_value,'valid_until',new_until);
   if before_revision=after_revision then raise exception 'no revision' using errcode='22023';end if;
   update public.sec_business_catalog set label=new_label,minimum=minimum_value,valid_until=new_until where id=row.id returning * into row;
  else
   if row.kind<>'part' or p_detail-'delta'-'reason'<>'{}'::jsonb or jsonb_typeof(p_detail->'delta') is distinct from 'number' or (p_detail->>'delta') !~ '^-?[0-9]+$' or length(trim(coalesce(p_detail->>'reason',''))) not between 1 and 200 then raise exception 'invalid stock movement' using errcode='22023';end if;
   delta:=(p_detail->>'delta')::bigint;
   if delta=0 or delta not between -100000000 and 100000000 or row.quantity+delta not between 0 and 100000000 then raise exception 'stock unavailable' using errcode='22023';end if;
   update public.sec_business_catalog set quantity=quantity+delta where id=row.id returning * into row;
  end if;
 else raise exception 'unknown operation' using errcode='22023';end if;
 v:=jsonb_build_object('event_id',p_event,'organization_id',p_org,'site_id',p_site,'actor_id',auth.uid(),'operation',p_op,'target_id',row.id,'kind',row.kind,'state',row.state,'quantity',row.quantity,'below_minimum',row.kind='part' and row.quantity<=row.minimum,'physical_access',false);
 if p_op in ('contract_assign','contract_release') then v:=v||jsonb_build_object('contract_id',link_id,'member_id',row.member_id,'assignment_state',case when p_op='contract_assign' then 'assigned' else 'released' end,'assignment_id',case when p_op='contract_assign' then p_event else (select e.id from public.sec_business_catalog_events e where e.organization_id=p_org and e.site_id=p_site and e.target_id=row.id and e.operation='contract_assign' and not exists(select 1 from public.sec_business_catalog_events z where z.organization_id=p_org and z.site_id=p_site and z.target_id=row.id and z.operation='contract_release' and z.receipt->>'assignment_id'=e.id::text)) end,'reason',link_reason);end if;
 if p_op in ('contract_budget_set','contract_cost_commit','contract_cost_release') then v:=v||jsonb_build_object('budget_fcfa',budget,'committed_fcfa',committed,'remaining_fcfa',budget-committed,'cost_id',cost_ref,'cost_fcfa',case when p_op<>'contract_budget_set' then money end,'reason',link_reason,'payment_instruction',false);end if;
 if p_op='contract_shift_link' then v:=v||jsonb_build_object('assignment_id',assignment_event.id,'contract_id',link_id,'shift_id',shift_row.id,'member_id',row.member_id,'starts_at',shift_row.starts_at,'ends_at',shift_row.ends_at,'reason',link_reason,'attendance_certified',false);end if;
 if p_op='revise' then v:=v||jsonb_build_object('before',before_revision,'revision',after_revision,'reason',revision_reason);end if;
 insert into public.sec_business_catalog_events(id,organization_id,site_id,actor_id,operation,target_id,delta,detail_hash,receipt) values(p_event,p_org,p_site,auth.uid(),p_op,row.id,delta,h,v);return v;
end $f$;
revoke all on function sec_private.catalog_action(uuid,uuid,uuid,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function sec_private.catalog_action(uuid,uuid,uuid,text,uuid,jsonb) to authenticated;
create function public.sec_catalog_action(p_org uuid,p_site uuid,p_event uuid,p_op text,p_target uuid,p_detail jsonb) returns jsonb language sql security invoker set search_path=pg_catalog as $r$select sec_private.catalog_action(p_org,p_site,p_event,p_op,p_target,p_detail)$r$;
revoke all on function public.sec_catalog_action(uuid,uuid,uuid,text,uuid,jsonb) from public,anon;
grant execute on function public.sec_catalog_action(uuid,uuid,uuid,text,uuid,jsonb) to authenticated;
create or replace view public.sec_audit_timeline with(security_invoker=true) as
 select 'field'::text as source,id,organization_id,site_id,actor_id,operation,coalesce(result->>'state','recorded') as state,created_at,target_id as object_id,'field_rpc'::text as origin,id as correlation_id from public.sec_field_events
 union all select 'service',id,organization_id,site_id,actor_id,operation,coalesce(receipt->>'state','recorded'),created_at,target_id,'service_rpc',id from public.sec_service_action_log
 union all select 'erp',id,organization_id,site_id,actor_id,operation,coalesce(receipt->>'state','recorded'),created_at,target_id,'erp_rpc',id from public.sec_erp_events
 union all select 'support',id,organization_id,site_id,actor_id,operation,coalesce(receipt->>'state','recorded'),created_at,case_id,'support_rpc',id from public.sec_support_events
 union all select 'fire_ack',event_id,organization_id,site_id,actor_id,'acknowledge','recorded',created_at,event_id,'fire_rpc',event_id from public.sec_fire_acknowledgments
 union all select 'admin',id,organization_id,site_id,actor_id,'site_membership',case when enabled then 'enabled' else 'revoked' end,created_at,target_id,'admin_rpc',id from public.sec_site_admin_log
 union all select 'access',id,organization_id,site_id,actor_id,operation,outcome,created_at,object_id,'access_rpc',id from public.sec_access_audit
 union all select 'catalog',id,organization_id,site_id,actor_id,operation,receipt->>'state',created_at,target_id,'catalog_rpc',id from public.sec_business_catalog_events;
create function public.sec_contract_assignments(p_org uuid,p_site uuid,p_team uuid) returns jsonb language plpgsql stable security invoker set search_path=pg_catalog as $ca$
declare v jsonb;begin
 if coalesce(sec_private.field_role(p_org,p_site),'') not in ('owner','manager') or not exists(select 1 from public.sec_business_catalog where id=p_team and organization_id=p_org and site_id=p_site and kind='team') then raise exception 'assignment denied' using errcode='42501';end if;
 select coalesce(jsonb_agg(e.receipt||jsonb_build_object('assignment_state',case when z.id is null then 'assigned' else 'released' end,'release_reason',z.receipt->>'reason','linked_shifts',coalesce(j.linked_shifts,0),'open_shifts',coalesce(j.open_shifts,0),'completed_shifts',coalesce(j.completed_shifts,0),'cancelled_shifts',coalesce(j.cancelled_shifts,0),'scheduled_seconds',coalesce(j.scheduled_seconds,0)) order by e.created_at desc,e.id),'[]'::jsonb) into v from (select * from public.sec_business_catalog_events where organization_id=p_org and site_id=p_site and target_id=p_team and operation='contract_assign' order by created_at desc,id limit 100)e left join public.sec_business_catalog_events z on z.organization_id=p_org and z.site_id=p_site and z.target_id=p_team and z.operation='contract_release' and z.receipt->>'assignment_id'=e.id::text left join lateral(select count(*) linked_shifts,count(*) filter(where s.state in ('planned','accepted')) open_shifts,count(*) filter(where s.state='completed') completed_shifts,count(*) filter(where s.state='cancelled') cancelled_shifts,sum(extract(epoch from s.ends_at-s.starts_at)::bigint) filter(where s.state<>'cancelled') scheduled_seconds from public.sec_business_catalog_events x join public.sec_shifts s on s.id=(x.receipt->>'shift_id')::uuid and s.organization_id=p_org and s.site_id=p_site where x.organization_id=p_org and x.site_id=p_site and x.operation='contract_shift_link' and x.receipt->>'assignment_id'=e.id::text) j on true;
 return jsonb_build_object('organization_id',p_org,'site_id',p_site,'actor_id',auth.uid(),'team_id',p_team,'rows',v,'physical_access',false);
end $ca$;
revoke all on function public.sec_contract_assignments(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.sec_contract_assignments(uuid,uuid,uuid) to authenticated;
create function public.sec_contract_budget(p_org uuid,p_site uuid,p_contract uuid) returns jsonb language plpgsql stable security invoker set search_path=pg_catalog as $budget$
declare cap bigint;used bigint;items jsonb;total bigint;begin
 if coalesce(sec_private.field_role(p_org,p_site),'') not in ('owner','manager') or not exists(select 1 from public.sec_business_catalog where id=p_contract and organization_id=p_org and site_id=p_site and kind='contract') then raise exception 'budget denied' using errcode='42501';end if;
 select (receipt->>'budget_fcfa')::bigint into cap from public.sec_business_catalog_events where organization_id=p_org and site_id=p_site and target_id=p_contract and operation='contract_budget_set' order by created_at desc,id desc limit 1;
 select count(*),coalesce(sum((receipt->>'cost_fcfa')::bigint),0) into total,used from public.sec_business_catalog_events e where e.organization_id=p_org and e.site_id=p_site and e.target_id=p_contract and e.operation='contract_cost_commit' and not exists(select 1 from public.sec_business_catalog_events z where z.organization_id=p_org and z.site_id=p_site and z.target_id=p_contract and z.operation='contract_cost_release' and z.receipt->>'cost_id'=e.id::text);
 select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc,x.cost_id),'[]'::jsonb) into items from (select e.id cost_id,e.created_at,(e.receipt->>'cost_fcfa')::bigint cost_fcfa,e.receipt->>'reason' reason from public.sec_business_catalog_events e where e.organization_id=p_org and e.site_id=p_site and e.target_id=p_contract and e.operation='contract_cost_commit' and not exists(select 1 from public.sec_business_catalog_events z where z.organization_id=p_org and z.site_id=p_site and z.target_id=p_contract and z.operation='contract_cost_release' and z.receipt->>'cost_id'=e.id::text) order by e.created_at desc,e.id limit 100)x;
 return jsonb_build_object('organization_id',p_org,'site_id',p_site,'actor_id',auth.uid(),'contract_id',p_contract,'budget_fcfa',cap,'committed_fcfa',used,'remaining_fcfa',cap-used,'active_count',total,'rows',items,'payment_instruction',false);
end $budget$;
revoke all on function public.sec_contract_budget(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.sec_contract_budget(uuid,uuid,uuid) to authenticated;
commit;
