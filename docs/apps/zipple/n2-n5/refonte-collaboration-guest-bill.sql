-- Candidate read-only guest projection; requires guest-receipt.sql and admission.
-- No identity, payment reference, other guest order ID or item is disclosed.
begin;
create function public.zp_collaboration_guest_bill(p_guest_hash text) returns jsonb
language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare g public.zp_guest_sessions;c public.zp_table_collaboration;own_orders jsonb;groups jsonb;total bigint;unpaid bigint;count_all bigint;count_paid bigint;closed boolean;
begin
 select x.* into g from public.zp_guest_sessions x join public.zp_sites s on s.id=x.site_id and s.org_id=x.org_id
 join public.zp_organizations o on o.id=x.org_id
 where x.token_hash=p_guest_hash and x.expires_at>now() and s.active and o.active;
 if g.id is null or public.zp_operational_plan(g.org_id) is null then raise exception 'DENIED';end if;
 if not exists(select 1 from public.zp_collaboration_activation where table_session_id=g.table_session_id and org_id=g.org_id and site_id=g.site_id) then return jsonb_build_object('enabled',false);end if;
 if not exists(select 1 from public.zp_collaboration_admission where guest_id=g.id and table_session_id=g.table_session_id and org_id=g.org_id and site_id=g.site_id and approved_at is not null) then raise exception 'DENIED';end if;
 if exists(select 1 from public.zp_collaboration_revocations where guest_id=g.id) then raise exception 'DENIED';end if;
 select * into c from public.zp_table_collaboration where table_session_id=g.table_session_id and org_id=g.org_id and site_id=g.site_id;
 if c.table_session_id is null then return jsonb_build_object('enabled',true,'mode',null);end if;
 select closed_at is not null into closed from public.zp_table_sessions where id=g.table_session_id;
 select coalesce(jsonb_agg(jsonb_build_object('id',o.id,'number',o.service_number,'total_xaf',o.total_xaf,'status',o.status,'payment_status',public.zp_credit_status(o.id),'receipt',public.zp_guest_receipt(p_guest_hash,o.id)) order by o.created_at,o.id),'[]'::jsonb)
 into own_orders from public.zp_orders o where o.guest_id=g.id and o.org_id=g.org_id and o.site_id=g.site_id and o.table_session_id=g.table_session_id;
 -- Aggregate only: M2 own scope; M1 table totals; M3 organizer totals, others status only.
 select coalesce(sum(o.total_xaf),0),coalesce(sum(o.total_xaf) filter(where public.zp_credit_status(o.id)='unpaid'),0),count(*),count(*) filter(where public.zp_credit_status(o.id)='paid')
 into total,unpaid,count_all,count_paid from public.zp_orders o where o.org_id=g.org_id and o.site_id=g.site_id and o.table_session_id=g.table_session_id and o.status<>'cancelled' and (c.mode<>'M2' or o.guest_id=g.id);
 -- A grouped settlement summary is not proof that a particular participant paid.
 -- Restrict to groups actually containing an order owned by the requester.
 select coalesce(jsonb_agg(to_jsonb(y) order by y.settled_at,y.group_id),'[]'::jsonb) into groups
 from (select p.id group_id,p.amount_xaf paid_xaf,p.method,p.created_at settled_at,
 (select coalesce(sum(f.amount_xaf),0) from public.zp_cash_outflows f join public.zp_cash_receipts r on r.id=f.source_id and r.org_id=f.org_id and r.site_id=f.site_id where r.payment_group_id=p.id and f.kind='refund' and f.org_id=g.org_id and f.site_id=g.site_id) refunded_xaf
 from public.zp_payment_groups p
 where c.mode in ('M1','M3') and p.org_id=g.org_id and p.site_id=g.site_id and p.table_session_id=g.table_session_id
 and exists(select 1 from public.zp_orders o where o.id=any(p.order_ids) and o.guest_id=g.id and o.org_id=g.org_id and o.site_id=g.site_id and o.table_session_id=g.table_session_id))y;
 return jsonb_build_object('enabled',true,'mode',c.mode,'organizer',coalesce(c.organizer_guest_id=g.id,false),'closed',closed,'own_orders',own_orders,
 'order_count',count_all,'paid_count',count_paid,'ordered_total_xaf',case when c.mode='M3' and c.organizer_guest_id<>g.id then null else total end,
 'groups',groups);
end $f$;
revoke all on function public.zp_collaboration_guest_bill(text) from public,anon,authenticated;
grant execute on function public.zp_collaboration_guest_bill(text) to service_role;
commit;
