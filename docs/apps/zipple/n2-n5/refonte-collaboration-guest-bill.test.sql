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
declare a text:=repeat('a',64);s uuid:='42000000-0000-0000-0000-000000000001';ts uuid;cash uuid;item uuid;oid uuid;gid uuid;h text;v jsonb;other uuid;ids uuid[];n int;i int;
begin
 cash:=public.zp_open_cash(a,s,0);
 for n in 1..3 loop
  ts:=('62000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid;
  perform public.zp_collaboration_activate(a,s,ts);
  for i in 1..2 loop
   h:=repeat(md5(n||':'||i),2);
   perform public.zp_collaboration_approve(a,s,ts,(public.zp_collaboration_guest_admission(h)->>'challenge')::uuid);
  end loop;
  perform public.zp_collaboration_select_admitted(repeat(md5(n||':1'),2),case n when 1 then 'M1' when 2 then 'M2' else 'M3' end);
  begin perform public.zp_collaboration_guest_bill(repeat(md5(n||':3'),2));raise exception 'UNAPPROVED_BILL';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
  for i in 1..2 loop
   h:=repeat(md5(n||':'||case when n=3 then 1 else i end),2);
   item:=('82000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid;
   oid:=(public.zp_create_order(null,h,s,'table',ts,gen_random_uuid(),jsonb_build_array(jsonb_build_object('item_id',item,'qty',1)))->>'id')::uuid;
   perform public.zp_advance_line(a,s,oid,item,'preparing');perform public.zp_advance_line(a,s,oid,item,'ready');perform public.zp_advance_line(a,s,oid,item,'served');
  end loop;
  h:=repeat(md5(n||':1'),2);
  v:=public.zp_collaboration_guest_bill(h);
  if jsonb_array_length(v->'groups')<>0 or (v->>'paid_count')::int<>0 then raise exception 'FALSE_RECEIPT';end if;
  if n=2 then
   if v->>'ordered_total_xaf'<>'5000' or jsonb_array_length(v->'own_orders')<>1 or v->>'order_count'<>'1' then raise exception 'M2_PRIVACY';end if;
   oid:=(v->'own_orders'->0->>'id')::uuid;
   perform public.zp_record_sale(a,s,cash,oid,gen_random_uuid(),'cash',5000,null);
   v:=public.zp_collaboration_guest_bill(h);
   if v->'own_orders'->0->'receipt'->>'available'<>'true' or v->>'paid_count'<>'1' then raise exception 'M2_RECEIPT';end if;
   v:=public.zp_collaboration_guest_bill(repeat(md5(n||':2'),2));
   if v->>'paid_count'<>'0' or v->>'ordered_total_xaf'<>'3000' then raise exception 'M2_CROSS_PAY';end if;
  else
   if v->>'ordered_total_xaf'<>'8000' then raise exception 'GROUP_TOTAL';end if;
   select array_agg(id order by id) into ids from public.zp_orders where table_session_id=ts;
   gid:=public.zp_collaboration_collect(a,s,cash,ts,gen_random_uuid(),'cash',8000,null,ids);
   v:=public.zp_collaboration_guest_bill(h);
   if v->>'paid_count'<>'2' or v->'groups'->0->>'paid_xaf'<>'8000' or v->'own_orders'->0->'receipt'->>'available'<>'true' then raise exception 'GROUP_RECEIPT';end if;
   if n=1 then
    select id into other from public.zp_orders where table_session_id=ts and guest_id=(select id from public.zp_guest_sessions where token_hash=repeat(md5(n||':2'),2));
    if jsonb_array_length(v->'own_orders')<>1 or v::text like '%'||other::text||'%' then raise exception 'M1_OTHER_ORDER_LEAK';end if;
    begin perform public.zp_guest_receipt(h,other);raise exception 'OTHER_RECEIPT_ALLOWED';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
   else
    v:=public.zp_collaboration_guest_bill(repeat(md5(n||':2'),2));
    if v->>'ordered_total_xaf' is not null or jsonb_array_length(v->'own_orders')<>0 or jsonb_array_length(v->'groups')<>0 or v->>'paid_count'<>'2' then raise exception 'M3_PRIVACY';end if;
   end if;
   update public.zp_table_sessions set closed_at=now() where id=ts;
   if public.zp_collaboration_guest_bill(h)->>'closed'<>'true' then raise exception 'CLOSED_RECEIPT_UNAVAILABLE';end if;
  end if;
 end loop;
 if public.zp_collaboration_guest_bill(repeat(md5('4:1'),2)) is distinct from '{"enabled":false}'::jsonb then raise exception 'LEGACY_CHANGED';end if;
 update public.zp_guest_sessions set expires_at=now()-interval '1 second' where token_hash=repeat(md5('1:1'),2);
 begin perform public.zp_collaboration_guest_bill(repeat(md5('1:1'),2));raise exception 'EXPIRED_BILL';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
end$$;
reset role;
rollback;
