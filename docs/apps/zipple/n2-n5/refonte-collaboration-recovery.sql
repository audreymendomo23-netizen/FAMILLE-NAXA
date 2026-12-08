-- Candidate recovery and reconciliation; never changes order ownership or financial history.
begin;
grant update(organizer_guest_id) on public.zp_table_collaboration to service_role;
create table public.zp_collaboration_recovery_events(
 member_id uuid not null,request_id uuid not null,org_id uuid not null,site_id uuid not null,table_session_id uuid not null,
 previous_guest_id uuid not null,replacement_guest_id uuid not null,reason text not null check(length(reason) between 5 and 500),created_at timestamptz not null default now(),
 primary key(member_id,request_id),
 foreign key(member_id,org_id) references public.zp_members(id,org_id),
 foreign key(table_session_id,org_id,site_id) references public.zp_table_sessions(id,org_id,site_id),
 foreign key(previous_guest_id,org_id,site_id) references public.zp_guest_sessions(id,org_id,site_id),
 foreign key(replacement_guest_id,org_id,site_id) references public.zp_guest_sessions(id,org_id,site_id)
);
alter table public.zp_collaboration_recovery_events enable row level security;
revoke all on public.zp_collaboration_recovery_events from public,anon,authenticated;
grant select,insert on public.zp_collaboration_recovery_events to service_role;
create function public.zp_collaboration_recover(p_access text,p_site uuid,p_session uuid,p_challenge uuid,p_request uuid,p_reason text) returns boolean
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;c public.zp_table_collaboration;a public.zp_collaboration_admission;e public.zp_collaboration_recovery_events;why text:=trim(coalesce(p_reason,''));
begin
 m:=public.zp_business_actor(p_access,p_site);
 if m.role_code not in ('promoteur','manager') or not public.zp_can_operate(m.id,p_site,'table') or p_request is null or length(why) not between 5 and 500 then raise exception 'DENIED';end if;
 perform 1 from public.zp_table_sessions where id=p_session and org_id=m.org_id and site_id=p_site and closed_at is null for update;
 if not found then raise exception 'DENIED';end if;
 perform 1 from public.zp_site_modes where site_id=p_site and org_id=m.org_id for update;
 select * into a from public.zp_collaboration_admission where challenge=p_challenge and table_session_id=p_session and org_id=m.org_id and site_id=p_site;
 if a.guest_id is null or exists(select 1 from public.zp_collaboration_revocations where guest_id=a.guest_id) then raise exception 'DENIED';end if;
 select * into e from public.zp_collaboration_recovery_events where member_id=m.id and request_id=p_request;
 if e.request_id is not null then
  if (e.site_id,e.table_session_id,e.replacement_guest_id,e.reason) is distinct from (p_site,p_session,a.guest_id,why) then raise exception 'IDEMPOTENCY_CONFLICT';end if;
  return true;
 end if;
 select * into c from public.zp_table_collaboration where table_session_id=p_session and org_id=m.org_id and site_id=p_site;
 if c.mode is distinct from 'M3' or c.organizer_guest_id=a.guest_id or not exists(select 1 from public.zp_collaboration_activation where table_session_id=p_session) then raise exception 'DENIED';end if;
 -- After any order, preserve ownership, receipts and payer privacy; staff settles existing orders.
 if exists(select 1 from public.zp_orders where org_id=m.org_id and site_id=p_site and (table_session_id=p_session or billing_session_id=p_session)) then raise exception 'COLLABORATION_RECOVERY_REVIEW';end if;
 if a.approved_at is null or a.expires_at<=now() or not exists(select 1 from public.zp_guest_sessions where id=a.guest_id and table_session_id=p_session and org_id=m.org_id and site_id=p_site and expires_at>now()) then raise exception 'DENIED';end if;
 update public.zp_guest_sessions set expires_at=least(expires_at,now()) where id=c.organizer_guest_id and org_id=m.org_id and site_id=p_site;
 update public.zp_table_collaboration set organizer_guest_id=a.guest_id where table_session_id=p_session;
 insert into public.zp_collaboration_recovery_events(member_id,request_id,org_id,site_id,table_session_id,previous_guest_id,replacement_guest_id,reason) values(m.id,p_request,m.org_id,p_site,p_session,c.organizer_guest_id,a.guest_id,why);
 return true;
end $f$;
-- Durable reconciliation from committed ledger, including closed table/cash sessions.
-- Absence is not proof of failed payment or permission to collect again.
create function public.zp_collaboration_collection_history(p_access text,p_site uuid) returns jsonb
language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;rows jsonb;
begin
 m:=public.zp_business_actor(p_access,p_site);
 if not public.zp_can_operate(m.id,p_site,'cash') then raise exception 'DENIED';end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.settled_at desc,x.group_id),'[]'::jsonb) into rows from (
 select g.id group_id,g.request_id,g.table_session_id,g.amount_xaf,g.method,g.created_at settled_at,t.label table_label
 from public.zp_payment_groups g join public.zp_table_sessions ts on ts.id=g.table_session_id and ts.org_id=g.org_id and ts.site_id=g.site_id
 join public.zp_tables t on t.id=ts.table_id and t.org_id=g.org_id and t.site_id=g.site_id
 join public.zp_collaboration_activation a on a.table_session_id=g.table_session_id and a.org_id=g.org_id and a.site_id=g.site_id
 where g.member_id=m.id and g.org_id=m.org_id and g.site_id=p_site
 order by g.created_at desc,g.id limit 100)x;
 return jsonb_build_object('collections',rows);
end $f$;
revoke all on function public.zp_collaboration_recover(text,uuid,uuid,uuid,uuid,text),public.zp_collaboration_collection_history(text,uuid) from public,anon,authenticated;
grant execute on function public.zp_collaboration_recover(text,uuid,uuid,uuid,uuid,text),public.zp_collaboration_collection_history(text,uuid) to service_role;
-- Approve and replace in one transaction; failure rolls back new admission too.
create function public.zp_collaboration_recover_atomic(p_access text,p_site uuid,p_session uuid,p_challenge uuid,p_request uuid,p_reason text) returns boolean
language plpgsql security invoker set search_path=pg_catalog,public as $f$
begin
 if not public.zp_collaboration_approve(p_access,p_site,p_session,p_challenge) then raise exception 'DENIED';end if;
 return public.zp_collaboration_recover(p_access,p_site,p_session,p_challenge,p_request,p_reason);
end $f$;
revoke all on function public.zp_collaboration_recover_atomic(text,uuid,uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.zp_collaboration_recover_atomic(text,uuid,uuid,uuid,uuid,text) to service_role;
-- Exact scoped lookup of a committed operation, even after cash/table closure.
-- No new collection, no reference disclosure, no assertion of failure when missing.
create function public.zp_collaboration_collection_status(p_access text,p_site uuid,p_request uuid) returns jsonb
language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;v jsonb;
begin
 m:=public.zp_business_actor(p_access,p_site);
 if not public.zp_can_operate(m.id,p_site,'cash') or p_request is null then raise exception 'DENIED';end if;
 select jsonb_build_object('status','confirmed','request_id',c.request_id,'group_id',g.id,'table_session_id',c.table_session_id,'amount_xaf',g.amount_xaf,'method',g.method)
 into v from public.zp_collaboration_collections c
 join public.zp_payment_groups g on g.id=c.group_id and g.org_id=c.org_id and g.site_id=c.site_id and g.member_id=c.member_id and g.request_id=c.request_id and g.table_session_id=c.table_session_id
 where c.member_id=m.id and c.org_id=m.org_id and c.site_id=p_site and c.request_id=p_request;
 return coalesce(v,jsonb_build_object('status','unknown'));
end $f$;
revoke all on function public.zp_collaboration_collection_status(text,uuid,uuid) from public,anon,authenticated;
grant execute on function public.zp_collaboration_collection_status(text,uuid,uuid) to service_role;
-- Durable intention journal for already-received collaborative payments. No new monetary engine.
create table public.zp_collaboration_intents(
 member_id uuid not null,request_id uuid not null,org_id uuid not null,site_id uuid not null,table_session_id uuid not null,cash_id uuid not null,
 order_ids uuid[] not null,method text not null check(method in ('cash','mtn_momo','orange_money','bank','card')),amount_xaf bigint not null check(amount_xaf>0),reference text,
 created_at timestamptz not null default now(),
 primary key(member_id,request_id),
 foreign key(member_id,org_id) references public.zp_members(id,org_id),
 foreign key(table_session_id,org_id,site_id) references public.zp_table_sessions(id,org_id,site_id),
 foreign key(cash_id,org_id,site_id) references public.zp_cash_sessions(id,org_id,site_id)
);
alter table public.zp_collaboration_intents enable row level security;
revoke all on public.zp_collaboration_intents from public,anon,authenticated;
grant select,insert on public.zp_collaboration_intents to service_role;
-- Immutable supervisor release: no monetary mutation, no invented payment failure.
create table public.zp_collaboration_intent_releases(
 member_id uuid not null,request_id uuid not null,org_id uuid not null,site_id uuid not null,
 reviewer_id uuid not null,reason text not null check(length(reason) between 10 and 500),created_at timestamptz not null default now(),
 primary key(member_id,request_id),foreign key(member_id,request_id) references public.zp_collaboration_intents(member_id,request_id),
 foreign key(reviewer_id,org_id) references public.zp_members(id,org_id),foreign key(site_id,org_id) references public.zp_sites(id,org_id)
);
alter table public.zp_collaboration_intent_releases enable row level security;
revoke all on public.zp_collaboration_intent_releases from public,anon,authenticated;
grant select,insert on public.zp_collaboration_intent_releases to service_role;
create function public.zp_collaboration_review_list(p_access text,p_site uuid) returns jsonb
language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;pending jsonb;released jsonb;
begin
 m:=public.zp_business_actor(p_access,p_site);
 if m.role_code not in ('promoteur','manager') or not public.zp_can_operate(m.id,p_site,'cash') then raise exception 'DENIED';end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc,x.request_id),'[]') into pending from (
 select i.member_id,i.request_id,i.table_session_id,t.label table_label,i.amount_xaf,i.method,i.created_at
 from public.zp_collaboration_intents i join public.zp_table_sessions ts on ts.id=i.table_session_id and ts.org_id=i.org_id and ts.site_id=i.site_id join public.zp_tables t on t.id=ts.table_id and t.org_id=i.org_id and t.site_id=i.site_id
 where i.org_id=m.org_id and i.site_id=p_site
 and not exists(select 1 from public.zp_collaboration_collections c where c.member_id=i.member_id and c.request_id=i.request_id)
 and not exists(select 1 from public.zp_collaboration_intent_releases r where r.member_id=i.member_id and r.request_id=i.request_id)
 order by i.created_at desc,i.request_id limit 100)x;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc,x.request_id),'[]') into released from (
 select r.member_id,r.request_id,r.reason,r.created_at,r.reviewer_id from public.zp_collaboration_intent_releases r where r.org_id=m.org_id and r.site_id=p_site order by r.created_at desc,r.request_id limit 100)x;
 return jsonb_build_object('pending',pending,'released',released);
end $f$;
create function public.zp_collaboration_review_release(p_access text,p_site uuid,p_member uuid,p_request uuid,p_no_funds_retained boolean,p_reason text) returns boolean
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;i public.zp_collaboration_intents;r public.zp_collaboration_intent_releases;why text:=trim(coalesce(p_reason,''));
begin
 m:=public.zp_business_actor(p_access,p_site);
 if m.role_code not in ('promoteur','manager') or not public.zp_can_operate(m.id,p_site,'cash') then raise exception 'DENIED';end if;
 if p_no_funds_retained is distinct from true or length(why) not between 10 and 500 then raise exception 'INVALID_INPUT';end if;
 select * into i from public.zp_collaboration_intents where member_id=p_member and request_id=p_request and org_id=m.org_id and site_id=p_site;
 if i.request_id is null then raise exception 'DENIED';end if;
 perform 1 from public.zp_table_sessions where id=i.table_session_id and org_id=m.org_id and site_id=p_site for update;
 perform 1 from public.zp_site_modes where site_id=p_site and org_id=m.org_id for update;
 select * into r from public.zp_collaboration_intent_releases where member_id=p_member and request_id=p_request;
 if r.request_id is not null then if (r.reviewer_id,r.reason) is distinct from (m.id,why) then raise exception 'IDEMPOTENCY_CONFLICT';end if;return true;end if;
 -- An existing receipt or committed collection is never erased or reclassified.
 if exists(select 1 from public.zp_collaboration_collections c where c.member_id=p_member and c.request_id=p_request)
 or exists(select 1 from public.zp_payment_groups g where g.member_id=p_member and g.request_id=p_request)
 or exists(select 1 from public.zp_cash_receipts c where c.org_id=m.org_id and c.site_id=p_site and c.order_id=any(i.order_ids)) then raise exception 'COLLABORATION_REVIEW_REQUIRED';end if;
 insert into public.zp_collaboration_intent_releases(member_id,request_id,org_id,site_id,reviewer_id,reason) values(p_member,p_request,m.org_id,p_site,m.id,why);
 return true;
end $f$;
revoke all on function public.zp_collaboration_review_list(text,uuid),public.zp_collaboration_review_release(text,uuid,uuid,uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.zp_collaboration_review_list(text,uuid),public.zp_collaboration_review_release(text,uuid,uuid,uuid,boolean,text) to service_role;
create function public.zp_collaboration_intent_prepare(p_access text,p_site uuid,p_cash uuid,p_session uuid,p_request uuid,p_method text,p_amount bigint,p_ref text,p_expected_orders uuid[]) returns boolean
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;i public.zp_collaboration_intents;q jsonb;ids uuid[];quoted uuid[];
begin
 m:=public.zp_business_actor(p_access,p_site);
 if not public.zp_can_operate(m.id,p_site,'cash') or p_request is null then raise exception 'DENIED';end if;
 if p_method is null or p_method not in ('cash','mtn_momo','orange_money','bank','card') or p_amount is null or p_amount<=0 or p_expected_orders is null or cardinality(p_expected_orders) not between 1 and 50 then raise exception 'INVALID_GROUP';end if;
 select array_agg(distinct x order by x) into ids from unnest(p_expected_orders)x;
 if cardinality(ids)<>cardinality(p_expected_orders) or array_position(ids,null) is not null then raise exception 'INVALID_GROUP';end if;
 p_ref:=case when p_method='cash' then null else trim(p_ref) end;
 if p_method<>'cash' and (p_ref is null or length(p_ref) not between 4 and 160) then raise exception 'INVALID_GROUP';end if;
 -- Match settlement lock order: table, site, then per-member idempotence.
 perform 1 from public.zp_table_sessions where id=p_session and org_id=m.org_id and site_id=p_site for update;
 if not found then raise exception 'DENIED';end if;
 perform 1 from public.zp_site_modes where site_id=p_site and org_id=m.org_id for update;
 perform pg_advisory_xact_lock(hashtextextended(m.id::text||':zipple-collaboration-intent',0));
 select * into i from public.zp_collaboration_intents where member_id=m.id and request_id=p_request;
 if i.request_id is not null then
  if exists(select 1 from public.zp_collaboration_intent_releases r where r.member_id=m.id and r.request_id=p_request) then raise exception 'COLLABORATION_INTENT_RELEASED';end if;
  if (i.site_id,i.cash_id,i.table_session_id,i.order_ids,i.method,i.amount_xaf,i.reference) is distinct from (p_site,p_cash,p_session,ids,p_method,p_amount,p_ref) then raise exception 'IDEMPOTENCY_CONFLICT';end if;
  return true;
 end if;
 if exists(select 1 from public.zp_collaboration_intents x where x.org_id=m.org_id and x.site_id=p_site and x.table_session_id=p_session and not exists(select 1 from public.zp_collaboration_collections c where c.member_id=x.member_id and c.request_id=x.request_id) and not exists(select 1 from public.zp_collaboration_intent_releases r where r.member_id=x.member_id and r.request_id=x.request_id)) then raise exception 'COLLABORATION_REVIEW_REQUIRED';end if;
 if not exists(select 1 from public.zp_cash_sessions where id=p_cash and org_id=m.org_id and site_id=p_site and closed_at is null) then raise exception 'DENIED';end if;
 q:=public.zp_collaboration_bill(p_access,p_site,p_session);
 select array_agg(value::uuid order by value::uuid) into quoted from jsonb_array_elements_text(q->'group_order_ids');
 if q->>'group_ready' is distinct from 'true' or q->>'can_collect' is distinct from 'true' or (q->>'group_due_xaf')::bigint is distinct from p_amount or quoted is distinct from ids then raise exception 'SALE_NOT_SETTLEABLE';end if;
 insert into public.zp_collaboration_intents(member_id,request_id,org_id,site_id,table_session_id,cash_id,order_ids,method,amount_xaf,reference)
 values(m.id,p_request,m.org_id,p_site,p_session,p_cash,ids,p_method,p_amount,p_ref);
 return true;
end $f$;
create function public.zp_collaboration_intent_resume(p_access text,p_site uuid,p_request uuid) returns uuid
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;i public.zp_collaboration_intents;
begin
 m:=public.zp_business_actor(p_access,p_site);
 if not public.zp_can_operate(m.id,p_site,'cash') then raise exception 'DENIED';end if;
 select * into i from public.zp_collaboration_intents where member_id=m.id and request_id=p_request and org_id=m.org_id and site_id=p_site;
 if i.request_id is null then raise exception 'DENIED';end if;
 -- Existing group settlement verifies live quote, locks table, and ensures idempotence.
 return public.zp_collaboration_collect(p_access,p_site,i.cash_id,i.table_session_id,i.request_id,i.method,i.amount_xaf,i.reference,i.order_ids);
end $f$;
create function public.zp_collaboration_intent_list(p_access text,p_site uuid) returns jsonb
language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;rows jsonb;
begin
 m:=public.zp_business_actor(p_access,p_site);
 if not public.zp_can_operate(m.id,p_site,'cash') then raise exception 'DENIED';end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc,x.request_id),'[]'::jsonb) into rows from (
 select i.request_id,i.table_session_id,i.amount_xaf,i.method,i.created_at
 from public.zp_collaboration_intents i where i.member_id=m.id and i.org_id=m.org_id and i.site_id=p_site
 and not exists(select 1 from public.zp_collaboration_collections c where c.member_id=i.member_id and c.request_id=i.request_id)
 and not exists(select 1 from public.zp_collaboration_intent_releases r where r.member_id=i.member_id and r.request_id=i.request_id)
 order by i.created_at desc,i.request_id limit 100)x;
 return jsonb_build_object('pending',rows);
end $f$;
revoke all on function public.zp_collaboration_intent_prepare(text,uuid,uuid,uuid,uuid,text,bigint,text,uuid[]),public.zp_collaboration_intent_resume(text,uuid,uuid),public.zp_collaboration_intent_list(text,uuid) from public,anon,authenticated;
grant execute on function public.zp_collaboration_intent_prepare(text,uuid,uuid,uuid,uuid,text,bigint,text,uuid[]),public.zp_collaboration_intent_resume(text,uuid,uuid),public.zp_collaboration_intent_list(text,uuid) to service_role;
-- Installed only after the durable intent table exists. Historical settlement and exact committed retries remain intact.
create or replace function public.zp_collaboration_collect(p_access text,p_site uuid,p_cash uuid,p_session uuid,p_request uuid,p_method text,p_amount bigint,p_ref text,p_expected_orders uuid[] default null) returns uuid
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;c public.zp_table_collaboration;q jsonb;ids uuid[];gid uuid;prior public.zp_collaboration_collections;g public.zp_payment_groups;expected uuid[];intent public.zp_collaboration_intents;normalized_ref text;
begin
 m:=public.zp_business_actor(p_access,p_site);
 if not public.zp_can_operate(m.id,p_site,'cash') or p_request is null then raise exception 'DENIED';end if;
 if p_expected_orders is not null then
  select array_agg(distinct x order by x) into expected from unnest(p_expected_orders) x;
  if cardinality(p_expected_orders) not between 1 and 50 or cardinality(expected)<>cardinality(p_expected_orders) or array_position(expected,null) is not null then raise exception 'INVALID_GROUP';end if;
 end if;
 -- Follow existing table->site lock order; serialize quote and existing group settlement.
 perform 1 from public.zp_table_sessions where id=p_session and org_id=m.org_id and site_id=p_site for update;
 if not found then raise exception 'DENIED';end if;
 perform 1 from public.zp_site_modes where site_id=p_site and org_id=m.org_id for update;
 select * into c from public.zp_table_collaboration where table_session_id=p_session and org_id=m.org_id and site_id=p_site;
 if c.table_session_id is null or c.mode='M2' then raise exception 'COLLABORATION_GROUP_DENIED';end if;
 select * into prior from public.zp_collaboration_collections where member_id=m.id and request_id=p_request;
 if prior.group_id is not null then
  if (prior.site_id,prior.table_session_id) is distinct from (p_site,p_session) then raise exception 'IDEMPOTENCY_CONFLICT';end if;
  select * into g from public.zp_payment_groups where id=prior.group_id and org_id=m.org_id and site_id=p_site;
  if expected is not null and expected is distinct from g.order_ids then raise exception 'IDEMPOTENCY_CONFLICT';end if;
  return public.zp_record_group_sale(p_access,p_site,p_cash,p_session,g.order_ids,p_request,p_method,p_amount,p_ref);
 end if;
 -- Every candidate collection path honors the same outstanding intent, including the direct legacy endpoint.
 if exists(select 1 from public.zp_collaboration_intents i where i.org_id=m.org_id and i.site_id=p_site and i.table_session_id=p_session and (i.member_id,i.request_id) is distinct from (m.id,p_request) and not exists(select 1 from public.zp_collaboration_collections x where x.member_id=i.member_id and x.request_id=i.request_id) and not exists(select 1 from public.zp_collaboration_intent_releases r where r.member_id=i.member_id and r.request_id=i.request_id)) then raise exception 'COLLABORATION_REVIEW_REQUIRED';end if;
 select * into intent from public.zp_collaboration_intents where member_id=m.id and request_id=p_request;
 if intent.request_id is not null then
  if exists(select 1 from public.zp_collaboration_intent_releases r where r.member_id=m.id and r.request_id=p_request) then raise exception 'COLLABORATION_INTENT_RELEASED';end if;
  normalized_ref:=case when p_method='cash' then null else trim(p_ref) end;
  if (intent.site_id,intent.table_session_id,intent.cash_id,intent.method,intent.amount_xaf,intent.reference,intent.order_ids) is distinct from (p_site,p_session,p_cash,p_method,p_amount,normalized_ref,expected) then raise exception 'IDEMPOTENCY_CONFLICT';end if;
 end if;
 if exists(select 1 from public.zp_payment_groups where member_id=m.id and request_id=p_request) then raise exception 'IDEMPOTENCY_CONFLICT';end if;
 q:=public.zp_collaboration_bill(p_access,p_site,p_session);
 if q->>'group_ready'<>'true' or (q->>'group_due_xaf')::bigint is distinct from p_amount then raise exception 'SALE_NOT_SETTLEABLE';end if;
 select array_agg(value::uuid order by value::uuid) into ids from jsonb_array_elements_text(q->'group_order_ids');
 if expected is not null and expected is distinct from ids then raise exception 'COLLABORATION_QUOTE_CHANGED';end if;
 gid:=public.zp_record_group_sale(p_access,p_site,p_cash,p_session,ids,p_request,p_method,p_amount,p_ref);
 insert into public.zp_collaboration_collections(member_id,request_id,org_id,site_id,table_session_id,group_id) values(m.id,p_request,m.org_id,p_site,p_session,gid);
 return gid;
end $f$;
-- Released is not a payment confirmation, failure, or refund; scope remains own account/site.
create or replace function public.zp_collaboration_collection_status(p_access text,p_site uuid,p_request uuid) returns jsonb
language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;v jsonb;
begin
 m:=public.zp_business_actor(p_access,p_site);
 if not public.zp_can_operate(m.id,p_site,'cash') or p_request is null then raise exception 'DENIED';end if;
 select jsonb_build_object('status','confirmed','request_id',c.request_id,'group_id',g.id,'table_session_id',c.table_session_id,'amount_xaf',g.amount_xaf,'method',g.method)
 into v from public.zp_collaboration_collections c
 join public.zp_payment_groups g on g.id=c.group_id and g.org_id=c.org_id and g.site_id=c.site_id and g.member_id=c.member_id and g.request_id=c.request_id and g.table_session_id=c.table_session_id
 where c.member_id=m.id and c.org_id=m.org_id and c.site_id=p_site and c.request_id=p_request;
 if v is not null then return v;end if;
 select jsonb_build_object('status','released','request_id',r.request_id,'released_at',r.created_at) into v
 from public.zp_collaboration_intent_releases r where r.member_id=m.id and r.org_id=m.org_id and r.site_id=p_site and r.request_id=p_request;
 return coalesce(v,jsonb_build_object('status','unknown'));
end $f$;

-- Protect all group-payment paths, including the historical group_pay RPC.
-- Existing payment and intent RPCs serialize on site mode; do not add a table lock here.
create function public.zp_collaboration_intent_group_guard() returns trigger
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare i public.zp_collaboration_intents;
begin
 if not exists(select 1 from public.zp_collaboration_activation a where a.org_id=new.org_id and a.site_id=new.site_id and a.table_session_id=new.table_session_id) then return new;end if;
 select * into i from public.zp_collaboration_intents x where x.member_id=new.member_id and x.request_id=new.request_id;
 if i.request_id is not null then
  if exists(select 1 from public.zp_collaboration_intent_releases r where r.member_id=i.member_id and r.request_id=i.request_id) then raise exception 'COLLABORATION_INTENT_RELEASED';end if;
  if (i.org_id,i.site_id,i.table_session_id,i.cash_id,i.order_ids,i.method,i.amount_xaf,i.reference) is distinct from (new.org_id,new.site_id,new.table_session_id,new.cash_id,new.order_ids,new.method,new.amount_xaf,new.reference) then raise exception 'IDEMPOTENCY_CONFLICT';end if;
 end if;
 if exists(select 1 from public.zp_collaboration_intents x where x.org_id=new.org_id and x.site_id=new.site_id and x.table_session_id=new.table_session_id
 and (x.member_id,x.request_id) is distinct from (new.member_id,new.request_id)
 and not exists(select 1 from public.zp_collaboration_collections c where c.member_id=x.member_id and c.request_id=x.request_id)
 and not exists(select 1 from public.zp_collaboration_intent_releases r where r.member_id=x.member_id and r.request_id=x.request_id)) then raise exception 'COLLABORATION_REVIEW_REQUIRED';end if;
 return new;
end $f$;
create trigger zp_collaboration_intent_group_guard before insert on public.zp_payment_groups for each row execute function public.zp_collaboration_intent_group_guard();
-- A matching durable intent must be linked to its group within the same transaction.
-- The collaboration RPC inserts the link after group creation. The old RPC cannot
-- silently commit the money without the link, even with the identical request ID.
create function public.zp_collaboration_intent_commit_guard() returns trigger
language plpgsql security invoker set search_path=pg_catalog,public as $f$
begin
 if exists(select 1 from public.zp_collaboration_intents i where i.member_id=new.member_id and i.request_id=new.request_id and i.org_id=new.org_id and i.site_id=new.site_id and i.table_session_id=new.table_session_id)
 and not exists(select 1 from public.zp_collaboration_collections c where c.member_id=new.member_id and c.request_id=new.request_id and c.org_id=new.org_id and c.site_id=new.site_id and c.table_session_id=new.table_session_id and c.group_id=new.id) then raise exception 'COLLABORATION_REVIEW_REQUIRED';end if;
 return new;
end $f$;
create constraint trigger zp_collaboration_intent_commit_guard after insert on public.zp_payment_groups deferrable initially deferred for each row execute function public.zp_collaboration_intent_commit_guard();
revoke all on function public.zp_collaboration_intent_group_guard(),public.zp_collaboration_intent_commit_guard() from public,anon,authenticated;
grant execute on function public.zp_collaboration_intent_group_guard(),public.zp_collaboration_intent_commit_guard() to service_role;
commit;
