-- Adapted from NAXA Services staff break and variable pay approval; ZIPPLE actor and site scope.
begin;
create table public.zp_hr_requests(
 id uuid primary key default gen_random_uuid(),org_id uuid not null,site_id uuid not null,member_id uuid not null,author_id uuid not null,
 kind text not null check(kind in ('absence','bonus','commission','advance')),from_day date not null,to_day date not null,
 amount_xaf int,reason text not null check(length(reason) between 5 and 500),created_at timestamptz not null default clock_timestamp(),
 check(to_day>=from_day and to_day-from_day<=365),check((kind='absence' and amount_xaf is null) or (kind<>'absence' and amount_xaf is not null and amount_xaf>0)),
 unique(id,org_id,site_id),foreign key(site_id,org_id) references public.zp_sites(id,org_id),foreign key(member_id,org_id) references public.zp_members(id,org_id),foreign key(author_id,org_id) references public.zp_members(id,org_id));
create table public.zp_hr_decisions(
 request_id uuid primary key,org_id uuid not null,site_id uuid not null,actor_id uuid not null,decision text not null check(decision in ('approved','rejected','cancelled')),
 reason text not null check(length(reason) between 5 and 500),created_at timestamptz not null default clock_timestamp(),
 foreign key(request_id,org_id,site_id) references public.zp_hr_requests(id,org_id,site_id),foreign key(actor_id,org_id) references public.zp_members(id,org_id));
alter table public.zp_hr_requests enable row level security;
alter table public.zp_hr_decisions enable row level security;
revoke all on public.zp_hr_requests,public.zp_hr_decisions from public,anon,authenticated;
grant select,insert on public.zp_hr_requests,public.zp_hr_decisions to service_role;
create function public.zp_hr_snapshot(p_access text,p_site uuid) returns jsonb language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;manage boolean;owner boolean;begin
 m:=public.zp_business_actor(p_access,p_site);manage:=m.role_code in ('promoteur','manager');owner:=m.role_code='promoteur';
 return jsonb_build_object('member_id',m.id,'can_manage',manage,'can_approve_pay',owner,
 'members',case when manage then coalesce((select jsonb_agg(to_jsonb(q) order by q.label) from (select u.id,coalesce(p.display_name,u.login_id) label from public.zp_site_scopes s join public.zp_members u on u.id=s.member_id and u.org_id=s.org_id left join public.zp_profile_details p on p.member_id=u.id where s.org_id=m.org_id and s.site_id=p_site and u.active and not u.reset_pending order by u.id limit 200)q),'[]') else '[]'::jsonb end,
 'rows',coalesce((select jsonb_agg(to_jsonb(q) order by q.created_at desc) from (select x.id,x.kind,x.member_id,coalesce(p.display_name,u.login_id) label,x.author_id,x.from_day,x.to_day,x.amount_xaf,x.reason,x.created_at,coalesce(d.decision,'pending') state,d.reason decision_reason,d.actor_id,d.created_at decided_at from public.zp_hr_requests x join public.zp_members u on u.id=x.member_id left join public.zp_profile_details p on p.member_id=u.id left join public.zp_hr_decisions d on d.request_id=x.id where x.org_id=m.org_id and x.site_id=p_site and (x.member_id=m.id or x.author_id=m.id or owner or (manage and x.kind='absence')) order by x.created_at desc limit 200)q),'[]'));
end $f$;
create function public.zp_hr_write(p_access text,p_site uuid,p_action text,p_request uuid,p_payload jsonb) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;old public.zp_workspace_requests;x public.zp_hr_requests;target uuid;k text;why text;lo date;hi date;amount int;decision_code text;rid uuid;outcome jsonb;manage boolean;begin
 m:=public.zp_business_actor(p_access,p_site);manage:=m.role_code in ('promoteur','manager');
 if p_request is null or p_payload is null or jsonb_typeof(p_payload)<>'object' or length(p_payload::text)>4000 then raise exception 'INVALID_INPUT';end if;
 perform 1 from public.zp_sites where id=p_site and org_id=m.org_id for update;
 select * into old from public.zp_workspace_requests where member_id=m.id and request_id=p_request;
 if old.request_id is not null then if (old.site_id,old.action,old.payload) is distinct from (p_site,'hr:'||p_action,p_payload) then raise exception 'IDEMPOTENCY_CONFLICT';end if;return old.outcome;end if;
 why:=trim(coalesce(p_payload->>'reason',''));if length(why) not between 5 and 500 then raise exception 'INVALID_INPUT';end if;
 if p_action='submit' then
 k:=p_payload->>'kind';target:=coalesce(nullif(p_payload->>'member_id','')::uuid,m.id);lo:=(p_payload->>'from_day')::date;hi:=(p_payload->>'to_day')::date;amount:=nullif(p_payload->>'amount_xaf','')::int;
 if k is null or k not in ('absence','bonus','commission','advance') or lo is null or hi is null or hi<lo or hi-lo>365 or (k='absence' and amount is not null) or (k<>'absence' and (amount is null or amount<=0)) then raise exception 'INVALID_INPUT';end if;
 if (not manage and (target<>m.id or k<>'absence')) or not exists(select 1 from public.zp_site_scopes s join public.zp_members u on u.id=s.member_id and u.org_id=s.org_id where s.site_id=p_site and s.org_id=m.org_id and s.member_id=target and u.active and not u.reset_pending) then raise exception 'DENIED';end if;
 perform 1 from public.zp_members where id=target and org_id=m.org_id for update;
 if k='absence' and exists(select 1 from public.zp_hr_requests q left join public.zp_hr_decisions d on d.request_id=q.id where q.org_id=m.org_id and q.member_id=target and q.kind='absence' and coalesce(d.decision,'pending') in ('pending','approved') and q.from_day<=hi and q.to_day>=lo) then raise exception 'ABSENCE_OVERLAP';end if;
 insert into public.zp_hr_requests(org_id,site_id,member_id,author_id,kind,from_day,to_day,amount_xaf,reason) values(m.org_id,p_site,target,m.id,k,lo,hi,amount,why) returning id into rid;
 elsif p_action='decide' then
 select * into x from public.zp_hr_requests where id=(p_payload->>'id')::uuid and org_id=m.org_id and site_id=p_site for update;
 decision_code:=p_payload->>'decision';if x.id is null or decision_code is null or decision_code not in ('approved','rejected','cancelled') then raise exception 'DENIED';end if;
 if decision_code='cancelled' then if x.author_id<>m.id and not (m.role_code='promoteur' or (manage and x.kind='absence')) then raise exception 'DENIED';end if;
 elsif not (m.role_code='promoteur' or (manage and x.kind='absence')) then raise exception 'DENIED';end if;
 if exists(select 1 from public.zp_hr_decisions d where d.request_id=x.id) then raise exception 'INVALID_TRANSITION';end if;
 insert into public.zp_hr_decisions(request_id,org_id,site_id,actor_id,decision,reason) values(x.id,m.org_id,p_site,m.id,decision_code,why);rid:=x.id;
 else raise exception 'INVALID_INPUT';end if;
 outcome:=jsonb_build_object('id',rid,'confirmed',true);
 insert into public.zp_workspace_requests(member_id,org_id,site_id,request_id,action,payload,outcome) values(m.id,m.org_id,p_site,p_request,'hr:'||p_action,p_payload,outcome);return outcome;
end $f$;
revoke all on function public.zp_hr_snapshot(text,uuid),public.zp_hr_write(text,uuid,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.zp_hr_snapshot(text,uuid),public.zp_hr_write(text,uuid,text,uuid,jsonb) to service_role;
create or replace function public.zp_workspace_inbox(p_access text,p_site uuid) returns jsonb language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;manage boolean;begin
 m:=public.zp_business_actor(p_access,p_site);manage:=m.role_code in ('promoteur','manager');
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc,x.event_key) from (
 select q.*,exists(select 1 from public.zp_inbox_reads r where r.member_id=m.id and r.site_id=p_site and r.event_key=q.event_key) as is_read,
 coalesce((select a.archived from public.zp_inbox_archives a where a.org_id=m.org_id and a.member_id=m.id and a.site_id=p_site and a.event_key=q.event_key),false) as is_archived from (
 select 'work:'||w.id||':'||w.state||':'||extract(epoch from w.updated_at)::text event_key,w.kind code,w.title label,w.updated_at created_at,case w.kind when 'shift' then 'planning' when 'objective' then 'objectives' when 'training' then 'training' when 'incident' then 'incidents' else 'tickets' end target
 from public.zp_work_items w where w.org_id=m.org_id and w.site_id=p_site and (manage or w.author_id=m.id or w.assignee_id=m.id) and w.kind<>'ticket'
 union all select e.event_key,'ticket_'||e.state,w.title,e.created_at,'tickets' from public.zp_ticket_events e join public.zp_work_items w on (w.id,w.org_id,w.site_id)=(e.work_id,e.org_id,e.site_id) where e.org_id=m.org_id and e.site_id=p_site and (manage or w.author_id=m.id or w.assignee_id=m.id)
 union all select 'message:'||v.id,'message',w.title,v.created_at,case w.kind when 'shift' then 'planning' when 'objective' then 'objectives' when 'training' then 'training' when 'incident' then 'incidents' else 'tickets' end from public.zp_work_messages v join public.zp_work_items w on w.id=v.work_id where v.org_id=m.org_id and v.site_id=p_site and v.member_id<>m.id and (manage or w.author_id=m.id or w.assignee_id=m.id)
 union all select 'expense:'||e.id,'expense',e.label,e.created_at,'erp' from public.zp_expense_requests e where manage and e.org_id=m.org_id and e.site_id=p_site and not exists(select 1 from public.zp_expense_decisions d where d.expense_request_id=e.id)
 union all select 'order:'||o.id||':late','late_order',left(o.id::text,8),o.promised_at,'station' from public.zp_orders o where manage and o.org_id=m.org_id and o.site_id=p_site and o.status not in ('served','cancelled') and o.promised_at<now()
 union all select 'order:'||o.id||':ready','ready_order','#'||o.service_number,coalesce(o.promised_at,o.created_at),'station' from public.zp_orders o where o.org_id=m.org_id and o.site_id=p_site and o.status='ready' and (manage or public.zp_can_operate(m.id,p_site,'serve'))
 union all select 'stock:'||i.id||':'||(now() at time zone 'Africa/Douala')::date,'low_stock',i.name,date_trunc('day',now() at time zone 'Africa/Douala') at time zone 'Africa/Douala','erp' from public.zp_ingredients i where manage and i.org_id=m.org_id and i.site_id=p_site and i.reorder_milli>=coalesce((select sum(l.remaining_milli) from public.zp_ingredient_lots l where l.ingredient_id=i.id and l.org_id=m.org_id and l.site_id=p_site and (l.expires_on is null or l.expires_on>=(now() at time zone 'Africa/Douala')::date) and (l.usable_until is null or l.usable_until>now())),0)
 union all select 'cash:'||c.id||':close','cash_close',left(c.id::text,8),c.opened_at,'cash' from public.zp_cash_sessions c where c.org_id=m.org_id and c.site_id=p_site and c.closed_at is null and (c.opened_at at time zone 'Africa/Douala')::date<(now() at time zone 'Africa/Douala')::date and (manage or (public.zp_can_operate(m.id,p_site,'cash') and public.zp_cash_desk_access(m.id,c.id)))
 union all select 'followup:'||f.id,'followup',f.title,f.due_on::timestamp at time zone 'Africa/Douala','crm' from public.zp_customer_followups f where manage and f.org_id=m.org_id and f.site_id=p_site and f.completed_at is null and f.due_on<=(now() at time zone 'Africa/Douala')::date
 union all select 'hr:'||x.id||':'||coalesce(d.decision,'pending'),'hr',case x.kind when 'absence' then 'Absence' when 'bonus' then 'Prime' when 'commission' then 'Commission' else 'Avance' end,coalesce(d.created_at,x.created_at),'hr' from public.zp_hr_requests x left join public.zp_hr_decisions d on d.request_id=x.id where x.org_id=m.org_id and x.site_id=p_site and (x.member_id=m.id or x.author_id=m.id or m.role_code='promoteur' or (manage and x.kind='absence'))
 union all select 'subscription:'||p.id||':expiry','subscription',p.plan,p.ends_at,'billing' from public.zp_subscription_periods p where m.role_code='promoteur' and p.org_id=m.org_id and p.starts_at<=now() and p.ends_at>now() and p.ends_at<=now()+interval '72 hours'
 ) q order by q.created_at desc,q.event_key limit 200)x),'[]'::jsonb);
end $f$;

-- LOYABLE attested backup catalog adapted to ZIPPLE operational/financial site data.
-- Explicit allowlist: never include authentication, credentials, QR secrets, provider tokens,
-- personal notification settings, security grants or subscription/payment-provider entitlements.
create table public.zp_business_backup_manifests(
 id uuid primary key default gen_random_uuid(),org_id uuid not null,site_id uuid not null,member_id uuid not null,
 digest text not null check(digest~'^[a-f0-9]{64}$'),created_at timestamptz not null default now(),
 unique(org_id,site_id,digest),foreign key(site_id,org_id) references public.zp_sites(id,org_id),foreign key(member_id,org_id) references public.zp_members(id,org_id));
create table public.zp_business_backup_restorations(
 id uuid primary key default gen_random_uuid(),manifest_id uuid not null references public.zp_business_backup_manifests(id),
 org_id uuid not null,site_id uuid not null,member_id uuid not null,restored int not null check(restored>0),created_at timestamptz not null default now(),
 foreign key(site_id,org_id) references public.zp_sites(id,org_id),foreign key(member_id,org_id) references public.zp_members(id,org_id));
alter table public.zp_business_backup_manifests enable row level security;
alter table public.zp_business_backup_restorations enable row level security;
revoke all on public.zp_business_backup_manifests,public.zp_business_backup_restorations from public,anon,authenticated;
grant select,insert on public.zp_business_backup_manifests,public.zp_business_backup_restorations to service_role;
create schema if not exists zipple_backup_private;
revoke all on schema zipple_backup_private from public,anon,authenticated;
grant usage on schema zipple_backup_private to service_role;
create function zipple_backup_private.catalog() returns table(ord int,t text,scope_sql text,restorable boolean)
language sql immutable security invoker set search_path=pg_catalog,public as $cat$
values
 (1,'zp_site_modes','x.org_id=$1 and x.site_id=$2',false),
 (2,'zp_suppliers','x.org_id=$1 and x.site_id=$2',true),
 (3,'zp_ingredients','x.org_id=$1 and x.site_id=$2',true),
 (4,'zp_unit_conversions','x.org_id=$1 and x.site_id=$2',true),
 (5,'zp_ledger_accounts','x.org_id=$1 and x.site_id=$2',true),
 (6,'zp_menu_items','x.org_id=$1 and x.site_id=$2',false),
 (7,'zp_zones','x.org_id=$1 and x.site_id=$2',false),
 (8,'zp_reservations','x.org_id=$1 and x.site_id=$2',false),
 (9,'zp_waitlist','x.org_id=$1 and x.site_id=$2',false),
 (10,'zp_category_controls','x.org_id=$1 and x.site_id=$2',false),
 (11,'zp_category_events','x.org_id=$1 and x.site_id=$2',false),
 (12,'zp_price_rules','x.org_id=$1 and x.site_id=$2',false),
 (13,'zp_formula_groups','x.org_id=$1 and x.site_id=$2',false),
 (14,'zp_formula_options','x.org_id=$1 and x.site_id=$2',false),
 (15,'zp_formula_components','x.org_id=$1 and x.site_id=$2',false),
 (16,'zp_catalog_events','x.org_id=$1 and x.site_id=$2',false),
 (17,'zp_substations','x.org_id=$1 and x.site_id=$2',false),
 (18,'zp_station_capacity','x.org_id=$1 and x.site_id=$2',false),
 (19,'zp_station_capacity_events','x.org_id=$1 and x.site_id=$2',false),
 (20,'zp_table_sessions','x.org_id=$1 and x.site_id=$2',false),
 (21,'zp_orders','x.org_id=$1 and x.site_id=$2',false),
 (22,'zp_order_lines','x.org_id=$1 and x.site_id=$2',false),
 (23,'zp_order_events','x.org_id=$1 and x.site_id=$2',false),
 (24,'zp_feedback','x.org_id=$1 and x.site_id=$2',false),
 (25,'zp_feedback_posts','x.org_id=$1 and x.site_id=$2',false),
 (26,'zp_cash_desks','x.org_id=$1 and x.site_id=$2',false),
 (27,'zp_cash_sessions','x.org_id=$1 and x.site_id=$2',false),
 (28,'zp_cash_receipts','x.org_id=$1 and x.site_id=$2',false),
 (29,'zp_cash_tenders','x.org_id=$1 and x.site_id=$2',false),
 (30,'zp_cash_outflows','x.org_id=$1 and x.site_id=$2',false),
 (31,'zp_payment_groups','x.org_id=$1 and x.site_id=$2',false),
 (32,'zp_ingredient_lots','x.org_id=$1 and x.site_id=$2',false),
 (33,'zp_recipe_components','x.org_id=$1 and x.site_id=$2',false),
 (34,'zp_recipe_versions','x.org_id=$1 and x.site_id=$2',false),
 (35,'zp_production_batches','x.org_id=$1 and x.site_id=$2',false),
 (36,'zp_production_consumption','x.org_id=$1 and x.site_id=$2',false),
 (37,'zp_sale_costs','x.org_id=$1 and x.site_id=$2',false),
 (38,'zp_sale_cost_allocations','x.org_id=$1 and x.site_id=$2',false),
 (39,'zp_expenses','x.org_id=$1 and x.site_id=$2',false),
 (40,'zp_converted_receipts','x.org_id=$1 and x.site_id=$2',false),
 (41,'zp_purchases','x.org_id=$1 and x.site_id=$2',false),
 (42,'zp_purchase_receipts','x.org_id=$1 and x.site_id=$2',false),
 (43,'zp_supplier_payments','x.org_id=$1 and x.site_id=$2',false),
 (44,'zp_inventory_counts','x.org_id=$1 and x.site_id=$2',false),
 (45,'zp_purchase_batches','x.org_id=$1 and x.site_id=$2',false),
 (46,'zp_supplier_returns','x.org_id=$1 and x.site_id=$2',false),
 (47,'zp_supplier_refunds','x.org_id=$1 and x.site_id=$2',false),
 (48,'zp_inventory_gains','x.org_id=$1 and x.site_id=$2',false),
 (49,'zp_purchase_conversion_log','x.org_id=$1 and x.site_id=$2',false),
 (50,'zp_intermediate_conversions','x.org_id=$1 and x.site_id=$2',false),
 (51,'zp_braise_yields','x.org_id=$1 and x.site_id=$2',false),
 (52,'zp_braise_losses','x.org_id=$1 and x.site_id=$2',false),
 (53,'zp_preparation_expiry_policies','x.org_id=$1 and x.site_id=$2',false),
 (54,'zp_expired_preparation_losses','x.org_id=$1 and x.site_id=$2',false),
 (55,'zp_prepared_transfers','x.org_id=$1 and (x.source_site=$2 or x.destination_site=$2)',false),
 (56,'zp_direct_sale_rules','x.org_id=$1 and x.site_id=$2',false),
 (57,'zp_direct_sale_allocations','x.org_id=$1 and x.site_id=$2',false),
 (58,'zp_credit_accounts','x.org_id=$1 and x.site_id=$2',false),
 (59,'zp_credit_sales','x.org_id=$1 and x.site_id=$2',false),
 (60,'zp_credit_payments','x.org_id=$1 and x.site_id=$2',false),
 (61,'zp_split_parts','x.org_id=$1 and x.site_id=$2',false),
 (62,'zp_credit_notes','x.org_id=$1 and x.site_id=$2',false),
 (63,'zp_sale_returns','x.org_id=$1 and x.site_id=$2',false),
 (64,'zp_credit_limit_history','x.org_id=$1 and x.site_id=$2',false),
 (65,'zp_credit_followups','x.org_id=$1 and x.site_id=$2',false),
 (66,'zp_ledger_entries','x.org_id=$1 and x.site_id=$2',false),
 (67,'zp_ledger_closures','x.org_id=$1 and x.site_id=$2',false),
 (68,'zp_ledger_classifications','x.org_id=$1 and x.site_id=$2',false),
 (69,'zp_ledger_mapping_versions','x.org_id=$1 and x.site_id=$2',false),
 (70,'zp_treasury_reconciliation','x.org_id=$1 and x.site_id=$2',false),
 (71,'zp_tax_rules','x.org_id=$1 and x.site_id=$2',false),
 (72,'zp_sale_tax_lines','x.org_id=$1 and x.site_id=$2',false),
 (73,'zp_erp_control_policies','x.org_id=$1 and x.site_id=$2',false),
 (74,'zp_purchase_decisions','x.org_id=$1 and x.site_id=$2',false),
 (75,'zp_purchase_quality','x.org_id=$1 and x.site_id=$2',false),
 (76,'zp_expense_requests','x.org_id=$1 and x.site_id=$2',false),
 (77,'zp_expense_decisions','x.org_id=$1 and x.site_id=$2',false),
 (78,'zp_container_accounts','x.org_id=$1 and x.site_id=$2',false),
 (79,'zp_container_events','x.org_id=$1 and x.site_id=$2',false),
 (80,'zp_container_finance','x.org_id=$1 and x.site_id=$2',false),
 (81,'zp_customer_order_links','x.org_id=$1 and x.site_id=$2',false),
 (82,'zp_customer_followups','x.org_id=$1 and x.site_id=$2',false),
 (83,'zp_order_support','x.org_id=$1 and x.site_id=$2',false),
 (84,'zp_loyalty_policies','x.org_id=$1 and x.site_id=$2',false),
 (85,'zp_loyalty_referrals','x.org_id=$1 and x.site_id=$2',false),
 (86,'zp_loyalty_awards','x.org_id=$1 and x.site_id=$2',false),
 (87,'zp_loyalty_benefits','x.org_id=$1 and x.site_id=$2',false),
 (88,'zp_loyalty_redemptions','x.org_id=$1 and x.site_id=$2',false),
 (89,'zp_delivery_zones','x.org_id=$1 and x.site_id=$2',false),
 (90,'zp_delivery_couriers','x.org_id=$1 and x.site_id=$2',false),
 (91,'zp_delivery_missions','x.org_id=$1 and x.site_id=$2',false),
 (92,'zp_delivery_mission_events','x.org_id=$1 and x.site_id=$2',false),
 (93,'zp_delivery_public_requests','x.org_id=$1 and x.site_id=$2',false),
 (94,'zp_work_items','x.org_id=$1 and x.site_id=$2',false),
 (95,'zp_ticket_events','x.org_id=$1 and x.site_id=$2',false),
 (96,'zp_work_messages','x.org_id=$1 and x.site_id=$2',false),
 (97,'zp_hr_requests','x.org_id=$1 and x.site_id=$2',false),
 (98,'zp_hr_decisions','x.org_id=$1 and x.site_id=$2',false),
 (99,'zp_attendance_events','x.org_id=$1 and x.site_id=$2',false),
 (100,'zp_ledger_allocations','exists(select 1 from public.zp_ledger_entries e where e.id=x.entry_id and e.org_id=$1 and e.site_id=$2)',false),
 (101,'zp_ledger_corrections','exists(select 1 from public.zp_ledger_entries e where e.id=x.original_id and e.org_id=$1 and e.site_id=$2)',false)
$cat$;
revoke all on function zipple_backup_private.catalog() from public,anon,authenticated;
grant execute on function zipple_backup_private.catalog() to service_role;
-- The donor's lock is isolated in a non-exposed schema. It accepts no table names from callers.
-- Its only elevated operation is locking this fixed catalog, after rechecking a live owner.
create function zipple_backup_private.lock_catalog(p_access text,p_site uuid) returns void
language plpgsql security definer set search_path=pg_catalog,public as $lock$
declare m public.zp_members;s record;begin
 m:=public.zp_erp_actor(p_access,p_site);if m.role_code<>'promoteur' then raise exception 'DENIED';end if;
 for s in select * from zipple_backup_private.catalog() order by ord loop
 execute format('lock table public.%I in share row exclusive mode nowait',s.t);
 end loop;
end $lock$;
revoke all on function zipple_backup_private.lock_catalog(text,uuid) from public,anon,authenticated;
grant execute on function zipple_backup_private.lock_catalog(text,uuid) to service_role;
-- STABLE keeps all catalog reads on the snapshot of the calling SQL statement.
-- Taking a backup or previewing it must not lock out other sites' writes.
create function zipple_backup_private.read_site(p_org uuid,p_site uuid) returns jsonb
language plpgsql stable security invoker set search_path=pg_catalog,public as $read$
declare entry record;snapshot jsonb:='{}';rows jsonb;
begin
 for entry in select * from zipple_backup_private.catalog() order by ord loop
  execute format('select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),''[]''::jsonb) from public.%I x where %s',entry.t,entry.scope_sql)
  into rows using p_org,p_site;
  snapshot:=snapshot||jsonb_build_object(entry.t,rows);
  if octet_length(snapshot::text)>5000000 then raise exception 'BACKUP_CAPACITY';end if;
 end loop;
 return snapshot;
end $read$;
revoke all on function zipple_backup_private.read_site(uuid,uuid) from public,anon,authenticated;
grant execute on function zipple_backup_private.read_site(uuid,uuid) to service_role;

create function public.zp_business_backup(p_access text,p_site uuid,p_op text,p_payload jsonb)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $bk$
declare m public.zp_members;s record;snap jsonb;live_site jsonb;live jsonb;h text;mid uuid;row_data jsonb;missing int:=0;existing int:=0;n int;inserted int:=0;counts jsonb:='{}';blocked jsonb:='[]';raw text;
begin
 m:=public.zp_erp_actor(p_access,p_site);if m.role_code<>'promoteur' then raise exception 'DENIED';end if;
 if p_op is null or p_op not in ('snapshot','preview','restore') or jsonb_typeof(p_payload) is distinct from 'object' then raise exception 'INVALID_INPUT';end if;
 if p_op='snapshot' then
 snap:=zipple_backup_private.read_site(m.org_id,p_site);
 raw:=snap::text;h:=encode(sha256(convert_to(raw,'UTF8')),'hex');
 insert into public.zp_business_backup_manifests(org_id,site_id,member_id,digest) values(m.org_id,p_site,m.id,h) on conflict(org_id,site_id,digest) do nothing;
 select id into mid from public.zp_business_backup_manifests where org_id=m.org_id and site_id=p_site and digest=h;
 return jsonb_build_object('format',1,'coverage','zipple_site_business_v1','organization',m.org_id,'site',p_site,'manifest_id',mid,'digest',h,'records_text',raw,'created_at',now());
 end if;
 if p_payload->>'organization' is distinct from m.org_id::text or p_payload->>'site' is distinct from p_site::text or p_payload->>'coverage' is distinct from 'zipple_site_business_v1' or p_payload->'format' is distinct from '1'::jsonb or jsonb_typeof(p_payload->'records_text') is distinct from 'string' then raise exception 'DENIED';end if;
 raw:=p_payload->>'records_text';if octet_length(raw)>5000000 then raise exception 'BACKUP_CAPACITY';end if;
 h:=encode(sha256(convert_to(raw,'UTF8')),'hex');mid:=(p_payload->>'manifest_id')::uuid;
 if h is distinct from p_payload->>'digest' or not exists(select 1 from public.zp_business_backup_manifests where id=mid and org_id=m.org_id and site_id=p_site and digest=h) then raise exception 'DOCUMENT_INTEGRITY';end if;
 snap:=raw::jsonb;if jsonb_typeof(snap) is distinct from 'object' or (select count(*) from jsonb_object_keys(snap))<>(select count(*) from zipple_backup_private.catalog()) then raise exception 'INVALID_INPUT';end if;
 if p_op='restore' then
  if p_payload->'confirmed' is distinct from 'true'::jsonb then raise exception 'INVALID_INPUT';end if;
  perform zipple_backup_private.lock_catalog(p_access,p_site);
 end if;
 live_site:=zipple_backup_private.read_site(m.org_id,p_site);
 for s in select * from zipple_backup_private.catalog() order by ord loop
 if jsonb_typeof(snap->s.t) is distinct from 'array' then raise exception 'INVALID_INPUT';end if;
 live:=live_site->s.t;
 if exists(select 1 from jsonb_array_elements(live) l where not exists(select 1 from jsonb_array_elements(snap->s.t) a where a.value=l.value)) then
 return jsonb_build_object('restore_allowed',false,'reason','newer_or_changed_data','collection',s.t,'restored',0);end if;
 n:=jsonb_array_length(snap->s.t)-jsonb_array_length(live);if n<0 then raise exception 'DOCUMENT_INTEGRITY';end if;
 if n>0 and (not s.restorable or exists(select 1 from pg_trigger where tgrelid=to_regclass('public.'||s.t) and not tgisinternal and tgenabled<>'D')) then blocked:=blocked||jsonb_build_array(s.t);end if;
 missing:=missing+n;existing:=existing+jsonb_array_length(live);counts:=counts||jsonb_build_object(s.t,n);
 end loop;
 if jsonb_array_length(blocked)>0 then return jsonb_build_object('restore_allowed',false,'reason','operational_reconciliation_required','blocked',blocked,'collections',counts,'missing',missing,'existing',existing,'restored',0);end if;
 if p_op='preview' then return jsonb_build_object('restore_allowed',true,'missing',missing,'existing',existing,'collections',counts,'restored',0);end if;
 for s in select * from zipple_backup_private.catalog() where restorable order by ord loop
 live:=live_site->s.t;
 for row_data in select a.value from jsonb_array_elements(snap->s.t) a where not exists(select 1 from jsonb_array_elements(live) l where l.value=a.value) loop
 if row_data->>'org_id' is distinct from m.org_id::text or row_data->>'site_id' is distinct from p_site::text then raise exception 'DENIED';end if;
 execute format('insert into public.%I select * from jsonb_populate_record(null::public.%I,$1)',s.t,s.t) using row_data;inserted:=inserted+1;
 end loop;
 end loop;
 -- Validate all collections again, not just the ones written. Constraints stay enabled.
 live_site:=zipple_backup_private.read_site(m.org_id,p_site);
 for s in select * from zipple_backup_private.catalog() order by ord loop
 live:=live_site->s.t;
 if jsonb_array_length(live)<>jsonb_array_length(snap->s.t) or exists(select 1 from jsonb_array_elements(snap->s.t) a where not exists(select 1 from jsonb_array_elements(live) l where l.value=a.value)) then raise exception 'DOCUMENT_INTEGRITY';end if;
 end loop;
 if inserted<>missing then raise exception 'DOCUMENT_INTEGRITY';end if;
 if inserted>0 then insert into public.zp_business_backup_restorations(manifest_id,org_id,site_id,member_id,restored) values(mid,m.org_id,p_site,m.id,inserted);end if;
 return jsonb_build_object('restore_allowed',true,'restored',inserted,'existing',existing,'collections',counts,'notifications_replayed',false);
end $bk$;
revoke all on function public.zp_business_backup(text,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.zp_business_backup(text,uuid,text,jsonb) to service_role;

commit;
