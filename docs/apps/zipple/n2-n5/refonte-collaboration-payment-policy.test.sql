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
declare a text:=repeat('a',64);s uuid:='42000000-0000-0000-0000-000000000001';ts uuid;cash uuid;item uuid;oid uuid;gid uuid;h text;v jsonb;ids uuid[];req uuid;customer uuid;account uuid;credit uuid;n int;i int;target uuid:='62000000-0000-0000-0000-000000000005';t1 uuid:='62000000-0000-0000-0000-000000000001';
begin
 cash:=public.zp_open_cash(a,s,0);
 customer:=public.zp_customer_add(a,s,'Fixture credit',null);
 account:=public.zp_credit_account_add(a,s,customer,100000);
 for n in 1..4 loop
 ts:=('62000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid;
 if n<=3 then
  perform public.zp_collaboration_activate(a,s,ts);
  for i in 1..3 loop
   h:=repeat(md5(n||':'||i),2);
   perform public.zp_collaboration_approve(a,s,ts,(public.zp_collaboration_guest_admission(h)->>'challenge')::uuid);
  end loop;
  perform public.zp_collaboration_select_admitted(repeat(md5(n||':1'),2),case n when 1 then 'M1' when 2 then 'M2' else 'M3' end);
 end if;
 ids:='{}';
 for i in 1..3 loop
  h:=repeat(md5(n||':'||case when n=3 then 1 else i end),2);
  item:=('82000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid;
  oid:=(public.zp_create_order(null,h,s,'table',ts,gen_random_uuid(),jsonb_build_array(jsonb_build_object('item_id',item,'qty',1)))->>'id')::uuid;
  ids:=array_append(ids,oid);
  perform public.zp_advance_line(a,s,oid,item,'preparing');perform public.zp_advance_line(a,s,oid,item,'ready');perform public.zp_advance_line(a,s,oid,item,'served');
 end loop;
 if n in (1,3) then
  begin perform public.zp_record_sale(a,s,cash,ids[1],gen_random_uuid(),'cash',5000,null);raise exception 'INDIVIDUAL_BYPASS';exception when others then if sqlerrm<>'COLLABORATION_COMMON_REQUIRED' then raise;end if;end;
  begin perform public.zp_record_mixed_sale(a,s,cash,ids[1],gen_random_uuid(),'[{"method":"cash","amount_xaf":1000},{"method":"cash","amount_xaf":4000}]');raise exception 'MIXED_BYPASS';exception when others then if sqlerrm<>'COLLABORATION_COMMON_REQUIRED' then raise;end if;end;
  begin perform public.zp_split_collect(a,s,cash,ids[1],gen_random_uuid(),'Fixture',1000,'cash',null,'[]');raise exception 'SPLIT_BYPASS';exception when others then if sqlerrm<>'COLLABORATION_COMMON_REQUIRED' then raise;end if;end;
  begin perform public.zp_credit_authorize(a,s,account,cash,ids[1],gen_random_uuid(),current_date+1,'Fixture credit');raise exception 'CREDIT_BYPASS';exception when others then if sqlerrm<>'COLLABORATION_COMMON_REQUIRED' then raise;end if;end;
  begin perform public.zp_record_group_sale(a,s,cash,ts,array[ids[1]],gen_random_uuid(),'cash',5000,null);raise exception 'PARTIAL_GROUP_BYPASS';exception when others then if sqlerrm<>'COLLABORATION_QUOTE_CHANGED' then raise;end if;end;
  begin perform public.zp_bill_transfer(a,s,ids[1],ts,target,gen_random_uuid(),'Fixture transfer');raise exception 'TRANSFER_BYPASS';exception when others then if sqlerrm<>'COLLABORATION_TRANSFER_REVIEW' then raise;end if;end;
  if exists(select 1 from public.zp_cash_receipts where order_id=any(ids)) or exists(select 1 from public.zp_credit_sales where order_id=any(ids)) then raise exception 'REJECTED_WRITE_LEFT_LEDGER';end if;
  req:=gen_random_uuid();
  if n=1 then gid:=public.zp_record_group_sale(a,s,cash,ts,ids,req,'cash',15000,null);
   if gid is distinct from public.zp_record_group_sale(a,s,cash,ts,ids,req,'cash',15000,null) then raise exception 'LEGACY_GROUP_RETRY';end if;
  else gid:=public.zp_collaboration_collect(a,s,cash,ts,req,'cash',15000,null,ids);end if;
  if (select sum(amount_xaf) from public.zp_cash_receipts where payment_group_id=gid)<>15000 then raise exception 'GROUP_REGRESSION';end if;
  v:=public.zp_collaboration_guest_bill(repeat(md5(n||':1'),2));
  if v->'groups'->0->>'paid_xaf'<>'15000' then raise exception 'GROUP_SUMMARY_MISSING';end if;
 elsif n=2 then
  begin perform public.zp_record_group_sale(a,s,cash,ts,ids,gen_random_uuid(),'cash',15000,null);raise exception 'M2_GROUP_BYPASS';exception when others then if sqlerrm<>'COLLABORATION_GROUP_DENIED' then raise;end if;end;
  perform public.zp_record_mixed_sale(a,s,cash,ids[1],gen_random_uuid(),'[{"method":"cash","amount_xaf":1000},{"method":"cash","amount_xaf":4000}]');
  perform public.zp_split_collect(a,s,cash,ids[2],gen_random_uuid(),'Fixture',1000,'cash',null,'[]');
  perform public.zp_split_collect(a,s,cash,ids[2],gen_random_uuid(),'Fixture',2000,'cash',null,'[]');
  credit:=public.zp_credit_authorize(a,s,account,cash,ids[3],gen_random_uuid(),current_date+1,'Fixture credit');
  perform public.zp_credit_collect(a,s,credit,cash,gen_random_uuid(),7000,'cash',null);
  if exists(select 1 from unnest(ids) x where public.zp_credit_status(x)<>'paid') then raise exception 'M2_HISTORICAL_REGRESSION';end if;
 else
  begin perform public.zp_bill_transfer(a,s,ids[1],ts,t1,gen_random_uuid(),'Fixture transfer');raise exception 'INCOMING_TRANSFER_BYPASS';exception when others then if sqlerrm<>'COLLABORATION_TRANSFER_REVIEW' then raise;end if;end;
  perform public.zp_bill_transfer(a,s,ids[1],ts,target,gen_random_uuid(),'Fixture transfer');
  perform public.zp_record_sale(a,s,cash,ids[1],gen_random_uuid(),'cash',5000,null);
  perform public.zp_record_group_sale(a,s,cash,ts,array[ids[2]],gen_random_uuid(),'cash',3000,null);
  perform public.zp_split_collect(a,s,cash,ids[3],gen_random_uuid(),'Fixture',7000,'cash',null,'[]');
  if exists(select 1 from unnest(ids) x where public.zp_credit_status(x)<>'paid') then raise exception 'CLASSIC_REGRESSION';end if;
 end if;
 end loop;
end$$;
reset role;
rollback;
