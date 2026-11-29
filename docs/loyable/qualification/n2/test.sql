-- Real PostgreSQL 17 transaction, synthetic identities only.
begin;
create temporary table f(idx integer primary key,org uuid,actor uuid,uid uuid);
insert into f select n,gen_random_uuid(),gen_random_uuid(),gen_random_uuid() from generate_series(1,5)n;
insert into auth.users(id) select uid from f;
insert into public.ly_auth_orgs(id,name) select org,'Fixture '||idx from f;
insert into public.ly_auth_accounts(id,auth_user_id,login_id,auth_alias,org_id,display_name,role_code,password_change_required,discovery_completed,tour_completed,accepted_legal_documents) select actor,uid,'LY-FIXT'||idx,'fixture'||idx||'@example.invalid',org,'Fixture','owner',false,true,true,array['terms:2026-11-v1','privacy:2026-11-v1'] from f;
insert into public.ly_bill_subscription(org_id,valid_until,room_count,paid_rooms) select org,case when idx=1 then now()+interval '48 hours' else now()-interval '1 second' end,2,2 from f;
do $$declare a record;b record;r record;code text;intent uuid;listing uuid:=gen_random_uuid();bad_listing uuid:=gen_random_uuid();other_listing uuid:=gen_random_uuid();expiry timestamptz;
begin
 select * into a from f where idx=1;select * into b from f where idx=2;
 if not public.ly_bill_active(a.org) or public.ly_bill_active(b.org) then raise exception 'expiry';end if;
 if public.ly_bill_access(b.actor,b.org,'manage') or not public.ly_bill_access(b.actor,b.org,'renew') or public.ly_bill_access(a.actor,b.org,'renew') then raise exception 'scope';end if;
 if public.ly_bill_quote(a.actor,b.org,'monthly','mtn_momo',gen_random_uuid()) is not null then raise exception 'cross org quote';end if;
 if public.ly_bill_quote(b.actor,b.org,'annual','mtn_momo',gen_random_uuid()) is not null then raise exception 'annual unapproved';end if;
 if not public.ly_bill_observe_quantity(b.org,b.actor,3,0) or public.ly_bill_observe_quantity(b.org,b.actor,4,0) then raise exception 'quantity revision';end if;
 if public.ly_bill_prepare_reminders()<>1 or public.ly_bill_prepare_reminders()<>0 then raise exception 'reminder dedup';end if;
 code=public.ly_bill_referral_get(a.actor,a.org);
 if code is null or public.ly_bill_attach(a.actor,a.org,code) then raise exception 'self referral';end if;
 insert into public.ly_bill_listing values(listing,b.org,true,'published',now()+interval '1 year'),(bad_listing,b.org,true,'occupied',null),(other_listing,b.org,false,'published',null);
 if public.ly_bill_listing_visible(listing) or public.ly_bill_listing_visible(bad_listing) or not public.ly_bill_listing_visible(other_listing) then raise exception 'listing visibility';end if;
 for r in select * from f where idx between 2 and 4 order by idx loop
  if not public.ly_bill_attach(r.actor,r.org,code) or public.ly_bill_attach(r.actor,r.org,code) then raise exception 'duplicate referral';end if;
  intent=public.ly_bill_quote(r.actor,r.org,'monthly','mtn_momo',gen_random_uuid());
  if intent is null or public.ly_bill_active(r.org) then raise exception 'pending unlocked';end if;
  if public.ly_bill_confirm(intent,'event-'||r.idx,'mtn_momo','REF000'||r.idx,1) then raise exception 'wrong amount';end if;
  if not public.ly_bill_confirm(intent,'event-'||r.idx,'mtn_momo','REF000'||r.idx,case when r.idx=2 then 3000 else 2000 end) then raise exception 'confirm';end if;
  if not public.ly_bill_confirm(intent,'event-'||r.idx,'mtn_momo','REF000'||r.idx,case when r.idx=2 then 3000 else 2000 end) or not public.ly_bill_active(r.org) then raise exception 'replay';end if;
  if r.idx<4 and exists(select 1 from public.ly_bill_reward where parent_org=a.org) then raise exception 'early reward';end if;
 end loop;
 if not public.ly_bill_listing_visible(listing) or public.ly_bill_listing_visible(bad_listing) then raise exception 'listing restore';end if;
 if (select count(*) from public.ly_bill_reward where parent_org=a.org)<>1 then raise exception 'reward threshold';end if;
 select valid_until into expiry from public.ly_bill_subscription where org_id=a.org;
 if public.ly_bill_apply_rewards(a.org)<>1 or public.ly_bill_apply_rewards(a.org)<>0 then raise exception 'reward replay';end if;
 if (select valid_until from public.ly_bill_subscription where org_id=a.org)<>((expiry at time zone 'Africa/Douala')+interval '1 month') at time zone 'Africa/Douala' then raise exception 'month credit';end if;
 update public.ly_bill_subscription set valid_until=now() where org_id=a.org;
 select * into r from f where idx=5;
 if public.ly_bill_attach(r.actor,r.org,code) or public.ly_bill_referral_get(a.actor,a.org) is not null then raise exception 'suspended QR';end if;
 if has_table_privilege('authenticated','public.ly_bill_payment','SELECT') or has_function_privilege('authenticated','public.ly_bill_confirm(uuid,text,text,text,bigint)','EXECUTE') or has_function_privilege('anon','public.ly_bill_confirm(uuid,text,text,text,bigint)','EXECUTE') then raise exception 'ACL';end if;
end$$;

do $$declare owner_row record;op record;dev uuid:=gen_random_uuid();sess uuid:=gen_random_uuid();i uuid;other uuid;now_at timestamptz:=now();
begin
 select * into owner_row from f where idx=5;select * into op from f where idx=4;
 update public.ly_auth_accounts set role_code='support' where id=op.actor;
 insert into public.ly_auth_operators(account_id) values(op.actor);
 insert into public.ly_auth_devices(id,account_id,installation_id,session_id,refresh_hash) values(dev,op.actor,gen_random_uuid(),sess,'sms-fixture');
 insert into public.ly_bill_beneficiary_device values(dev,'mtn_momo',sess,'699000001',true);
 i=public.ly_bill_quote(owner_row.actor,owner_row.org,'monthly','mtn_momo',gen_random_uuid());
 if i is null then raise exception 'sms intent';end if;
 if public.ly_bill_declare(owner_row.actor,owner_row.org,i,'SMSTEST01','699000002',now_at)<>'pending' or public.ly_bill_active(owner_row.org) then raise exception 'declaration alone';end if;
 if public.ly_bill_ingest_credit(dev,op.actor,gen_random_uuid(),'mtn_momo','SMSTEST01','699000001',2000,'699000002',now_at,now_at,repeat('a',64))<>'denied' then raise exception 'wrong receiver session';end if;
 if public.ly_bill_ingest_credit(dev,op.actor,sess,'mtn_momo','SMSTEST01','699000001',2000,'699000002',now_at,now_at,repeat('a',64))<>'confirmed' or not public.ly_bill_active(owner_row.org) then raise exception 'match';end if;
 if public.ly_bill_ingest_credit(dev,op.actor,sess,'mtn_momo','SMSTEST01','699000001',2000,'699000002',now_at,now_at,repeat('a',64))<>'confirmed' or public.ly_bill_ingest_credit(dev,op.actor,sess,'mtn_momo','SMSTEST01','699000001',2001,'699000002',now_at,now_at,repeat('b',64))<>'denied' then raise exception 'replay';end if;
 if (select count(*) from public.ly_bill_period where org_id=owner_row.org)<>1 then raise exception 'duplicate payment';end if;
 if has_function_privilege('authenticated','public.ly_bill_ingest_credit(uuid,uuid,uuid,text,text,text,bigint,text,timestamptz,timestamptz,text)','EXECUTE') then raise exception 'capture ACL';end if;
end$$;
rollback;
select 'LOYABLE_N2_POSTGRES_PASS: server clock, quote snapshot, idempotent settlement, suspension, visibility, referral threshold, reward, reminder and ACL' as proof;
