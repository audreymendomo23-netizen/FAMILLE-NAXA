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
declare a text:=repeat('a',64);s uuid:='42000000-0000-0000-0000-000000000001';ts uuid:='62000000-0000-0000-0000-000000000001';other uuid:='62000000-0000-0000-0000-000000000002';cash uuid;item uuid:='82000000-0000-0000-0000-000000000001';oid uuid;gid uuid;rid uuid;outflow uuid;req uuid:=gen_random_uuid();refund_req uuid:=gen_random_uuid();recover_req uuid:=gen_random_uuid();released_req uuid:=gen_random_uuid();h1 text:=repeat(md5('1:1'),2);h2 text:=repeat(md5('1:2'),2);h3 text:=repeat(md5('1:3'),2);ch uuid;ch3 uuid;v jsonb;guest uuid;
begin
 cash:=public.zp_open_cash(a,s,0);
 perform public.zp_collaboration_activate(a,s,ts);
 perform public.zp_collaboration_approve(a,s,ts,(public.zp_collaboration_guest_admission(h1)->>'challenge')::uuid);
 perform public.zp_collaboration_select_admitted(h1,'M3');
 ch:=(public.zp_collaboration_guest_admission(h2)->>'challenge')::uuid;
 begin perform public.zp_collaboration_recover(a,s,ts,ch,recover_req,'Lost device');raise exception 'UNAPPROVED_RECOVERY';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 perform public.zp_collaboration_approve(a,s,ts,ch);
 begin perform public.zp_collaboration_recover(repeat('b',64),s,ts,ch,recover_req,'Lost device');raise exception 'STAFF_RECOVERY';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 begin perform public.zp_collaboration_recover(a,s,other,ch,recover_req,'Lost device');raise exception 'OTHER_TABLE_RECOVERY';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 perform public.zp_collaboration_recover(a,s,ts,ch,recover_req,'Lost device');
 perform public.zp_collaboration_recover(a,s,ts,ch,recover_req,'Lost device');
 if (select count(*) from public.zp_collaboration_recovery_events where table_session_id=ts)<>1 then raise exception 'RECOVERY_DUPLICATE';end if;
 if public.zp_collaboration_select_admitted(h2)->>'organizer'<>'true' then raise exception 'RECOVERY_FAILED';end if;
 begin perform public.zp_collaboration_select_admitted(h1);raise exception 'OLD_TOKEN_ACTIVE';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 oid:=(public.zp_create_order(null,h2,s,'table',ts,gen_random_uuid(),jsonb_build_array(jsonb_build_object('item_id',item,'qty',1)))->>'id')::uuid;
 perform public.zp_advance_line(a,s,oid,item,'preparing');perform public.zp_advance_line(a,s,oid,item,'ready');perform public.zp_advance_line(a,s,oid,item,'served');
 ch3:=(public.zp_collaboration_guest_admission(h3)->>'challenge')::uuid;
 begin perform public.zp_collaboration_recover_atomic(a,s,ts,ch3,gen_random_uuid(),'Lost device');raise exception 'OWNERSHIP_TRANSFER';exception when others then if sqlerrm<>'COLLABORATION_RECOVERY_REVIEW' then raise;end if;end;
 if exists(select 1 from public.zp_collaboration_admission where challenge=ch3 and approved_at is not null) then raise exception 'ORPHAN_APPROVAL';end if;
 perform public.zp_collaboration_intent_prepare(a,s,cash,ts,released_req,'cash',5000,null,array[oid]);
 if jsonb_array_length(public.zp_collaboration_review_list(a,s)->'pending')<>1 then raise exception 'REVIEW_LIST';end if;
 begin perform public.zp_collaboration_review_release(repeat('b',64),s,'32000000-0000-0000-0000-000000000001',released_req,true,'Verified no funds retained');raise exception 'STAFF_RELEASE';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 begin perform public.zp_collaboration_review_release(a,s,'32000000-0000-0000-0000-000000000001',released_req,false,'Verified no funds retained');raise exception 'FALSE_ATTESTATION';exception when others then if sqlerrm<>'INVALID_INPUT' then raise;end if;end;
 perform public.zp_collaboration_review_release(a,s,'32000000-0000-0000-0000-000000000001',released_req,true,'Verified no funds retained');
 perform public.zp_collaboration_review_release(a,s,'32000000-0000-0000-0000-000000000001',released_req,true,'Verified no funds retained');
 if public.zp_collaboration_collection_status(a,s,released_req)->>'status' is distinct from 'released' or public.zp_collaboration_collection_status(a,s,released_req) ? 'group_id' then raise exception 'RELEASED_STATUS';end if;
 if jsonb_array_length(public.zp_collaboration_review_list(a,s)->'released')<>1 or jsonb_array_length(public.zp_collaboration_intent_list(a,s)->'pending')<>0 or exists(select 1 from public.zp_cash_receipts where order_id=oid) then raise exception 'RELEASE_HISTORY_OR_MONEY';end if;
 begin perform public.zp_collaboration_intent_resume(a,s,released_req);raise exception 'RELEASED_RESUME';exception when others then if sqlerrm<>'COLLABORATION_INTENT_RELEASED' then raise;end if;end;
 begin perform public.zp_collaboration_intent_prepare(a,s,cash,ts,released_req,'cash',5000,null,array[oid]);raise exception 'RELEASED_PREPARE';exception when others then if sqlerrm<>'COLLABORATION_INTENT_RELEASED' then raise;end if;end;
 if not public.zp_collaboration_intent_prepare(a,s,cash,ts,req,'cash',5000,null,array[oid]) then raise exception 'PREPARE_FAILED';end if;
 if not public.zp_collaboration_intent_prepare(a,s,cash,ts,req,'cash',5000,null,array[oid]) then raise exception 'PREPARE_RETRY';end if;
 if jsonb_array_length(public.zp_collaboration_intent_list(a,s)->'pending')<>1 or public.zp_collaboration_collection_status(a,s,req)->>'status'<>'unknown' then raise exception 'INTENT_NOT_DURABLE';end if;
 if exists(select 1 from public.zp_cash_receipts where order_id=oid) then raise exception 'PREMATURE_RECEIPT';end if;
 begin perform public.zp_collaboration_intent_prepare(a,s,cash,ts,req,'cash',5001,null,array[oid]);raise exception 'INTENT_MUTATION';exception when others then if sqlerrm<>'IDEMPOTENCY_CONFLICT' then raise;end if;end;
 begin perform public.zp_collaboration_intent_prepare(a,s,cash,ts,gen_random_uuid(),'cash',5000,null,array[oid]);raise exception 'SECOND_INTENT';exception when others then if sqlerrm<>'COLLABORATION_REVIEW_REQUIRED' then raise;end if;end;
 insert into public.zp_operational_grants(org_id,site_id,member_id,role,granted_by) values('22000000-0000-0000-0000-000000000001',s,'32000000-0000-0000-0000-000000000002','cashier','32000000-0000-0000-0000-000000000001');
 begin perform public.zp_collaboration_intent_prepare(repeat('b',64),s,cash,ts,gen_random_uuid(),'cash',5000,null,array[oid]);raise exception 'OTHER_CASHIER_INTENT';exception when others then if sqlerrm<>'COLLABORATION_REVIEW_REQUIRED' then raise;end if;end;
 begin perform public.zp_collaboration_collect(repeat('b',64),s,cash,ts,gen_random_uuid(),'cash',5000,null,array[oid]);raise exception 'OTHER_CASHIER_DIRECT';exception when others then if sqlerrm<>'COLLABORATION_REVIEW_REQUIRED' then raise;end if;end;
 begin perform public.zp_collaboration_collect(a,s,cash,ts,req,'bank',5000,'BANK-FIXTURE',array[oid]);raise exception 'INTENT_DIRECT_MUTATION';exception when others then if sqlerrm<>'IDEMPOTENCY_CONFLICT' then raise;end if;end;
 begin perform public.zp_collaboration_intent_resume(repeat('b',64),s,req);raise exception 'FOREIGN_RESUME';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 delete from public.zp_operational_grants where site_id=s and member_id='32000000-0000-0000-0000-000000000002' and role='cashier';
 begin perform public.zp_record_group_sale(a,s,cash,ts,array[oid],gen_random_uuid(),'cash',5000,null);raise exception 'LEGACY_OTHER_INTENT';exception when others then if sqlerrm<>'COLLABORATION_REVIEW_REQUIRED' then raise;end if;end;
 begin
  perform public.zp_record_group_sale(a,s,cash,ts,array[oid],req,'cash',5000,null);
  set constraints public.zp_collaboration_intent_commit_guard immediate;
  raise exception 'LEGACY_ORPHAN_COMMIT';
 exception when others then if sqlerrm<>'COLLABORATION_REVIEW_REQUIRED' then raise;end if;end;
 if exists(select 1 from public.zp_cash_receipts where order_id=oid) then raise exception 'LEGACY_RECEIPT_LEAK';end if;
 gid:=public.zp_collaboration_intent_resume(a,s,req);
 set constraints public.zp_collaboration_intent_commit_guard immediate;
 set constraints public.zp_collaboration_intent_commit_guard deferred;
 begin perform public.zp_collaboration_review_release(a,s,'32000000-0000-0000-0000-000000000001',req,true,'Verified no funds retained');raise exception 'CONFIRMED_RELEASE';exception when others then if sqlerrm<>'COLLABORATION_REVIEW_REQUIRED' then raise;end if;end;
 if gid is distinct from public.zp_collaboration_intent_resume(a,s,req) or jsonb_array_length(public.zp_collaboration_intent_list(a,s)->'pending')<>0 then raise exception 'RESUME_DUPLICATE';end if;
 v:=public.zp_collaboration_collection_history(a,s);
 if jsonb_array_length(v->'collections')<>1 or v->'collections'->0->>'group_id'<>gid::text or v->'collections'->0->>'request_id'<>req::text then raise exception 'HISTORY_MISSING';end if;
 begin perform public.zp_collaboration_collection_history(repeat('b',64),s);raise exception 'UNGRANTED_HISTORY';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 v:=public.zp_collaboration_collection_status(a,s,req);
 if v->>'status' is distinct from 'confirmed' or v->>'group_id' is distinct from gid::text or v->>'request_id' is distinct from req::text or v->>'amount_xaf' is distinct from '5000' or v ? 'reference' then raise exception 'EXACT_STATUS_INVALID';end if;
 if public.zp_collaboration_collection_status(a,s,gen_random_uuid()) is distinct from '{"status":"unknown"}'::jsonb then raise exception 'UNKNOWN_STATUS_INVALID';end if;
 begin perform public.zp_collaboration_collection_status(repeat('b',64),s,req);raise exception 'UNGRANTED_STATUS';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 select id into rid from public.zp_cash_receipts where order_id=oid;
 outflow:=public.zp_cash_outflow_record(a,s,cash,refund_req,'refund',rid,'cash',1000,'FIXTURE-REFUND','Fixture refund');
 if outflow is distinct from public.zp_cash_outflow_record(a,s,cash,refund_req,'refund',rid,'cash',1000,'FIXTURE-REFUND','Fixture refund') then raise exception 'REFUND_RETRY';end if;
 begin perform public.zp_cash_outflow_record(a,s,cash,gen_random_uuid(),'refund',rid,'cash',4001,'FIXTURE-OVER','Fixture refund');raise exception 'OVER_REFUND';exception when others then if sqlerrm<>'REFUND_EXCEEDS_ORIGINAL_METHOD' then raise;end if;end;
 v:=public.zp_collaboration_guest_bill(h2);
 if v->'groups'->0->>'refunded_xaf'<>'1000' or v->'own_orders'->0->'receipt'->>'refunded_xaf'<>'1000' then raise exception 'REFUND_PROJECTION';end if;
 select id into guest from public.zp_guest_sessions where token_hash=h2;
 if public.zp_collaboration_guest_admission(h2)->>'participant_reference' is distinct from guest::text then raise exception 'OWN_PARTICIPANT_REFERENCE';end if;
 if jsonb_array_length(public.zp_collaboration_participants(a,s,ts)->'participants')<>2 then raise exception 'PARTICIPANT_LIST';end if;
 begin perform public.zp_collaboration_revoke(repeat('b',64),s,ts,guest,'Device withdrawn');raise exception 'STAFF_REVOCATION';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 perform public.zp_collaboration_revoke(a,s,ts,guest,'Device withdrawn');
 perform public.zp_collaboration_revoke(a,s,ts,guest,'Device withdrawn');
 if (select count(*) from public.zp_collaboration_revocations where guest_id=guest)<>1 then raise exception 'REVOCATION_DUPLICATE';end if;
 begin perform public.zp_collaboration_guest_admission(h2);raise exception 'REVOKED_ADMISSION';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 begin perform public.zp_collaboration_select_admitted(h2);raise exception 'REVOKED_SELECTION';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 begin perform public.zp_collaboration_guest_bill(h2);raise exception 'REVOKED_GROUP_READ';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 begin perform public.zp_create_order(null,h2,s,'table',ts,gen_random_uuid(),jsonb_build_array(jsonb_build_object('item_id',item,'qty',1)));raise exception 'REVOKED_ORDER';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 if public.zp_guest_receipt(h2,oid)->>'available' is distinct from 'true' then raise exception 'REVOKED_OWN_RECEIPT_LOST';end if;
 if public.zp_cash_expected(cash)<>4000 then raise exception 'CASH_NET';end if;
 if (select available_qty from public.zp_menu_items where id=item)<>99 then raise exception 'REFUND_STOCK_REGRESSION';end if;
 update public.zp_table_sessions set closed_at=now() where id=ts;
 perform public.zp_close_cash(a,s,cash,4000);
 if public.zp_collaboration_collection_history(a,s)->'collections'->0->>'group_id'<>gid::text then raise exception 'CLOSED_HISTORY';end if;
 if public.zp_collaboration_collection_status(a,s,req)->>'group_id' is distinct from gid::text then raise exception 'CLOSED_STATUS';end if;
 if public.zp_collaboration_collection_status(a,s,released_req)->>'status' is distinct from 'released' then raise exception 'CLOSED_RELEASE_STATUS';end if;
 if public.zp_collaboration_intent_resume(a,s,req) is distinct from gid then raise exception 'CLOSED_INTENT_RETRY';end if;
 if public.zp_collaboration_collect(a,s,cash,ts,req,'cash',5000,null,array[oid]) is distinct from gid then raise exception 'CLOSED_RETRY';end if;
end$$;
reset role;
rollback;
