-- Candidate read-only role/context evidence independent of order snapshot and payment state.
begin;
create function public.zp_experience_context(p_access text,p_site uuid) returns jsonb
language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;mode public.zp_site_modes;roles jsonb;plan text;
begin
 m:=public.zp_actor(p_access,p_site);
 select * into mode from public.zp_site_modes where site_id=p_site and org_id=m.org_id;
 plan:=public.zp_operational_plan(m.org_id);
 select coalesce(jsonb_agg(g.role order by g.role),'[]'::jsonb) into roles from public.zp_operational_grants g where g.member_id=m.id and g.org_id=m.org_id and g.site_id=p_site;
 return jsonb_build_object('space',mode.space,'bar_enabled',coalesce(mode.bar_enabled,false),'delivery_enabled',coalesce(mode.delivery_enabled,false),
 'configured',mode.site_id is not null,'business_access',plan is not null and (plan<>'ACCESS' or m.role_code='promoteur'),
 'role',m.role_code,'operation_roles',roles);
end $f$;
revoke all on function public.zp_experience_context(text,uuid) from public,anon,authenticated;
grant execute on function public.zp_experience_context(text,uuid) to service_role;
-- Separate candidate delegations: never alter zp_can_operate, zp_erp_actor or commercial offers.
create table public.zp_specialist_grants(
 org_id uuid not null,site_id uuid not null,member_id uuid not null,role text not null check(role in ('stock','plonge','security','accountant','sales')),
 granted_by uuid not null,granted_at timestamptz not null default now(),
 primary key(site_id,member_id,role),
 foreign key(site_id,org_id) references public.zp_site_modes(site_id,org_id),
 foreign key(member_id,org_id) references public.zp_members(id,org_id),
 foreign key(granted_by,org_id) references public.zp_members(id,org_id)
);
create table public.zp_specialist_grant_events(
 id uuid primary key default gen_random_uuid(),org_id uuid not null,site_id uuid not null,member_id uuid not null,
 role text not null check(role in ('stock','plonge','security','accountant','sales')),enabled boolean not null,actor_id uuid not null,created_at timestamptz not null default now(),
 foreign key(site_id,org_id) references public.zp_site_modes(site_id,org_id),
 foreign key(member_id,org_id) references public.zp_members(id,org_id),
 foreign key(actor_id,org_id) references public.zp_members(id,org_id)
);
alter table public.zp_specialist_grants enable row level security;
alter table public.zp_specialist_grant_events enable row level security;
revoke all on public.zp_specialist_grants,public.zp_specialist_grant_events from public,anon,authenticated;
grant select,insert,delete on public.zp_specialist_grants to service_role;
grant select,insert on public.zp_specialist_grant_events to service_role;
create function public.zp_specialist_grant(p_access text,p_site uuid,p_member uuid,p_role text,p_enabled boolean) returns boolean
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;space text;changed integer;
begin
 m:=public.zp_actor(p_access,p_site);
 if m.role_code<>'promoteur' or p_role is null or p_role not in ('stock','plonge','security','accountant','sales') or p_enabled is null then raise exception 'DENIED';end if;
 -- Serializes grant decisions with site mode changes. Revocation is possible after expiry.
 select sm.space into space from public.zp_site_modes sm where sm.site_id=p_site and sm.org_id=m.org_id for update;
 if space is null then raise exception 'DENIED';end if;
 if p_enabled then
  if public.zp_paid_plan(m.org_id) is distinct from 'PREMIUM' or (p_role in ('plonge','sales') and space<>'restaurant') or not exists(
   select 1 from public.zp_members u join public.zp_site_scopes sc on sc.member_id=u.id and sc.org_id=u.org_id
   where u.id=p_member and u.org_id=m.org_id and sc.site_id=p_site and u.active and not u.reset_pending and u.role_code='staff') then raise exception 'DENIED';end if;
  insert into public.zp_specialist_grants(org_id,site_id,member_id,role,granted_by) values(m.org_id,p_site,p_member,p_role,m.id) on conflict do nothing;
 else
  delete from public.zp_specialist_grants where org_id=m.org_id and site_id=p_site and member_id=p_member and role=p_role;
 end if;
 get diagnostics changed=row_count;
 if changed>0 then insert into public.zp_specialist_grant_events(org_id,site_id,member_id,role,enabled,actor_id) values(m.org_id,p_site,p_member,p_role,p_enabled,m.id);end if;
 return true;
end $f$;
create function public.zp_specialist_workspace(p_access text,p_site uuid) returns jsonb
language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;space text;roles jsonb;stock jsonb:='[]';tasks jsonb:='[]';members jsonb:='[]';grants jsonb:='[]';sites jsonb:='[]';
begin
 m:=public.zp_actor(p_access,p_site);
 select sm.space into space from public.zp_site_modes sm where sm.site_id=p_site and sm.org_id=m.org_id;
 if m.role_code='promoteur' then
  -- Minimal eligible employee list and existing grants, no HR records.
  select coalesce(jsonb_agg(to_jsonb(x) order by x.label,x.id),'[]') into members from (
   select u.id,coalesce(d.display_name,u.login_id) label from public.zp_members u join public.zp_site_scopes sc on sc.member_id=u.id and sc.org_id=u.org_id left join public.zp_profile_details d on d.member_id=u.id
   where sc.site_id=p_site and u.org_id=m.org_id and u.active and not u.reset_pending and u.role_code='staff' order by u.id limit 200)x;
  select coalesce(jsonb_agg(jsonb_build_object('member_id',g.member_id,'role',g.role) order by g.member_id,g.role),'[]') into grants from public.zp_specialist_grants g where g.org_id=m.org_id and g.site_id=p_site and (g.role<>'sales' or space='restaurant');
  -- Multi-site directory uses only the actor's active authorized sites; no financial aggregation.
  select coalesce(jsonb_agg(to_jsonb(x) order by x.name,x.id),'[]') into sites from (
   select s.id,s.name,sm.space from public.zp_sites s join public.zp_site_scopes sc on sc.site_id=s.id and sc.org_id=s.org_id left join public.zp_site_modes sm on sm.site_id=s.id and sm.org_id=s.org_id
   where sc.member_id=m.id and s.org_id=m.org_id and s.active order by s.id limit 200)x;
  return jsonb_build_object('roles','[]'::jsonb,'stock',stock,'tasks',tasks,'members',members,'grants',grants,'sites',sites,'can_grant',coalesce(public.zp_paid_plan(m.org_id)='PREMIUM' and space is not null,false),'space',space);
 end if;
 if m.role_code<>'staff' or public.zp_operational_plan(m.org_id) is distinct from 'PREMIUM' or space is null then
  return jsonb_build_object('roles','[]'::jsonb,'stock',stock,'tasks',tasks,'members',members,'grants',grants,'sites',sites,'can_grant',false,'space',space);
 end if;
 select coalesce(jsonb_agg(g.role order by g.role),'[]') into roles from public.zp_specialist_grants g where g.org_id=m.org_id and g.site_id=p_site and g.member_id=m.id and (g.role not in ('plonge','sales') or space='restaurant');
 if roles ? 'stock' then
  select coalesce(jsonb_agg(to_jsonb(x) order by x.name,x.id),'[]') into stock from (
   select i.id,i.name,i.unit,i.reorder_milli,coalesce((select sum(l.remaining_milli) from public.zp_ingredient_lots l where l.ingredient_id=i.id and l.org_id=m.org_id and l.site_id=p_site and (l.expires_on is null or l.expires_on>=(now() at time zone 'Africa/Douala')::date) and (l.usable_until is null or l.usable_until>now())),0) available_milli
   from public.zp_ingredients i where i.org_id=m.org_id and i.site_id=p_site order by i.name,i.id limit 200)x;
 end if;
 if roles ? 'plonge' or roles ? 'security' then
  -- Reuse assigned work items only. No camera, customer, or unassigned incident data.
  select coalesce(jsonb_agg(to_jsonb(x) order by x.due_at nulls last,x.id),'[]') into tasks from (
   select w.id,w.title,w.detail,w.state,w.due_at,w.category from public.zp_work_items w
   where w.org_id=m.org_id and w.site_id=p_site and w.assignee_id=m.id and w.state in ('open','in_progress')
   and ((roles ? 'security' and w.kind='incident' and w.category='safety') or (roles ? 'plonge' and w.kind in ('objective','incident') and w.category in ('cleaning','plonge')))
   order by w.due_at nulls last,w.id limit 100)x;
 end if;
 return jsonb_build_object('roles',roles,'stock',stock,'tasks',tasks,'members',members,'grants',grants,'sites',sites,'can_grant',false,'space',space);
end $f$;
revoke all on function public.zp_specialist_grant(text,uuid,uuid,text,boolean),public.zp_specialist_workspace(text,uuid) from public,anon,authenticated;
grant execute on function public.zp_specialist_grant(text,uuid,uuid,text,boolean),public.zp_specialist_workspace(text,uuid) to service_role;
-- Specialist operations: use the existing lot/count/gain engines and work item journal.
create table public.zp_specialist_counts(
 id uuid primary key default gen_random_uuid(),org_id uuid not null,site_id uuid not null,member_id uuid not null,request_id uuid not null,
 lot_id uuid not null,expected_milli bigint not null check(expected_milli between 0 and 1000000000),counted_milli bigint not null check(counted_milli between 0 and 1000000000),
 reason text not null check(length(reason) between 5 and 500),state text not null default 'pending' check(state in ('pending','applied','gain_review','rejected')),
 decided_by uuid,decided_at timestamptz,evidence text,result_id uuid,created_at timestamptz not null default now(),
 unique(member_id,request_id),foreign key(lot_id,org_id,site_id) references public.zp_ingredient_lots(id,org_id,site_id),
 foreign key(member_id,org_id) references public.zp_members(id,org_id),foreign key(decided_by,org_id) references public.zp_members(id,org_id)
);
alter table public.zp_specialist_counts enable row level security;
revoke all on public.zp_specialist_counts from public,anon,authenticated;
grant select,insert,update on public.zp_specialist_counts to service_role;
create function public.zp_specialist_actor(p_access text,p_site uuid,p_role text) returns public.zp_members
language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;
begin
 m:=public.zp_business_actor(p_access,p_site);
 if m.role_code<>'staff' or public.zp_operational_plan(m.org_id) is distinct from 'PREMIUM' or not exists(
 select 1 from public.zp_specialist_grants g join public.zp_site_modes sm on sm.site_id=g.site_id and sm.org_id=g.org_id where g.member_id=m.id and g.org_id=m.org_id and g.site_id=p_site and g.role=p_role and (g.role not in ('plonge','sales') or sm.space='restaurant')) then raise exception 'DENIED';end if;
 return m;
end $f$;
create function public.zp_specialist_count_snapshot(p_access text,p_site uuid) returns jsonb
language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;manage boolean;lots jsonb:='[]';observations jsonb:='[]';
begin
 m:=public.zp_business_actor(p_access,p_site);manage:=m.role_code in ('promoteur','manager');
 if not manage then
 m:=public.zp_specialist_actor(p_access,p_site,'stock');
 select coalesce(jsonb_agg(to_jsonb(x) order by x.name,x.lot_label,x.id),'[]') into lots from (
 select l.id,l.ingredient_id,i.name,i.unit,l.lot_label,l.remaining_milli,l.expires_on,l.usable_until
 from public.zp_ingredient_lots l join public.zp_ingredients i on i.id=l.ingredient_id and i.org_id=l.org_id and i.site_id=l.site_id
 where l.org_id=m.org_id and l.site_id=p_site order by i.name,l.lot_label,l.id limit 200)x;
 end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id),'[]') into observations from (
 select c.id,l.lot_label,i.name,i.unit,c.expected_milli,c.counted_milli,c.reason,c.state,c.created_at,c.evidence,
 case when c.state='gain_review' then g.state else null end gain_state
 from public.zp_specialist_counts c join public.zp_ingredient_lots l on l.id=c.lot_id and l.org_id=c.org_id and l.site_id=c.site_id
 join public.zp_ingredients i on i.id=l.ingredient_id and i.org_id=l.org_id and i.site_id=l.site_id
 left join public.zp_inventory_gains g on g.id=c.result_id and g.org_id=c.org_id and g.site_id=c.site_id
 where c.org_id=m.org_id and c.site_id=p_site and (manage or c.member_id=m.id)
 order by c.created_at desc,c.id limit 200)x;
 return jsonb_build_object('lots',lots,'observations',observations,'can_decide',manage);
end $f$;
create function public.zp_specialist_count_submit(p_access text,p_site uuid,p_lot uuid,p_request uuid,p_expected bigint,p_counted bigint,p_reason text) returns uuid
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;l public.zp_ingredient_lots;c public.zp_specialist_counts;rid uuid;why text:=trim(coalesce(p_reason,''));
begin
 m:=public.zp_actor(p_access,p_site);
 perform 1 from public.zp_site_modes where site_id=p_site and org_id=m.org_id for update;
 m:=public.zp_specialist_actor(p_access,p_site,'stock');
 if p_request is null or p_expected is null or p_counted is null or p_expected not between 0 and 1000000000 or p_counted not between 0 and 1000000000 or length(why) not between 5 and 500 then raise exception 'INVALID_INPUT';end if;
 select * into c from public.zp_specialist_counts where member_id=m.id and request_id=p_request;
 if c.id is not null then
 if (c.site_id,c.lot_id,c.expected_milli,c.counted_milli,c.reason) is distinct from (p_site,p_lot,p_expected,p_counted,why) then raise exception 'IDEMPOTENCY_CONFLICT';end if;return c.id;end if;
 select * into l from public.zp_ingredient_lots where id=p_lot and org_id=m.org_id and site_id=p_site for update;
 if l.id is null then raise exception 'DENIED';end if;
 if l.remaining_milli is distinct from p_expected then raise exception 'STALE_INVENTORY_COUNT';end if;
 insert into public.zp_specialist_counts(org_id,site_id,member_id,request_id,lot_id,expected_milli,counted_milli,reason) values(m.org_id,p_site,m.id,p_request,p_lot,p_expected,p_counted,why) returning id into rid;
 return rid;
end $f$;
create function public.zp_specialist_count_decide(p_access text,p_site uuid,p_count uuid,p_decision text,p_evidence text) returns text
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;c public.zp_specialist_counts;next_state text;rid uuid;proof text:=trim(coalesce(p_evidence,''));
begin
 m:=public.zp_erp_actor(p_access,p_site);
 if p_decision is null or p_decision not in ('approved','rejected') or length(proof) not between 5 and 500 then raise exception 'INVALID_INPUT';end if;
 perform 1 from public.zp_site_modes where site_id=p_site and org_id=m.org_id for update;
 select * into c from public.zp_specialist_counts where id=p_count and org_id=m.org_id and site_id=p_site for update;
 if c.id is null then raise exception 'DENIED';end if;
 next_state:=case when p_decision='rejected' then 'rejected' when c.counted_milli>c.expected_milli then 'gain_review' else 'applied' end;
 if c.state<>'pending' then if (c.state,c.evidence) is distinct from (next_state,proof) then raise exception 'IDEMPOTENCY_CONFLICT';end if;return c.state;end if;
 if next_state='applied' then rid:=public.zp_count_lot(p_access,p_site,c.lot_id,c.id,c.expected_milli,c.counted_milli,c.reason);
 elsif next_state='gain_review' then rid:=public.zp_inventory_gain_request(p_access,p_site,c.lot_id,c.id,c.expected_milli,c.counted_milli,c.reason);
 end if;
 update public.zp_specialist_counts set state=next_state,evidence=proof,result_id=rid,decided_by=m.id,decided_at=clock_timestamp() where id=c.id;
 return next_state;
end $f$;
create function public.zp_specialist_task_advance(p_access text,p_site uuid,p_role text,p_work uuid,p_request uuid,p_expected text,p_note text) returns boolean
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;w public.zp_work_items;old public.zp_workspace_requests;payload jsonb;note text:=trim(coalesce(p_note,''));next_state text;
begin
 if p_role is null or p_role not in ('plonge','security') or p_request is null or p_expected is null or p_expected not in ('open','in_progress') or length(note) not between 5 and 1000 then raise exception 'INVALID_INPUT';end if;
 m:=public.zp_actor(p_access,p_site);
 perform 1 from public.zp_sites where id=p_site and org_id=m.org_id for update;
 perform 1 from public.zp_site_modes where site_id=p_site and org_id=m.org_id for update;
 m:=public.zp_specialist_actor(p_access,p_site,p_role);
 select * into w from public.zp_work_items where id=p_work and org_id=m.org_id and site_id=p_site and assignee_id=m.id for update;
 if w.id is null or not ((p_role='security' and w.kind='incident' and w.category='safety') or (p_role='plonge' and w.kind in ('objective','incident') and w.category in ('cleaning','plonge'))) then raise exception 'DENIED';end if;
 payload:=jsonb_build_object('role',p_role,'work_id',p_work,'expected_state',p_expected,'note',note);
 select * into old from public.zp_workspace_requests where member_id=m.id and request_id=p_request;
 if old.request_id is not null then
 if (old.site_id,old.action,old.payload) is distinct from (p_site,'specialist_task_advance',payload) then raise exception 'IDEMPOTENCY_CONFLICT';end if;return true;end if;
 if w.state is distinct from p_expected then raise exception 'INVALID_TRANSITION';end if;
 next_state:=case when p_expected='open' then 'in_progress' else 'done' end;
 update public.zp_work_items set state=next_state,updated_at=clock_timestamp() where id=w.id;
 insert into public.zp_work_messages(work_id,org_id,site_id,member_id,body) values(w.id,m.org_id,p_site,m.id,note);
 insert into public.zp_workspace_requests(member_id,org_id,site_id,request_id,action,payload,outcome) values(m.id,m.org_id,p_site,p_request,'specialist_task_advance',payload,jsonb_build_object('id',w.id,'confirmed',true));
 return true;
end $f$;
revoke all on function public.zp_specialist_actor(text,uuid,text),public.zp_specialist_count_snapshot(text,uuid),public.zp_specialist_count_submit(text,uuid,uuid,uuid,bigint,bigint,text),public.zp_specialist_count_decide(text,uuid,uuid,text,text),public.zp_specialist_task_advance(text,uuid,text,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.zp_specialist_actor(text,uuid,text),public.zp_specialist_count_snapshot(text,uuid),public.zp_specialist_count_submit(text,uuid,uuid,uuid,bigint,bigint,text),public.zp_specialist_count_decide(text,uuid,uuid,text,text),public.zp_specialist_task_advance(text,uuid,text,uuid,uuid,text,text) to service_role;
-- Delegated accounting read: canonical lines and pending sources, never owner permissions.
create function public.zp_accountant_workspace(p_access text,p_site uuid,p_from date,p_to date) returns jsonb
language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;entries jsonb;accounts jsonb;pending jsonb;
begin
 m:=public.zp_specialist_actor(p_access,p_site,'accountant');
 if p_from is null or p_to is null or p_from>p_to or p_to>(now() at time zone 'Africa/Douala')::date or p_to-p_from>365 then raise exception 'INVALID_STATEMENT_PERIOD';end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.entry_date desc,x.id),'[]') into entries from (
 select e.id,e.entry_date,e.journal_code,e.label,e.amount_xaf::text amount_xaf,public.zp_ledger_lines_for(e.id) lines from public.zp_ledger_entries e where e.org_id=m.org_id and e.site_id=p_site and e.entry_date between p_from and p_to order by e.entry_date desc,e.id limit 200)x;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.code),'[]') into accounts from (
 select a.id,a.code,a.label,c.kind,coalesce(sum(case l->>'side' when 'debit' then (l->>'amount_xaf')::numeric else -(l->>'amount_xaf')::numeric end),0)::text balance_xaf
 from public.zp_ledger_accounts a left join public.zp_ledger_classifications c on c.account_id=a.id
 left join lateral (select value l from public.zp_ledger_entries e cross join lateral jsonb_array_elements(public.zp_ledger_lines_for(e.id)) where e.org_id=m.org_id and e.site_id=p_site and e.entry_date<=p_to and (value->>'account_id')::uuid=a.id) q on true
 where a.org_id=m.org_id and a.site_id=p_site group by a.id,a.code,a.label,c.kind)x;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.entry_date desc,x.source_id),'[]') into pending from (
 select s.source_id,s.kind,s.entry_date,s.amount_xaf::text amount_xaf,s.label from public.zp_ledger_sources s where s.org_id=m.org_id and s.site_id=p_site and s.entry_date between p_from and p_to and not exists(select 1 from public.zp_ledger_entries e where e.org_id=s.org_id and e.site_id=s.site_id and e.source_kind=s.kind and e.source_id=s.source_id) order by s.entry_date desc,s.source_id limit 200)x;
 return jsonb_build_object('accounts',accounts,'entries',entries,'pending',pending,'closed_through',(select max(through_date) from public.zp_ledger_closures where org_id=m.org_id and site_id=p_site),'from',p_from,'to',p_to,'entry_count',(select count(*) from public.zp_ledger_entries where org_id=m.org_id and site_id=p_site and entry_date between p_from and p_to));
end $f$;
-- Continue original multi-site work, no duplicated financial calculations.
create function public.zp_experience_multisite(p_access text,p_site uuid,p_from date,p_to date) returns jsonb
language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;rows jsonb;
begin
 m:=public.zp_business_actor(p_access,p_site);
 if m.role_code<>'promoteur' then raise exception 'DENIED';end if;
 if p_from is null or p_to is null or p_from>p_to or p_to>(now() at time zone 'Africa/Douala')::date or p_to-p_from>365 then raise exception 'INVALID_PERIOD';end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'space',sm.space,'metrics',public.zp_pilotage(p_access,s.id,p_from,p_to)) order by s.name,s.id),'[]') into rows from public.zp_sites s join public.zp_site_scopes sc on sc.site_id=s.id and sc.org_id=s.org_id join public.zp_site_modes sm on sm.site_id=s.id and sm.org_id=s.org_id where s.org_id=m.org_id and sc.member_id=m.id and s.active;
 return jsonb_build_object('sites',rows,'from',p_from,'to',p_to);
end $f$;
revoke all on function public.zp_accountant_workspace(text,uuid,date,date),public.zp_experience_multisite(text,uuid,date,date) from public,anon,authenticated;
grant execute on function public.zp_accountant_workspace(text,uuid,date,date),public.zp_experience_multisite(text,uuid,date,date) to service_role;
-- Commercial: explicit customer portfolio, using existing CRM contacts and followups.
create table public.zp_sales_portfolios(
 org_id uuid not null,site_id uuid not null,member_id uuid not null,customer_id uuid not null,assigned_by uuid not null,created_at timestamptz not null default now(),
 primary key(site_id,member_id,customer_id),foreign key(site_id,org_id) references public.zp_site_modes(site_id,org_id),foreign key(member_id,org_id) references public.zp_members(id,org_id),foreign key(customer_id,org_id) references public.zp_customers(id,org_id),foreign key(assigned_by,org_id) references public.zp_members(id,org_id)
);
alter table public.zp_sales_portfolios enable row level security;
revoke all on public.zp_sales_portfolios from public,anon,authenticated;
grant select,insert,delete on public.zp_sales_portfolios to service_role;
-- Auditable changes only; duplicate requests produce no extra event.
create table public.zp_sales_portfolio_events(
 id uuid primary key default gen_random_uuid(),org_id uuid not null,site_id uuid not null,member_id uuid not null,customer_id uuid not null,actor_id uuid not null,enabled boolean not null,created_at timestamptz not null default now(),
 foreign key(site_id,org_id) references public.zp_site_modes(site_id,org_id),foreign key(member_id,org_id) references public.zp_members(id,org_id),foreign key(customer_id,org_id) references public.zp_customers(id,org_id),foreign key(actor_id,org_id) references public.zp_members(id,org_id)
);
alter table public.zp_sales_portfolio_events enable row level security;
revoke all on public.zp_sales_portfolio_events from public,anon,authenticated;
grant select,insert on public.zp_sales_portfolio_events to service_role;
create function public.zp_sales_workspace(p_access text,p_site uuid) returns jsonb
language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;customers jsonb;followups jsonb;objectives jsonb;assignments jsonb;employees jsonb;manage boolean;
begin
 m:=public.zp_business_actor(p_access,p_site);manage:=m.role_code in ('promoteur','manager');
 if not exists(select 1 from public.zp_site_modes sm where sm.site_id=p_site and sm.org_id=m.org_id and sm.space='restaurant') then raise exception 'DENIED';end if;
 if manage then
 select coalesce(jsonb_agg(to_jsonb(x) order by x.display_name,x.id),'[]') into customers from (
 select c.id,c.display_name from public.zp_customers c where c.org_id=m.org_id and (exists(select 1 from public.zp_customer_order_links l where l.customer_id=c.id and l.org_id=m.org_id and l.site_id=p_site) or exists(select 1 from public.zp_customer_followups f where f.customer_id=c.id and f.org_id=m.org_id and f.site_id=p_site) or exists(select 1 from public.zp_sales_portfolios p where p.customer_id=c.id and p.org_id=m.org_id and p.site_id=p_site)) order by c.display_name,c.id limit 200)x;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.label,x.id),'[]') into employees from (select u.id,coalesce(d.display_name,u.login_id) label from public.zp_specialist_grants g join public.zp_members u on u.id=g.member_id and u.org_id=g.org_id join public.zp_site_scopes sc on sc.member_id=u.id and sc.org_id=u.org_id and sc.site_id=g.site_id left join public.zp_profile_details d on d.member_id=u.id where g.org_id=m.org_id and g.site_id=p_site and g.role='sales' and u.active and not u.reset_pending and u.role_code='staff')x;
 select coalesce(jsonb_agg(jsonb_build_object('customer_id',p.customer_id,'member_id',p.member_id) order by p.customer_id,p.member_id),'[]') into assignments from public.zp_sales_portfolios p where p.org_id=m.org_id and p.site_id=p_site;
 return jsonb_build_object('manage',true,'customers',customers,'employees',employees,'assignments',assignments,'followups','[]'::jsonb,'objectives','[]'::jsonb);
 end if;
 m:=public.zp_specialist_actor(p_access,p_site,'sales');
 select coalesce(jsonb_agg(to_jsonb(x) order by x.display_name,x.id),'[]') into customers from (
 select c.id,c.display_name,c.phone from public.zp_sales_portfolios p join public.zp_customers c on c.id=p.customer_id and c.org_id=p.org_id where p.org_id=m.org_id and p.site_id=p_site and p.member_id=m.id order by c.display_name,c.id limit 200)x;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.completed_at nulls first,x.due_on,x.id),'[]') into followups from (
 select f.id,f.customer_id,f.title,f.channel,f.due_on,f.completed_at from public.zp_customer_followups f join public.zp_sales_portfolios p on p.customer_id=f.customer_id and p.org_id=f.org_id and p.site_id=f.site_id and p.member_id=m.id where f.org_id=m.org_id and f.site_id=p_site and f.member_id=m.id order by f.completed_at nulls first,f.due_on,f.id limit 200)x;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.due_at nulls last,x.id),'[]') into objectives from (
 select w.id,w.title,w.detail,w.state,w.due_at from public.zp_work_items w where w.org_id=m.org_id and w.site_id=p_site and w.assignee_id=m.id and w.kind='objective' order by w.due_at nulls last,w.id limit 100)x;
 return jsonb_build_object('manage',false,'customers',customers,'followups',followups,'objectives',objectives,'employees','[]'::jsonb,'assignments','[]'::jsonb);
end $f$;
create function public.zp_sales_assign(p_access text,p_site uuid,p_member uuid,p_customer uuid,p_enabled boolean) returns boolean
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;changed integer;
begin
 m:=public.zp_erp_actor(p_access,p_site);
 if p_enabled is null then raise exception 'INVALID_INPUT';end if;
 perform 1 from public.zp_site_modes where site_id=p_site and org_id=m.org_id for update;
 if p_enabled then
 if not exists(select 1 from public.zp_site_modes sm where sm.site_id=p_site and sm.org_id=m.org_id and sm.space='restaurant') then raise exception 'DENIED';end if;
 if not exists(select 1 from public.zp_specialist_grants g join public.zp_members u on u.id=g.member_id and u.org_id=g.org_id join public.zp_site_scopes sc on sc.member_id=u.id and sc.org_id=u.org_id and sc.site_id=g.site_id where g.org_id=m.org_id and g.site_id=p_site and g.member_id=p_member and g.role='sales' and u.active and not u.reset_pending and u.role_code='staff') or not exists(select 1 from public.zp_customers c where c.id=p_customer and c.org_id=m.org_id and (exists(select 1 from public.zp_customer_order_links l where l.customer_id=c.id and l.org_id=m.org_id and l.site_id=p_site) or exists(select 1 from public.zp_customer_followups f where f.customer_id=c.id and f.org_id=m.org_id and f.site_id=p_site) or exists(select 1 from public.zp_sales_portfolios p where p.customer_id=c.id and p.org_id=m.org_id and p.site_id=p_site))) then raise exception 'DENIED';end if;
 insert into public.zp_sales_portfolios(org_id,site_id,member_id,customer_id,assigned_by) values(m.org_id,p_site,p_member,p_customer,m.id) on conflict do nothing;
 else delete from public.zp_sales_portfolios where org_id=m.org_id and site_id=p_site and member_id=p_member and customer_id=p_customer;end if;
 get diagnostics changed=row_count;
 if changed>0 then insert into public.zp_sales_portfolio_events(org_id,site_id,member_id,customer_id,actor_id,enabled) values(m.org_id,p_site,p_member,p_customer,m.id,p_enabled);end if;
 return true;
end $f$;
create function public.zp_sales_followup(p_access text,p_site uuid,p_customer uuid,p_request uuid,p_title text,p_channel text,p_due date) returns uuid
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;x public.zp_customer_followups;rid uuid;title text:=trim(coalesce(p_title,''));
begin
 m:=public.zp_actor(p_access,p_site);perform 1 from public.zp_site_modes where site_id=p_site and org_id=m.org_id for update;
 m:=public.zp_specialist_actor(p_access,p_site,'sales');
 if not exists(select 1 from public.zp_sales_portfolios p where p.org_id=m.org_id and p.site_id=p_site and p.member_id=m.id and p.customer_id=p_customer) then raise exception 'DENIED';end if;
 if p_request is null or length(title) not between 1 and 160 or p_channel is null or p_channel not in ('telephone','whatsapp','in_person') or p_due is null then raise exception 'INVALID_INPUT';end if;
 select * into x from public.zp_customer_followups where member_id=m.id and request_id=p_request;
 if x.id is not null then if (x.site_id,x.customer_id,x.title,x.channel,x.due_on) is distinct from (p_site,p_customer,title,p_channel,p_due) then raise exception 'IDEMPOTENCY_CONFLICT';end if;return x.id;end if;
 insert into public.zp_customer_followups(org_id,site_id,customer_id,member_id,request_id,title,channel,due_on) values(m.org_id,p_site,p_customer,m.id,p_request,title,p_channel,p_due) returning id into rid;return rid;
end $f$;
create function public.zp_sales_followup_complete(p_access text,p_site uuid,p_followup uuid) returns boolean
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;
begin
 m:=public.zp_actor(p_access,p_site);perform 1 from public.zp_site_modes where site_id=p_site and org_id=m.org_id for update;
 m:=public.zp_specialist_actor(p_access,p_site,'sales');
 update public.zp_customer_followups f set completed_at=coalesce(f.completed_at,now()),completed_by=coalesce(f.completed_by,m.id) where f.id=p_followup and f.org_id=m.org_id and f.site_id=p_site and f.member_id=m.id and exists(select 1 from public.zp_sales_portfolios p where p.org_id=f.org_id and p.site_id=f.site_id and p.member_id=m.id and p.customer_id=f.customer_id);
 if not found then raise exception 'DENIED';end if;return true;
end $f$;
revoke all on function public.zp_sales_workspace(text,uuid),public.zp_sales_assign(text,uuid,uuid,uuid,boolean),public.zp_sales_followup(text,uuid,uuid,uuid,text,text,date),public.zp_sales_followup_complete(text,uuid,uuid) from public,anon,authenticated;
grant execute on function public.zp_sales_workspace(text,uuid),public.zp_sales_assign(text,uuid,uuid,uuid,boolean),public.zp_sales_followup(text,uuid,uuid,uuid,text,text,date),public.zp_sales_followup_complete(text,uuid,uuid) to service_role;
-- Quantity-only stock reception proposal. Approval delegates to canonical quality and procurement engine.
create table public.zp_specialist_receipts(
 id uuid primary key default gen_random_uuid(),org_id uuid not null,site_id uuid not null,member_id uuid not null,request_id uuid not null,purchase_id uuid not null,
 qty_milli bigint not null check(qty_milli between 1 and 1000000000),lot_label text not null check(length(lot_label) between 1 and 100),expires_on date,observation text not null check(length(observation) between 5 and 500),
 state text not null default 'pending' check(state in ('pending','accepted','rejected')),decided_by uuid,decided_at timestamptz,evidence text,quality_id uuid,created_at timestamptz not null default now(),
 unique(member_id,request_id),foreign key(purchase_id,org_id,site_id) references public.zp_purchases(id,org_id,site_id),foreign key(member_id,org_id) references public.zp_members(id,org_id),foreign key(decided_by,org_id) references public.zp_members(id,org_id)
);
alter table public.zp_specialist_receipts enable row level security;
revoke all on public.zp_specialist_receipts from public,anon,authenticated;
grant select,insert,update on public.zp_specialist_receipts to service_role;
create function public.zp_specialist_receipt_snapshot(p_access text,p_site uuid) returns jsonb
language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;manage boolean;orders jsonb;proposals jsonb;
begin
 m:=public.zp_business_actor(p_access,p_site);manage:=m.role_code in ('promoteur','manager');
 if not manage then m:=public.zp_specialist_actor(p_access,p_site,'stock');end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.reference,x.id),'[]') into orders from (
 select p.id,p.reference,i.name,i.unit,p.qty_milli-p.received_milli outstanding_milli
 from public.zp_purchases p join public.zp_ingredients i on i.id=p.ingredient_id and i.org_id=p.org_id and i.site_id=p.site_id
 where p.org_id=m.org_id and p.site_id=p_site and p.received_milli<p.qty_milli order by p.reference,p.id limit 200)x;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id),'[]') into proposals from (
 select r.id,r.purchase_id,p.reference,i.name,i.unit,r.qty_milli,r.lot_label,r.expires_on,r.observation,r.state,r.evidence,r.created_at
 from public.zp_specialist_receipts r join public.zp_purchases p on p.id=r.purchase_id and p.org_id=r.org_id and p.site_id=r.site_id join public.zp_ingredients i on i.id=p.ingredient_id and i.org_id=p.org_id and i.site_id=p.site_id
 where r.org_id=m.org_id and r.site_id=p_site and (manage or r.member_id=m.id) order by r.created_at desc,r.id limit 200)x;
 return jsonb_build_object('orders',orders,'proposals',proposals,'can_decide',manage);
end $f$;
create function public.zp_specialist_receipt_submit(p_access text,p_site uuid,p_purchase uuid,p_request uuid,p_qty bigint,p_label text,p_expires date,p_observation text) returns uuid
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;p public.zp_purchases;r public.zp_specialist_receipts;rid uuid;lbl text:=trim(coalesce(p_label,''));why text:=trim(coalesce(p_observation,''));
begin
 m:=public.zp_actor(p_access,p_site);perform 1 from public.zp_site_modes where site_id=p_site and org_id=m.org_id for update;
 m:=public.zp_specialist_actor(p_access,p_site,'stock');
 if p_request is null or p_qty is null or p_qty not between 1 and 1000000000 or length(lbl) not between 1 and 100 or length(why) not between 5 and 500 then raise exception 'INVALID_INPUT';end if;
 select * into r from public.zp_specialist_receipts where member_id=m.id and request_id=p_request;
 if r.id is not null then if (r.site_id,r.purchase_id,r.qty_milli,r.lot_label,r.expires_on,r.observation) is distinct from (p_site,p_purchase,p_qty,lbl,p_expires,why) then raise exception 'IDEMPOTENCY_CONFLICT';end if;return r.id;end if;
 select * into p from public.zp_purchases where id=p_purchase and org_id=m.org_id and site_id=p_site for update;
 if p.id is null then raise exception 'DENIED';end if;
 if p_qty>p.qty_milli-p.received_milli then raise exception 'RECEIPT_EXCEEDS_PURCHASE';end if;
 insert into public.zp_specialist_receipts(org_id,site_id,member_id,request_id,purchase_id,qty_milli,lot_label,expires_on,observation) values(m.org_id,p_site,m.id,p_request,p_purchase,p_qty,lbl,p_expires,why) returning id into rid;
 return rid;
end $f$;
create function public.zp_specialist_receipt_decide(p_access text,p_site uuid,p_proposal uuid,p_decision text,p_evidence text) returns text
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;r public.zp_specialist_receipts;result jsonb;proof text:=trim(coalesce(p_evidence,''));
begin
 m:=public.zp_erp_actor(p_access,p_site);
 if p_decision is null or p_decision not in ('accepted','rejected') or length(proof) not between 5 and 500 then raise exception 'INVALID_INPUT';end if;
 perform 1 from public.zp_site_modes where site_id=p_site and org_id=m.org_id for update;
 select * into r from public.zp_specialist_receipts where id=p_proposal and org_id=m.org_id and site_id=p_site for update;
 if r.id is null then raise exception 'DENIED';end if;
 if r.state<>'pending' then if (r.state,r.evidence) is distinct from (p_decision,proof) then raise exception 'IDEMPOTENCY_CONFLICT';end if;return r.state;end if;
 -- Rejection here is a rejected observation (not a quality receipt); no physical or financial effect.
 if p_decision='accepted' then
 result:=public.zp_purchase_receive_checked(p_access,p_site,r.purchase_id,r.id,r.qty_milli,r.lot_label,r.expires_on,null,'accepted',proof);
 if result->>'receipt_id' is null or result->>'quality_id' is null then raise exception 'UNCONFIRMED';end if;
 end if;
 update public.zp_specialist_receipts set state=p_decision,evidence=proof,decided_by=m.id,decided_at=clock_timestamp(),quality_id=(result->>'quality_id')::uuid where id=r.id;
 return p_decision;
end $f$;
revoke all on function public.zp_specialist_receipt_snapshot(text,uuid),public.zp_specialist_receipt_submit(text,uuid,uuid,uuid,bigint,text,date,text),public.zp_specialist_receipt_decide(text,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.zp_specialist_receipt_snapshot(text,uuid),public.zp_specialist_receipt_submit(text,uuid,uuid,uuid,bigint,text,date,text),public.zp_specialist_receipt_decide(text,uuid,uuid,text,text) to service_role;
commit;
