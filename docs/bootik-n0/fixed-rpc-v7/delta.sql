-- F01 candidate ONLY. Review in isolated PostgreSQL first. No client grants; no generic SQL executor.

begin;

create function bootik_rpc_private.bk_r114(p1 uuid, p2 uuid, p3 uuid, p4 bigint) returns jsonb language sql security definer set search_path to pg_catalog as $bootik$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_reserve_activation_attempt($1,$2,$3,$4) as allowed) r
$bootik$;
alter function bootik_rpc_private.bk_r114(uuid, uuid, uuid, bigint) owner to bootik_runtime;
revoke all on function bootik_rpc_private.bk_r114(uuid, uuid, uuid, bigint) from public, anon, authenticated;
grant execute on function bootik_rpc_private.bk_r114(uuid, uuid, uuid, bigint) to service_role;
create function public.bootik_rpc_bk_r114(p1 uuid, p2 uuid, p3 uuid, p4 bigint) returns jsonb language sql security invoker set search_path to pg_catalog as $bootik$ select bootik_rpc_private.bk_r114($1,$2,$3,$4) $bootik$;
revoke all on function public.bootik_rpc_bk_r114(uuid, uuid, uuid, bigint) from public, anon, authenticated;
grant execute on function public.bootik_rpc_bk_r114(uuid, uuid, uuid, bigint) to service_role;

create function bootik_rpc_private.bk_r115(p1 uuid, p2 uuid, p3 uuid, p4 text, p5 bigint, p6 text, p7 text, p8 text) returns jsonb language sql security definer set search_path to pg_catalog as $bootik$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_complete_setup($1,$2,$3,$4,$5,$6,$7,$8) as changed) r
$bootik$;
alter function bootik_rpc_private.bk_r115(uuid, uuid, uuid, text, bigint, text, text, text) owner to bootik_security_runtime;
revoke all on function bootik_rpc_private.bk_r115(uuid, uuid, uuid, text, bigint, text, text, text) from public, anon, authenticated;
grant execute on function bootik_rpc_private.bk_r115(uuid, uuid, uuid, text, bigint, text, text, text) to service_role;
create function public.bootik_rpc_bk_r115(p1 uuid, p2 uuid, p3 uuid, p4 text, p5 bigint, p6 text, p7 text, p8 text) returns jsonb language sql security invoker set search_path to pg_catalog as $bootik$ select bootik_rpc_private.bk_r115($1,$2,$3,$4,$5,$6,$7,$8) $bootik$;
revoke all on function public.bootik_rpc_bk_r115(uuid, uuid, uuid, text, bigint, text, text, text) from public, anon, authenticated;
grant execute on function public.bootik_rpc_bk_r115(uuid, uuid, uuid, text, bigint, text, text, text) to service_role;

create function bootik_rpc_private.bk_r116(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 text, p7 text, p8 text, p9 text) returns jsonb language sql security definer set search_path to pg_catalog as $bootik$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_complete_recovery_v2($1,$2,$3,$4,$5,$6,$7,$8,$9) as completed) r
$bootik$;
alter function bootik_rpc_private.bk_r116(uuid, uuid, uuid, uuid, uuid, text, text, text, text) owner to bootik_security_runtime;
revoke all on function bootik_rpc_private.bk_r116(uuid, uuid, uuid, uuid, uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function bootik_rpc_private.bk_r116(uuid, uuid, uuid, uuid, uuid, text, text, text, text) to service_role;
create function public.bootik_rpc_bk_r116(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 text, p7 text, p8 text, p9 text) returns jsonb language sql security invoker set search_path to pg_catalog as $bootik$ select bootik_rpc_private.bk_r116($1,$2,$3,$4,$5,$6,$7,$8,$9) $bootik$;
revoke all on function public.bootik_rpc_bk_r116(uuid, uuid, uuid, uuid, uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.bootik_rpc_bk_r116(uuid, uuid, uuid, uuid, uuid, text, text, text, text) to service_role;

create function bootik_rpc_private.bk_r117(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 jsonb) returns jsonb language sql security definer set search_path to pg_catalog as $bootik$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_consignment_return($1,$2,$3,$4,$5,$6::jsonb) as data) r
$bootik$;
alter function bootik_rpc_private.bk_r117(uuid, uuid, uuid, uuid, uuid, jsonb) owner to bootik_runtime;
revoke all on function bootik_rpc_private.bk_r117(uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function bootik_rpc_private.bk_r117(uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;
create function public.bootik_rpc_bk_r117(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 jsonb) returns jsonb language sql security invoker set search_path to pg_catalog as $bootik$ select bootik_rpc_private.bk_r117($1,$2,$3,$4,$5,$6) $bootik$;
revoke all on function public.bootik_rpc_bk_r117(uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.bootik_rpc_bk_r117(uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

create function bootik_rpc_private.bk_r118(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 jsonb) returns jsonb language sql security definer set search_path to pg_catalog as $bootik$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_network_trade($1,$2,$3,$4,$5,$6::jsonb) as data) r
$bootik$;
alter function bootik_rpc_private.bk_r118(uuid, uuid, uuid, uuid, uuid, jsonb) owner to bootik_runtime;
revoke all on function bootik_rpc_private.bk_r118(uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function bootik_rpc_private.bk_r118(uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;
create function public.bootik_rpc_bk_r118(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 jsonb) returns jsonb language sql security invoker set search_path to pg_catalog as $bootik$ select bootik_rpc_private.bk_r118($1,$2,$3,$4,$5,$6) $bootik$;
revoke all on function public.bootik_rpc_bk_r118(uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.bootik_rpc_bk_r118(uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

create function bootik_rpc_private.bk_r119(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 jsonb) returns jsonb language sql security definer set search_path to pg_catalog as $bootik$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_network_invitation($1,$2,$3,$4,$5,$6::jsonb) as data) r
$bootik$;
alter function bootik_rpc_private.bk_r119(uuid, uuid, uuid, uuid, uuid, jsonb) owner to bootik_runtime;
revoke all on function bootik_rpc_private.bk_r119(uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function bootik_rpc_private.bk_r119(uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;
create function public.bootik_rpc_bk_r119(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 jsonb) returns jsonb language sql security invoker set search_path to pg_catalog as $bootik$ select bootik_rpc_private.bk_r119($1,$2,$3,$4,$5,$6) $bootik$;
revoke all on function public.bootik_rpc_bk_r119(uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.bootik_rpc_bk_r119(uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

create function bootik_rpc_private.bk_r120(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid) returns jsonb language sql security definer set search_path to pg_catalog as $bootik$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_network_links($1,$2,$3,$4,$5) as data) r
$bootik$;
alter function bootik_rpc_private.bk_r120(uuid, uuid, uuid, uuid, uuid) owner to bootik_runtime;
revoke all on function bootik_rpc_private.bk_r120(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function bootik_rpc_private.bk_r120(uuid, uuid, uuid, uuid, uuid) to service_role;
create function public.bootik_rpc_bk_r120(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid) returns jsonb language sql security invoker set search_path to pg_catalog as $bootik$ select bootik_rpc_private.bk_r120($1,$2,$3,$4,$5) $bootik$;
revoke all on function public.bootik_rpc_bk_r120(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.bootik_rpc_bk_r120(uuid, uuid, uuid, uuid, uuid) to service_role;

create function bootik_rpc_private.bk_r121(p1 uuid, p2 uuid, p3 uuid) returns jsonb language sql security definer set search_path to pg_catalog as $bootik$
select coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('server_now',to_jsonb(r."server_now"::text),'assignment_end',to_jsonb(r."assignment_end"::text),'assignment_start',to_jsonb(r."assignment_start"::text))),'[]'::jsonb) from (select bootik.bk_scope_stamp($1,$2,$3) as scope_stamp,(select function_code from bootik.bk_member_functions where organization_id=$1 and app_id=$2 and user_id=$3) as function_code,(extract(epoch from clock_timestamp())*1000)::bigint as server_now,coalesce((select offline_minutes from bootik.bk_security_settings where organization_id=$1 and app_id=$2),15) as offline_minutes,(select (extract(epoch from min(valid_until))*1000)::bigint from bootik.bk_member_sites where organization_id=$1 and app_id=$2 and user_id=$3 and (valid_from is null or valid_from<=now()) and valid_until>now()) as assignment_end,(select (extract(epoch from min(valid_from))*1000)::bigint from bootik.bk_member_sites where organization_id=$1 and app_id=$2 and user_id=$3 and valid_from>now() and (valid_until is null or valid_until>valid_from)) as assignment_start,(select count(*)::int from bootik.bk_member_sites where organization_id=$1 and app_id=$2 and user_id=$3 and (valid_from is null or valid_from<=now()) and (valid_until is null or valid_until>now())) as active_sites) r
$bootik$;
alter function bootik_rpc_private.bk_r121(uuid, uuid, uuid) owner to bootik_runtime;
revoke all on function bootik_rpc_private.bk_r121(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function bootik_rpc_private.bk_r121(uuid, uuid, uuid) to service_role;
create function public.bootik_rpc_bk_r121(p1 uuid, p2 uuid, p3 uuid) returns jsonb language sql security invoker set search_path to pg_catalog as $bootik$ select bootik_rpc_private.bk_r121($1,$2,$3) $bootik$;
revoke all on function public.bootik_rpc_bk_r121(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.bootik_rpc_bk_r121(uuid, uuid, uuid) to service_role;

create function bootik_rpc_private.bk_r122(p1 text) returns jsonb language sql security definer set search_path to pg_catalog as $bootik$
select coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('version',to_jsonb(r."version"::text))),'[]'::jsonb) from (select c.*,m.role,coalesce(pc.version,0) as version,coalesce(pc.requires_change,false) as requires_change,pc.activation_expires_at from bootik.bk_credentials c join bootik.bk_members m using(organization_id,app_id,user_id) left join bootik.bk_password_controls pc using(organization_id,app_id,user_id) where c.identifier=$1 and m.active) r
$bootik$;
alter function bootik_rpc_private.bk_r122(text) owner to bootik_runtime;
revoke all on function bootik_rpc_private.bk_r122(text) from public, anon, authenticated;
grant execute on function bootik_rpc_private.bk_r122(text) to service_role;
create function public.bootik_rpc_bk_r122(p1 text) returns jsonb language sql security invoker set search_path to pg_catalog as $bootik$ select bootik_rpc_private.bk_r122($1) $bootik$;
revoke all on function public.bootik_rpc_bk_r122(text) from public, anon, authenticated;
grant execute on function public.bootik_rpc_bk_r122(text) to service_role;

create function bootik_rpc_private.bk_r123(p1 uuid, p2 uuid, p3 uuid) returns jsonb language sql security definer set search_path to pg_catalog as $bootik$
select coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('version',to_jsonb(r."version"::text))),'[]'::jsonb) from (select c.salt_hex,c.verifier_hex,pc.version from bootik.bk_credentials c join bootik.bk_password_controls pc using(organization_id,app_id,user_id) where c.organization_id=$1 and c.app_id=$2 and c.user_id=$3 and pc.requires_change) r
$bootik$;
alter function bootik_rpc_private.bk_r123(uuid, uuid, uuid) owner to bootik_runtime;
revoke all on function bootik_rpc_private.bk_r123(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function bootik_rpc_private.bk_r123(uuid, uuid, uuid) to service_role;
create function public.bootik_rpc_bk_r123(p1 uuid, p2 uuid, p3 uuid) returns jsonb language sql security invoker set search_path to pg_catalog as $bootik$ select bootik_rpc_private.bk_r123($1,$2,$3) $bootik$;
revoke all on function public.bootik_rpc_bk_r123(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.bootik_rpc_bk_r123(uuid, uuid, uuid) to service_role;

create function bootik_rpc_private.bk_r124(p1 uuid, p2 uuid, p3 uuid) returns jsonb language sql security definer set search_path to pg_catalog as $bootik$
select coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('version',to_jsonb(r."version"::text))),'[]'::jsonb) from (select c.salt_hex,c.verifier_hex,coalesce(pc.version,0) as version,pc.activation_expires_at from bootik.bk_credentials c left join bootik.bk_password_controls pc using(organization_id,app_id,user_id) where c.organization_id=$1 and c.app_id=$2 and c.user_id=$3) r
$bootik$;
alter function bootik_rpc_private.bk_r124(uuid, uuid, uuid) owner to bootik_runtime;
revoke all on function bootik_rpc_private.bk_r124(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function bootik_rpc_private.bk_r124(uuid, uuid, uuid) to service_role;
create function public.bootik_rpc_bk_r124(p1 uuid, p2 uuid, p3 uuid) returns jsonb language sql security invoker set search_path to pg_catalog as $bootik$ select bootik_rpc_private.bk_r124($1,$2,$3) $bootik$;
revoke all on function public.bootik_rpc_bk_r124(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.bootik_rpc_bk_r124(uuid, uuid, uuid) to service_role;

create function bootik_rpc_private.bk_r125(p1 uuid, p2 uuid, p3 text) returns jsonb language sql security definer set search_path to pg_catalog as $bootik$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_has_capability($1,$2,$3,'finance') as enabled) r
$bootik$;
alter function bootik_rpc_private.bk_r125(uuid, uuid, text) owner to bootik_runtime;
revoke all on function bootik_rpc_private.bk_r125(uuid, uuid, text) from public, anon, authenticated;
grant execute on function bootik_rpc_private.bk_r125(uuid, uuid, text) to service_role;
create function public.bootik_rpc_bk_r125(p1 uuid, p2 uuid, p3 text) returns jsonb language sql security invoker set search_path to pg_catalog as $bootik$ select bootik_rpc_private.bk_r125($1,$2,$3) $bootik$;
revoke all on function public.bootik_rpc_bk_r125(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.bootik_rpc_bk_r125(uuid, uuid, text) to service_role;

create function bootik_rpc_private.bk_r126(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 text, p6 integer) returns jsonb language sql security definer set search_path to pg_catalog as $bootik$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (with eligible as (select a.id from bootik.bk_activities a join bootik.bk_activity_locations al on (al.activity_id,al.organization_id,al.app_id)=(a.id,a.organization_id,a.app_id) where a.organization_id=$1 and a.app_id=$2 and al.location_id=$4 and a.universe_code=$5 and a.status='active' and bootik.bk_can_access_activity($1,$2,$3,$4,a.id) and bootik.bk_resource_activity_access($1,$2,$3,$4,a.id)), sold as (select count(*)::text as sales_lines,coalesce(sum(s.total_fcfa),0)::text as revenue_fcfa from bootik.bk_sales s join eligible e on e.id=s.activity_id where s.organization_id=$1 and s.app_id=$2 and s.location_id=$4 and s.created_at>=(((now() at time zone 'Africa/Douala')::date-($6::int-1))::timestamp at time zone 'Africa/Douala') and s.created_at<=now())  , flags as (select bootik.bk_has_capability($1,$2,$5,'consolidation') as premium,bootik.bk_has_capability($1,$2,$5,'stock') as stock_allowed), physical as (select count(distinct (b.activity_id,b.item_id)) filter(where b.quantity_on_hand>0)::text as stocked_references,count(*) filter(where b.quantity_on_hand>0 and b.unit_cost_fcfa is null)::text as unknown_cost_balances,case when count(*) filter(where b.quantity_on_hand>0 and b.unit_cost_fcfa is null)>0 then null else coalesce(sum(b.quantity_on_hand*b.unit_cost_fcfa),0)::text end as physical_value_fcfa from bootik.bk_inventory_balances b join eligible e on e.id=b.activity_id where b.organization_id=$1 and b.app_id=$2 and b.location_id=$4 and bootik.bk_resource_catalog($1,$2,$3,$4,b.activity_id,b.storage_location_id) and (select premium and stock_allowed from flags)), transit as (select count(*)::text as outgoing_open_transfers,count(*) filter(where t.unit_cost_snapshot_fcfa is null)::text as unknown_cost_transfers,case when count(*) filter(where t.unit_cost_snapshot_fcfa is null)>0 then null else coalesce(sum((t.quantity-t.received)*t.unit_cost_snapshot_fcfa),0)::text end as transit_value_fcfa from bootik.bk_stock_transfers t join eligible e on e.id=t.activity_id join bootik.bk_inventory_balances b on (b.id,b.organization_id,b.app_id,b.activity_id,b.location_id)=(t.source_balance,t.organization_id,t.app_id,t.activity_id,t.source_site) where t.organization_id=$1 and t.app_id=$2 and t.source_site=$4 and t.quantity>t.received and bootik.bk_resource_catalog($1,$2,$3,$4,b.activity_id,b.storage_location_id) and (select premium and stock_allowed from flags)), posted_rows as (select f.id,f.activity_id,f.lines from bootik.bk_finance_entries f join eligible e on e.id=f.activity_id where f.organization_id=$1 and f.app_id=$2 and f.location_id=$4 and f.entry_date between (now() at time zone 'Africa/Douala')::date-($6::int-1) and (now() at time zone 'Africa/Douala')::date and (select premium from flags)), posted as (select count(*)::text as posted_entries from posted_rows), ledger as (select coalesce(sum((ln->>'debit_fcfa')::numeric),0)::text as debit_fcfa,coalesce(sum((ln->>'credit_fcfa')::numeric),0)::text as credit_fcfa,coalesce(sum(case when ac.category='revenue' then (ln->>'credit_fcfa')::numeric-(ln->>'debit_fcfa')::numeric else 0 end),0)::text as revenue_fcfa,coalesce(sum(case when ac.category='expense' then (ln->>'debit_fcfa')::numeric-(ln->>'credit_fcfa')::numeric else 0 end),0)::text as expense_fcfa,count(*) filter(where ac.id is null)::text as unmatched_lines from posted_rows f cross join lateral jsonb_array_elements(f.lines) ln left join bootik.bk_finance_accounts ac on ac.id=(ln->>'account_id')::uuid and ac.organization_id=$1 and ac.app_id=$2 and ac.activity_id=f.activity_id) select $5::text as universe,$6::int as days,now() as as_of,(select count(*)::int from eligible) as activity_count,sold.*,case when (select premium from flags) then jsonb_build_object('posted_entries',posted.posted_entries,'ledger',to_jsonb(ledger)||jsonb_build_object('start_date',((now() at time zone 'Africa/Douala')::date-($6::int-1))::text,'end_date',(now() at time zone 'Africa/Douala')::date::text),'inventory',case when (select stock_allowed from flags) then to_jsonb(physical)||to_jsonb(transit) else null end) else null end as consolidation from sold cross join physical cross join transit cross join posted cross join ledger) r
$bootik$;
alter function bootik_rpc_private.bk_r126(uuid, uuid, uuid, uuid, text, integer) owner to bootik_runtime;
revoke all on function bootik_rpc_private.bk_r126(uuid, uuid, uuid, uuid, text, integer) from public, anon, authenticated;
grant execute on function bootik_rpc_private.bk_r126(uuid, uuid, uuid, uuid, text, integer) to service_role;
create function public.bootik_rpc_bk_r126(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 text, p6 integer) returns jsonb language sql security invoker set search_path to pg_catalog as $bootik$ select bootik_rpc_private.bk_r126($1,$2,$3,$4,$5,$6) $bootik$;
revoke all on function public.bootik_rpc_bk_r126(uuid, uuid, uuid, uuid, text, integer) from public, anon, authenticated;
grant execute on function public.bootik_rpc_bk_r126(uuid, uuid, uuid, uuid, text, integer) to service_role;

create function bootik_rpc_private.bk_r127(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid) returns jsonb language sql security definer set search_path to pg_catalog as $bootik$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_assert_business_scope($1,$2,$3,$4,$5,'dashboard')) r
$bootik$;
alter function bootik_rpc_private.bk_r127(uuid, uuid, uuid, uuid, uuid) owner to bootik_runtime;
revoke all on function bootik_rpc_private.bk_r127(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function bootik_rpc_private.bk_r127(uuid, uuid, uuid, uuid, uuid) to service_role;
create function public.bootik_rpc_bk_r127(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid) returns jsonb language sql security invoker set search_path to pg_catalog as $bootik$ select bootik_rpc_private.bk_r127($1,$2,$3,$4,$5) $bootik$;
revoke all on function public.bootik_rpc_bk_r127(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.bootik_rpc_bk_r127(uuid, uuid, uuid, uuid, uuid) to service_role;

create function bootik_rpc_private.bk_r128(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 integer, p7 integer) returns jsonb language sql security definer set search_path to pg_catalog as $bootik$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (with period as (select ((now() at time zone 'Africa/Douala')::date::timestamp at time zone 'Africa/Douala') as until_at,(((now() at time zone 'Africa/Douala')::date-$6::int)::timestamp at time zone 'Africa/Douala') as since_at), sold as (select b.item_id,sum(s.quantity) filter(where s.created_at>=p.since_at and s.created_at<p.until_at) as sold,min(s.created_at) as first_sale from bootik.bk_sales s join bootik.bk_inventory_balances b on (b.id,b.organization_id,b.app_id,b.activity_id,b.location_id)=(s.balance_id,s.organization_id,s.app_id,s.activity_id,s.location_id) cross join period p where s.organization_id=$1 and s.app_id=$2 and s.location_id=$4 and s.activity_id=$5 and bootik.bk_can_access_activity($1,$2,$3,$4,$5) and s.created_at<p.until_at group by b.item_id), stock as (select c.id,c.display_name,c.base_unit_code,r.safety_quantity,r.target_quantity,coalesce(sum(case when b.id is null or (b.lot_id is not null and (l.quality_state is distinct from 'available' or l.expires_at<current_date)) then 0 else greatest(0,b.quantity_on_hand-b.quantity_reserved-b.quantity_damaged) end),0) as available from bootik.bk_catalog_items c join bootik.bk_reorder_policies r on (r.item_id,r.organization_id,r.app_id,r.activity_id)=(c.id,c.organization_id,c.app_id,c.activity_id) and r.location_id=$4 left join bootik.bk_inventory_balances b on (b.item_id,b.organization_id,b.app_id,b.activity_id)=(c.id,c.organization_id,c.app_id,c.activity_id) and b.location_id=$4 left join bootik.bk_product_lots l on (l.id,l.item_id,l.organization_id,l.app_id,l.activity_id)=(b.lot_id,b.item_id,b.organization_id,b.app_id,b.activity_id) where c.organization_id=$1 and c.app_id=$2 and c.activity_id=$5 and c.status='active' and not c.is_serialized group by c.id,c.display_name,c.base_unit_code,r.safety_quantity,r.target_quantity), incoming as (select b.item_id,sum(o.quantity-o.received_quantity) as outstanding from bootik.bk_purchase_orders o join bootik.bk_inventory_balances b on (b.id,b.organization_id,b.app_id,b.activity_id,b.location_id)=(o.balance_id,o.organization_id,o.app_id,o.activity_id,o.location_id) where o.organization_id=$1 and o.app_id=$2 and o.location_id=$4 and o.activity_id=$5 and o.received_quantity<o.quantity group by b.item_id), estimates as (select t.*,s.sold,coalesce(i.outstanding,0) as outstanding,case when s.first_sale<=p.since_at and s.sold>0 then s.sold/$6::numeric end as daily from stock t left join sold s on s.item_id=t.id left join incoming i on i.item_id=t.id cross join period p) select id as item_id,display_name,base_unit_code,available::text,outstanding::text as open_purchase_quantity,case when daily is null then 'insufficient_history' else 'estimate' end as status,round(daily,6)::text as daily_demand,round(available/nullif(daily,0),2)::text as days_to_stockout,case when daily is not null then available-daily*$7::int<=safety_quantity end as at_risk,case when daily is not null then round(greatest(0,target_quantity-available+daily*$7::int),6)::text end as suggested_before_inbound from estimates order by (daily is not null and available-daily*$7::int<=safety_quantity) desc nulls last,display_name,id limit 201) r
$bootik$;
alter function bootik_rpc_private.bk_r128(uuid, uuid, uuid, uuid, uuid, integer, integer) owner to bootik_runtime;
revoke all on function bootik_rpc_private.bk_r128(uuid, uuid, uuid, uuid, uuid, integer, integer) from public, anon, authenticated;
grant execute on function bootik_rpc_private.bk_r128(uuid, uuid, uuid, uuid, uuid, integer, integer) to service_role;
create function public.bootik_rpc_bk_r128(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 integer, p7 integer) returns jsonb language sql security invoker set search_path to pg_catalog as $bootik$ select bootik_rpc_private.bk_r128($1,$2,$3,$4,$5,$6,$7) $bootik$;
revoke all on function public.bootik_rpc_bk_r128(uuid, uuid, uuid, uuid, uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.bootik_rpc_bk_r128(uuid, uuid, uuid, uuid, uuid, integer, integer) to service_role;

create function bootik_rpc_private.bk_r129(p1 uuid, p2 uuid, p3 uuid, p4 uuid) returns jsonb language sql security definer set search_path to pg_catalog as $bootik$
select coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('minimum_quantity',to_jsonb(r."minimum_quantity"::text),'target_quantity',to_jsonb(r."target_quantity"::text))),'[]'::jsonb) from (select c.id as item_id,c.sku,c.display_name,a.id as activity_id,a.display_name as activity_name,coalesce(sum(b.quantity_on_hand),0)::text as quantity_on_hand,coalesce(sum(case when c.is_serialized or (b.lot_id is not null and (l.quality_state<>'available' or l.expires_at<current_date)) then 0 else greatest(0,b.quantity_on_hand-b.quantity_reserved-b.quantity_damaged) end),0)::text as available,r.minimum_quantity,r.target_quantity,count(*) filter(where b.quantity_on_hand>0 and b.unit_cost_fcfa is null)::int as uncosted_balances,case when count(*) filter(where b.quantity_on_hand>0 and b.unit_cost_fcfa is null)>0 then null else round(coalesce(sum(b.quantity_on_hand*b.unit_cost_fcfa),0))::text end as valuation_fcfa,count(*) filter(where b.quantity_on_hand>0 and l.expires_at between current_date and current_date+30 and l.quality_state='available')::int as expiring_balances,count(*) filter(where b.quantity_on_hand>0 and (l.expires_at<current_date or l.quality_state<>'available'))::int as blocked_balances from bootik.bk_inventory_balances b join bootik.bk_catalog_items c on c.id=b.item_id and c.organization_id=b.organization_id and c.app_id=b.app_id and c.activity_id=b.activity_id join bootik.bk_activities a on a.id=b.activity_id and a.organization_id=b.organization_id and a.app_id=b.app_id left join bootik.bk_product_lots l on l.id=b.lot_id left join bootik.bk_reorder_policies r on (r.organization_id,r.app_id,r.activity_id,r.location_id,r.item_id)=(b.organization_id,b.app_id,b.activity_id,b.location_id,b.item_id) where b.organization_id=$1 and b.app_id=$2 and b.location_id=$4 and bootik.bk_can_access_activity($1,$2,$3,$4,b.activity_id) and bootik.bk_resource_catalog($1,$2,$3,$4,b.activity_id,b.storage_location_id) and a.status='active' and c.status='active' group by c.id,c.sku,c.display_name,a.id,a.display_name,r.minimum_quantity,r.target_quantity order by c.display_name,c.id limit 10001) r
$bootik$;
alter function bootik_rpc_private.bk_r129(uuid, uuid, uuid, uuid) owner to bootik_runtime;
revoke all on function bootik_rpc_private.bk_r129(uuid, uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function bootik_rpc_private.bk_r129(uuid, uuid, uuid, uuid) to service_role;
create function public.bootik_rpc_bk_r129(p1 uuid, p2 uuid, p3 uuid, p4 uuid) returns jsonb language sql security invoker set search_path to pg_catalog as $bootik$ select bootik_rpc_private.bk_r129($1,$2,$3,$4) $bootik$;
revoke all on function public.bootik_rpc_bk_r129(uuid, uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.bootik_rpc_bk_r129(uuid, uuid, uuid, uuid) to service_role;

commit;
