-- Real order/stock and cash RPCs on disposable database; no external payment or customer data.
begin;
insert into auth.users(id) values('12000000-0000-0000-0000-000000000001'),('12000000-0000-0000-0000-000000000002');
insert into public.zp_organizations(id,name) values('22000000-0000-0000-0000-000000000001','Settlement fixture');
insert into public.zp_sites(id,org_id,name) values('42000000-0000-0000-0000-000000000001','22000000-0000-0000-0000-000000000001','Fixture');
insert into public.zp_members(id,org_id,auth_user_id,login_id,auth_alias,role_code) values
('32000000-0000-0000-0000-000000000001','22000000-0000-0000-0000-000000000001','12000000-0000-0000-0000-000000000001','ZP-COLLAB-OWNER','collab-owner@example.test','promoteur'),
('32000000-0000-0000-0000-000000000002','22000000-0000-0000-0000-000000000001','12000000-0000-0000-0000-000000000002','ZP-COLLAB-STAFF','collab-staff@example.test','staff');
insert into public.zp_site_scopes(member_id,org_id,site_id) select id,org_id,'42000000-0000-0000-0000-000000000001' from public.zp_members where id::text like '32000000-%';
insert into public.zp_sessions(member_id,access_hash,access_until) values
('32000000-0000-0000-0000-000000000001',repeat('a',64),now()+interval '1 hour'),
('32000000-0000-0000-0000-000000000002',repeat('b',64),now()+interval '1 hour');
insert into public.zp_site_modes(site_id,org_id,space) values('42000000-0000-0000-0000-000000000001','22000000-0000-0000-0000-000000000001','restaurant');
insert into public.zp_subscription_periods(org_id,plan,cadence,starts_at,ends_at,source_ref) values('22000000-0000-0000-0000-000000000001','PREMIUM','monthly',now()-interval '1 day',now()+interval '1 day','settlement-fixture');
insert into public.zp_tables(id,org_id,site_id,label,qr_hash)
select ('52000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid,'22000000-0000-0000-0000-000000000001','42000000-0000-0000-0000-000000000001','T'||n,repeat(n::text,64) from generate_series(1,5)n;
insert into public.zp_table_sessions(id,table_id,org_id,site_id) select ('62000000-0000-0000-0000-'||right(id::text,12))::uuid,id,org_id,site_id from public.zp_tables where id::text like '52000000-%';
insert into public.zp_guest_sessions(table_session_id,org_id,site_id,token_hash,expires_at)
select t.id,t.org_id,t.site_id,repeat(md5(n||':'||k),2),now()+interval '1 hour'
from public.zp_table_sessions t cross join generate_series(1,3)k cross join lateral (select right(t.id::text,1)::int n)x where t.id::text like '62000000-%';
insert into public.zp_menu_items(id,org_id,site_id,name,post,price_xaf,available_qty)
select ('82000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid,'22000000-0000-0000-0000-000000000001','42000000-0000-0000-0000-000000000001','Item '||n,'kitchen',price,100
from (values(1,5000),(2,3000),(3,7000))v(n,price);
set local role service_role;
do $$
declare a text:=repeat('a',64);s uuid:='42000000-0000-0000-0000-000000000001';cash uuid;ts uuid;item uuid;oid uuid;gid uuid;req uuid:=gen_random_uuid();v jsonb;orders uuid[];i int;n int;k int;
begin
 cash:=public.zp_open_cash(a,s,0);
 for n in 1..5 loop
 ts:=('62000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid;
 if n<5 then perform public.zp_collaboration_choice(repeat(md5(n||':1'),2),case n when 2 then 'M2' when 3 then 'M3' else 'M1' end);end if;
 for i in 1..3 loop
  k:=case when n=3 then 1 else i end;
  item:=('82000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid;
  v:=public.zp_create_order(null,repeat(md5(n||':'||k),2),s,'table',ts,gen_random_uuid(),jsonb_build_array(jsonb_build_object('item_id',item,'qty',1)));
  oid:=(v->>'id')::uuid;
  perform public.zp_advance_line(a,s,oid,item,'preparing');
  perform public.zp_advance_line(a,s,oid,item,'ready');
  perform public.zp_advance_line(a,s,oid,item,'served');
 end loop;
 select array_agg(id order by total_xaf) into orders from public.zp_orders where table_session_id=ts;
 if n=1 then
  v:=public.zp_collaboration_bill(a,s,ts);
  if v->>'group_due_xaf'<>'15000' or v->>'group_ready'<>'true' then raise exception 'M1_QUOTE';end if;
  begin perform public.zp_collaboration_collect(a,s,cash,ts,req,'cash',14999,null);raise exception 'WRONG_AMOUNT_ALLOWED';exception when others then if sqlerrm<>'SALE_NOT_SETTLEABLE' then raise;end if;end;
  begin perform public.zp_collaboration_collect(repeat('b',64),s,cash,ts,req,'cash',15000,null);raise exception 'UNGRANTED_CASH_ALLOWED';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
  begin perform public.zp_collaboration_collect(a,s,cash,ts,req,'cash',15000,null,array[orders[1],orders[2]]);raise exception 'STALE_QUOTE_ALLOWED';exception when others then if sqlerrm<>'COLLABORATION_QUOTE_CHANGED' then raise;end if;end;
  gid:=public.zp_collaboration_collect(a,s,cash,ts,req,'cash',15000,null,orders);
  begin perform public.zp_collaboration_collect(a,s,cash,ts,req,'cash',15000,null,array[orders[1]]);raise exception 'RETRY_SCOPE_CHANGED';exception when others then if sqlerrm<>'IDEMPOTENCY_CONFLICT' then raise;end if;end;
  if gid is distinct from public.zp_collaboration_collect(a,s,cash,ts,req,'cash',15000,null) then raise exception 'RETRY_CHANGED';end if;
  if (select count(*) from public.zp_cash_receipts where payment_group_id=gid)<>3 or (select sum(amount_xaf) from public.zp_cash_receipts where payment_group_id=gid)<>15000 then raise exception 'RECEIPT_MISMATCH';end if;
  begin perform public.zp_collaboration_collect(a,s,cash,ts,gen_random_uuid(),'cash',15000,null);raise exception 'DOUBLE_COLLECTION';exception when others then if sqlerrm<>'SALE_NOT_SETTLEABLE' then raise;end if;end;
 elsif n=2 then
  v:=public.zp_collaboration_bill(a,s,ts);if v->>'group_ready'<>'false' or v->>'group_due_xaf' is not null then raise exception 'M2_GROUP_QUOTE';end if;
  begin perform public.zp_collaboration_collect(a,s,cash,ts,gen_random_uuid(),'cash',15000,null);raise exception 'M2_GROUP_ALLOWED';exception when others then if sqlerrm<>'COLLABORATION_GROUP_DENIED' then raise;end if;end;
  perform public.zp_record_sale(a,s,cash,orders[1],gen_random_uuid(),'cash',3000,null);
  if public.zp_credit_status(orders[1])<>'paid' or public.zp_credit_status(orders[2])<>'unpaid' then raise exception 'M2_INDIVIDUAL_MISMATCH';end if;
 elsif n=3 then
  gid:=public.zp_collaboration_collect(a,s,cash,ts,gen_random_uuid(),'cash',15000,null);
  if (select sum(amount_xaf) from public.zp_cash_receipts where payment_group_id=gid)<>15000 then raise exception 'M3_AMOUNT';end if;
 elsif n=4 then
  perform public.zp_split_collect(a,s,cash,orders[1],gen_random_uuid(),'Fixture',1000,'cash',null,'[]');
  v:=public.zp_collaboration_bill(a,s,ts);
  if v->>'review_required'<>'true' or v->>'group_ready'<>'false' then raise exception 'PARTIAL_NOT_BLOCKED';end if;
 else
  perform public.zp_record_sale(a,s,cash,orders[1],gen_random_uuid(),'cash',3000,null);
  if public.zp_credit_status(orders[1])<>'paid' then raise exception 'LEGACY_REGRESSION';end if;
 end if;
 end loop;
 if exists(select 1 from public.zp_menu_items where id::text like '82000000-%' and available_qty<>95) then raise exception 'STOCK_REGRESSION';end if;
end$$;
reset role;
rollback;
