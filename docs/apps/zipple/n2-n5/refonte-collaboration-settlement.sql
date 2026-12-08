-- Candidate adapter after bulk3-credit/cash and refonte-table-collaboration.
-- NOT exposed in the gateway. Existing collection and receipt engine remains authoritative.
begin;
create function public.zp_collaboration_bill(p_access text,p_site uuid,p_session uuid) returns jsonb
language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;c public.zp_table_collaboration;b jsonb;ids jsonb;amount bigint;blocked boolean;
begin
 m:=public.zp_business_actor(p_access,p_site);
 if not public.zp_can_operate(m.id,p_site,'bill') then raise exception 'DENIED';end if;
 select * into c from public.zp_table_collaboration where table_session_id=p_session and org_id=m.org_id and site_id=p_site;
 if c.table_session_id is null then raise exception 'COLLABORATION_REQUIRED';end if;
 b:=public.zp_table_bill(p_access,p_site,p_session);
 -- Do not silently absorb orders transferred across tables, an outstanding credit or split,
 -- an unserved order, or a staff-entered M3 order of uncertain payer.
 select exists(select 1 from public.zp_orders o where o.org_id=m.org_id and o.site_id=p_site and o.status<>'cancelled'
 and (o.table_session_id=p_session or o.billing_session_id=p_session)
 and (o.table_session_id is distinct from p_session or coalesce(o.billing_session_id,o.table_session_id) is distinct from p_session
 or (c.mode='M3' and o.guest_id is distinct from c.organizer_guest_id)
 or public.zp_credit_status(o.id) in ('partial_due','credit_due')
 or (public.zp_credit_status(o.id)='unpaid' and o.status<>'served'))) into blocked;
 select coalesce(jsonb_agg((x->>'id')::uuid order by (x->>'id')::uuid),'[]'::jsonb),coalesce(sum((x->>'total_xaf')::bigint),0)
 into ids,amount from jsonb_array_elements(b->'orders') x where x->>'payment_status'='unpaid' and x->>'status'='served';
 return jsonb_build_object('mode',c.mode,'bill',b,'group_ready',c.mode in ('M1','M3') and not blocked and jsonb_array_length(ids) between 1 and 50 and amount>0,
 'group_order_ids',case when c.mode='M2' or blocked then '[]'::jsonb else ids end,
 'group_due_xaf',case when c.mode='M2' or blocked then null else amount end,'review_required',blocked,
 'can_collect',public.zp_can_operate(m.id,p_site,'cash'));
end $f$;
revoke all on function public.zp_collaboration_bill(text,uuid,uuid) from public,anon,authenticated;
grant execute on function public.zp_collaboration_bill(text,uuid,uuid) to service_role;

-- Separate idempotency marker. The historical group settlement owns the monetary writes.
create table public.zp_collaboration_collections(
 member_id uuid not null,request_id uuid not null,org_id uuid not null,site_id uuid not null,table_session_id uuid not null,group_id uuid not null unique,
 primary key(member_id,request_id),
 foreign key(member_id,org_id) references public.zp_members(id,org_id),
 foreign key(table_session_id,org_id,site_id) references public.zp_table_sessions(id,org_id,site_id),
 foreign key(group_id,org_id,site_id) references public.zp_payment_groups(id,org_id,site_id)
);
alter table public.zp_collaboration_collections enable row level security;
revoke all on public.zp_collaboration_collections from public,anon,authenticated;
grant select,insert on public.zp_collaboration_collections to service_role;
create function public.zp_collaboration_collect(p_access text,p_site uuid,p_cash uuid,p_session uuid,p_request uuid,p_method text,p_amount bigint,p_ref text,p_expected_orders uuid[] default null) returns uuid
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;c public.zp_table_collaboration;q jsonb;ids uuid[];gid uuid;prior public.zp_collaboration_collections;g public.zp_payment_groups;expected uuid[];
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
 if exists(select 1 from public.zp_payment_groups where member_id=m.id and request_id=p_request) then raise exception 'IDEMPOTENCY_CONFLICT';end if;
 q:=public.zp_collaboration_bill(p_access,p_site,p_session);
 if q->>'group_ready'<>'true' or (q->>'group_due_xaf')::bigint is distinct from p_amount then raise exception 'SALE_NOT_SETTLEABLE';end if;
 select array_agg(value::uuid order by value::uuid) into ids from jsonb_array_elements_text(q->'group_order_ids');
 if expected is not null and expected is distinct from ids then raise exception 'COLLABORATION_QUOTE_CHANGED';end if;
 gid:=public.zp_record_group_sale(p_access,p_site,p_cash,p_session,ids,p_request,p_method,p_amount,p_ref);
 insert into public.zp_collaboration_collections(member_id,request_id,org_id,site_id,table_session_id,group_id) values(m.id,p_request,m.org_id,p_site,p_session,gid);
 return gid;
end $f$;
revoke all on function public.zp_collaboration_collect(text,uuid,uuid,uuid,uuid,text,bigint,text,uuid[]) from public,anon,authenticated;
grant execute on function public.zp_collaboration_collect(text,uuid,uuid,uuid,uuid,text,bigint,text,uuid[]) to service_role;
commit;
