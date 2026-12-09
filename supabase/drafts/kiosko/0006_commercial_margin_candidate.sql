-- Local candidate. FIFO analytic allocation, not a statutory ledger or proof of settlement.
-- Reuse ZIPPLE exact ledger / BOOTIK unknown-cost guards. All source movements are declared.
begin;
create function kiosko_private.commercial_margin(p_org uuid,p_app uuid,p_site uuid,p_from date,p_to date)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $body$
declare v jsonb;lo timestamptz;hi timestamptz;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_from is null or p_to is null or not isfinite(p_from) or not isfinite(p_to) or p_to<p_from or p_to-p_from>366 or p_to>(now() at time zone 'Africa/Douala')::date then raise exception 'invalid_period' using errcode='22023';end if;
 lo:=p_from::timestamp at time zone 'Africa/Douala';
 hi:=(p_to+1)::timestamp at time zone 'Africa/Douala';
 -- Match cumulative quantity intervals, never future receipts; historical consumption is included.
 with movements as (
 select product_id,kind,quantity,unit_amount,total,result_version,created_at,
 coalesce(sum(quantity::numeric) filter(where kind='receive') over(partition by product_id order by result_version rows between unbounded preceding and current row),0) as received,
 coalesce(sum(quantity::numeric) filter(where kind='sale') over(partition by product_id order by result_version rows between unbounded preceding and current row),0) as sold
 from kiosko_private.stock_movements where org_id=p_org and app_id=p_app and site_id=p_site and created_at<hi
 ), sales as (
 select * from movements where kind='sale' and created_at>=lo
 ), allocations as (
 select s.product_id,s.result_version,s.quantity,s.total,
 coalesce(sum(greatest(0,least(s.sold,r.received)-greatest(s.sold-s.quantity,r.received-r.quantity))),0) as covered,
 coalesce(sum(case when r.unit_amount=0 then greatest(0,least(s.sold,r.received)-greatest(s.sold-s.quantity,r.received-r.quantity)) else 0 end),0) as unknown_qty,
 coalesce(sum(greatest(0,least(s.sold,r.received)-greatest(s.sold-s.quantity,r.received-r.quantity))*r.unit_amount),0) as cost
 from sales s left join movements r on r.product_id=s.product_id and r.kind='receive' and r.result_version<s.result_version and r.received>s.sold-s.quantity and r.received-r.quantity<s.sold
 group by s.product_id,s.result_version,s.quantity,s.total
 ), agg as (
 select count(*) as lines,coalesce(sum(total),0) as revenue,coalesce(sum(cost),0) as cost,
 count(*) filter(where covered<>quantity or unknown_qty>0) as unknown_lines from allocations
 )
 select jsonb_build_object('org_id',p_org,'app_id',p_app,'site_id',p_site,'period_from',p_from,'period_to',p_to,'basis','fifo_declared_unverified','sales_lines',lines,
 'declared_sales_xaf',revenue::text,'unknown_cost_lines',unknown_lines,
 'declared_cogs_xaf',case when unknown_lines=0 then cost::text else null end,
 'declared_gross_margin_xaf',case when unknown_lines=0 then (revenue-cost)::text else null end,
 'profit_xaf',null,'settlement_verified',false) into v from agg;
 return v;
end;
$body$;
revoke all on function kiosko_private.commercial_margin(uuid,uuid,uuid,date,date) from public,anon,authenticated;
grant execute on function kiosko_private.commercial_margin(uuid,uuid,uuid,date,date) to authenticated;
commit;
