-- Real PostgreSQL 17 transaction, synthetic identities only.
begin;
create temporary table f(idx integer primary key,org uuid,actor uuid,uid uuid);
insert into f select n,gen_random_uuid(),gen_random_uuid(),gen_random_uuid() from generate_series(1,7)n;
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
 if jsonb_array_length(public.ly_bill_reminder_inbox(b.actor,a.org))<>0 then raise exception 'foreign inbox';end if;
 if jsonb_array_length(public.ly_bill_reminder_inbox(a.actor,a.org))<>1 then raise exception 'inbox';end if;
 if (select state from public.ly_bill_reminder where org_id=a.org)<>'sent' then raise exception 'inbox sent';end if;
 if public.ly_bill_reminder_read(b.actor,a.org,(select valid_until from public.ly_bill_subscription where org_id=a.org)) then raise exception 'foreign read';end if;
 if not public.ly_bill_reminder_read(a.actor,a.org,(select valid_until from public.ly_bill_subscription where org_id=a.org)) then raise exception 'read';end if;
 if (select state from public.ly_bill_reminder where org_id=a.org)<>'read' then raise exception 'read state';end if;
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
 select first_intent into intent from public.ly_bill_referral where child_org=b.org;
 if not public.ly_bill_record_refund(intent,'refund-fixture-2','REFUND002',3000) or not public.ly_bill_record_refund(intent,'refund-fixture-2','REFUND002',3000) then raise exception 'refund record replay';end if;
 if (select count(*) from public.ly_bill_reward_adjustment where parent_org=a.org)<>1 or (select state from public.ly_bill_reward where parent_org=a.org and wave=1)<>'review' or not exists(select 1 from public.ly_bill_referral where child_org=b.org and invalidated_at is not null) then raise exception 'compensation ledger';end if;
 if public.ly_bill_confirm(intent,'event-2','mtn_momo','REF0002',3000) then raise exception 'refunded credit replay';end if;
 if has_function_privilege('authenticated','public.ly_bill_record_refund(uuid,text,text,bigint)','EXECUTE') then raise exception 'refund ACL';end if;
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
 if public.ly_bill_ingest_credit(dev,op.actor,sess,'mtn_momo','SMSTEST01','699000001',2000,'699000002',now_at,now_at,repeat('a',64))<>'confirmed' then raise exception 'match result';end if;
 if not public.ly_bill_active(owner_row.org) then raise exception 'match entitlement';end if;
 if public.ly_bill_ingest_credit(dev,op.actor,sess,'mtn_momo','SMSTEST01','699000001',2000,'699000002',now_at,now_at,repeat('a',64))<>'confirmed' or public.ly_bill_ingest_credit(dev,op.actor,sess,'mtn_momo','SMSTEST01','699000001',2001,'699000002',now_at,now_at,repeat('b',64))<>'denied' then raise exception 'replay';end if;
 if (select count(*) from public.ly_bill_period where org_id=owner_row.org)<>1 then raise exception 'duplicate payment';end if;
 if has_function_privilege('authenticated','public.ly_bill_ingest_credit(uuid,uuid,uuid,text,text,text,bigint,text,timestamptz,timestamptz,text)','EXECUTE') then raise exception 'capture ACL';end if;
end$$;
-- Marketplace settlement is independent of subscription; the same SMS cannot pay two products.
do $market$declare o uuid:=gen_random_uuid();a uuid:=gen_random_uuid();u uuid:=gen_random_uuid();q uuid;extra uuid;req uuid:=gen_random_uuid();at_time timestamptz:=now();op record;bd record;other record;sub uuid;
begin
 insert into auth.users(id) values(u);
 insert into public.ly_auth_orgs(id,name) values(o,'Marketplace independent fixture');
 insert into public.ly_auth_accounts(id,auth_user_id,login_id,auth_alias,org_id,display_name,role_code,password_change_required) values(a,u,'LY-MARKETFIX','marketfixture@example.invalid',o,'Marketplace fixture','owner',false);
 select * into op from f where idx=4;
 select * into bd from public.ly_bill_beneficiary_device where channel='mtn_momo' limit 1;
 select * into other from f where idx=5;
 if public.ly_bill_market_quote(other.actor,o,'pack6','mtn_momo',gen_random_uuid()) is not null or public.ly_bill_market_quote(a,o,'extra1','mtn_momo',gen_random_uuid()) is not null then raise exception 'market quote scope';end if;
 q:=public.ly_bill_market_quote(a,o,'pack6','mtn_momo',req);
 if q is null or public.ly_bill_market_quote(a,o,'pack6','mtn_momo',req) is distinct from q or public.ly_bill_market_quote(a,o,'pack6','orange_money',req) is not null then raise exception 'market idempotence';end if;
 if not exists(select 1 from public.ly_bill_market_intent where id=q and amount=2000 and publications=6 and status='pending') then raise exception 'market tariff';end if;
 if public.ly_bill_market_declare(a,o,q,'SMSTEST01','699000002',at_time)<>'denied' then raise exception 'subscription credit reused';end if;
 if public.ly_bill_market_declare(a,o,q,'MARKETPACK01','699000002',at_time)<>'pending' then raise exception 'market declaration';end if;
 if exists(select 1 from public.ly_bill_market_payment where intent_id=q) then raise exception 'market declaration without proof';end if;
 if public.ly_bill_ingest_credit(bd.device_id,op.actor,bd.session_id,'mtn_momo','MARKETPACK01',bd.destination,2000,'699000002',at_time,at_time,repeat('c',64))<>'confirmed' then raise exception 'market SMS match';end if;
 if public.ly_bill_market_declare(a,o,q,'MARKETPACK01','699000002',at_time)<>'confirmed' then raise exception 'market replay';end if;
 if exists(select 1 from public.ly_bill_subscription where org_id=o) or public.ly_bill_active(o) or exists(select 1 from public.ly_bill_period where org_id=o) or (select count(*) from public.ly_bill_market_payment where intent_id=q)<>1 then raise exception 'market changed management rights';end if;
 extra:=public.ly_bill_market_quote(a,o,'extra1','mtn_momo',gen_random_uuid());
 if not exists(select 1 from public.ly_bill_market_intent where id=extra and amount=500 and publications=1 and status='pending') then raise exception 'market extra tariff';end if;
 if public.ly_bill_ingest_credit(bd.device_id,op.actor,bd.session_id,'mtn_momo','MARKETEXTRA01',bd.destination,500,'699000002',at_time,at_time,repeat('d',64))<>'pending' then raise exception 'market credit first';end if;
 if public.ly_bill_market_declare(a,o,extra,'MARKETEXTRA01','699000002',at_time)<>'confirmed' then raise exception 'market credit first match';end if;
 insert into public.ly_bill_subscription(org_id,room_count) values(o,1);
 sub:=public.ly_bill_quote_plan(a,o,'monthly','mtn_momo',gen_random_uuid(),'access');
 if sub is null or public.ly_bill_declare(a,o,sub,'MARKETEXTRA01','699000002',at_time)<>'denied' or public.ly_bill_confirm(sub,'market-reuse-denied','mtn_momo','MARKETEXTRA01',500) then raise exception 'market credit reused for subscription';end if;
 if public.ly_bill_active(o) or has_function_privilege('authenticated','public.ly_bill_market_quote(uuid,uuid,text,text,uuid)','EXECUTE') or has_table_privilege('anon','public.ly_bill_market_payment','SELECT') then raise exception 'market boundary';end if;
end$market$;
-- Ambiguous normalized name and payer are flagged, not rewarded or used to deny a paid subscription.
do $$declare parent_row record;other record;third record;code text;intent uuid;prior_intent uuid;at_time timestamptz:=now();
begin
 select * into parent_row from f where idx=1;select * into other from f where idx=6;select * into third from f where idx=7;
 update public.ly_bill_subscription set valid_until=now()+interval '1 month' where org_id=parent_row.org;
 code=public.ly_bill_referral_get(parent_row.actor,parent_row.org);
 update public.ly_auth_orgs set name='FIXTURE 1' where id=other.org;
 if not public.ly_bill_attach(other.actor,other.org,code) then raise exception 'name review attach';end if;
 intent=public.ly_bill_quote(other.actor,other.org,'monthly','mtn_momo',gen_random_uuid());
 if not public.ly_bill_confirm(intent,'duplicate-name-fixture','mtn_momo','DUPNAME01',2000) then raise exception 'name review payment';end if;
 if not public.ly_bill_active(other.org) or not exists(select 1 from public.ly_bill_referral where child_org=other.org and review_reason='duplicate_name' and qualified_at is null) then raise exception 'name review';end if;
 if not public.ly_bill_attach(third.actor,third.org,code) then raise exception 'payer review attach';end if;
 intent=public.ly_bill_quote(third.actor,third.org,'monthly','mtn_momo',gen_random_uuid());
 select first_intent into prior_intent from public.ly_bill_referral where child_org=(select org from f where idx=3);
 insert into public.ly_bill_declaration(intent_id,channel,reference,payer,occurred_at) values(prior_intent,'mtn_momo','DUPPAYEROLD','699000009',at_time),(intent,'mtn_momo','DUPPAYERNEW','699000009',at_time);
 if not public.ly_bill_confirm(intent,'duplicate-payer-fixture','mtn_momo','DUPPAYERNEW',2000) then raise exception 'payer review payment';end if;
 if not public.ly_bill_active(third.org) or not exists(select 1 from public.ly_bill_referral where child_org=third.org and review_reason='duplicate_payer' and qualified_at is null) then raise exception 'payer review';end if;
 if (select count(*) from public.ly_bill_reward where parent_org=parent_row.org)<>1 then raise exception 'review creates reward';end if;
end$$;
-- Contradiction: suspension, reactivation and inactive organization must not leak stale unread reminders.
do $$declare x record; due timestamptz:=now()+interval '36 hours';
begin
 select * into x from f where idx=5;
 update public.ly_bill_subscription set valid_until=due,administratively_suspended=false where org_id=x.org;
 perform public.ly_bill_prepare_reminders();
 if jsonb_array_length(public.ly_bill_reminder_inbox(x.actor,x.org))<>1 then raise exception 'fresh reminder missing';end if;
 update public.ly_bill_subscription set administratively_suspended=true where org_id=x.org;
 if public.ly_bill_reminder_read(x.actor,x.org,due) then raise exception 'suspended reminder read before refresh';end if;
 if jsonb_array_length(public.ly_bill_reminder_inbox(x.actor,x.org))<>0 then raise exception 'stale reminder after suspension';end if;
 if public.ly_bill_reminder_read(x.actor,x.org,due) then raise exception 'cancelled reminder read';end if;
 update public.ly_bill_subscription set administratively_suspended=false where org_id=x.org;
 if jsonb_array_length(public.ly_bill_reminder_inbox(x.actor,x.org))<>1 then raise exception 'reactivated reminder missing';end if;
 update public.ly_auth_orgs set active=false where id=x.org;
 perform public.ly_bill_prepare_reminders();
 if (select state from public.ly_bill_reminder where org_id=x.org and deadline=due)<>'cancelled' then raise exception 'inactive org reminder';end if;
 if jsonb_array_length(public.ly_bill_reminder_inbox(x.actor,x.org))<>0 then raise exception 'inactive org inbox';end if;
end$$;
-- Existing N2 recipe: marginal pricing and FREE candidate guards; settlement unchanged.
do $$declare n integer; expected bigint;begin
 foreach n in array array[1,5,6,20,21,50,51,100,101,200] loop
  expected:=case n when 1 then 500 when 5 then 2500 when 6 then 2900 when 20 then 8500 when 21 then 8800 when 50 then 17500 when 51 then 17750 when 100 then 30000 when 101 then 30250 when 200 then 55000 end;
  if public.ly_bill_catalog_price('access',n,'monthly',false) is distinct from expected or public.ly_bill_catalog_price('premium',n,'monthly',false) is distinct from expected*2 or public.ly_bill_catalog_price('access',n,'annual',true) is distinct from expected*10 or public.ly_bill_catalog_price('premium',n,'annual',true) is distinct from expected*20 then raise exception 'catalogue tariff mismatch at %',n;end if;
 end loop;
 if public.ly_bill_catalog_price('access',0,'monthly',true) is not null or public.ly_bill_catalog_price('premium',1,'annual',false) is not null or public.ly_bill_catalog_price('other',1,'monthly',true) is not null or public.ly_bill_catalog_price('access',1,'annual',null) is not null then raise exception 'invalid catalogue quote accepted';end if;
 if has_function_privilege('anon','public.ly_bill_catalog_price(text,integer,text,boolean)','execute') or has_function_privilege('authenticated','public.ly_bill_catalog_price(text,integer,text,boolean)','execute') then raise exception 'catalogue ACL';end if;
end$$;
do $$declare u integer;t integer;begin
 for u in 0..2 loop for t in 0..3 loop
  if public.ly_bill_free_candidate(u,t,false,false) is distinct from (u<=1 and t<=2) then raise exception 'free quota mismatch %, %',u,t;end if;
 end loop;end loop;
 if public.ly_bill_free_candidate(-1,0,false,false) or public.ly_bill_free_candidate(1,-1,false,false) or public.ly_bill_free_candidate(1,2,true,false) or public.ly_bill_free_candidate(1,2,false,true) or public.ly_bill_free_candidate(null,2,false,false) or public.ly_bill_free_candidate(1,null,false,false) or public.ly_bill_free_candidate(1,2,null,false) or public.ly_bill_free_candidate(1,2,false,null) then raise exception 'free boundary bypass';end if;
 if has_function_privilege('anon','public.ly_bill_free_candidate(integer,integer,boolean,boolean)','execute') or has_function_privilege('authenticated','public.ly_bill_free_candidate(integer,integer,boolean,boolean)','execute') then raise exception 'free ACL';end if;
 if not public.ly_bill_services_candidate('access',true,false) or not public.ly_bill_services_candidate('premium',true,false) or public.ly_bill_services_candidate('free',true,false) or public.ly_bill_services_candidate('unknown',true,false) or public.ly_bill_services_candidate(null,true,false) or public.ly_bill_services_candidate('access',false,false) or public.ly_bill_services_candidate('premium',true,true) or public.ly_bill_services_candidate('access',null,false) or public.ly_bill_services_candidate('premium',true,null) then raise exception 'NAXA SERVICES entitlement bypass';end if;
 if has_function_privilege('anon','public.ly_bill_services_candidate(text,boolean,boolean)','execute') or has_function_privilege('authenticated','public.ly_bill_services_candidate(text,boolean,boolean)','execute') then raise exception 'services ACL';end if;
end$$;

-- Explicit marginal quote, immutable settlement, scope and incompatible concurrent plan.
do $plans$declare o uuid:=gen_random_uuid();a uuid:=gen_random_uuid();u uuid:=gen_random_uuid();q uuid;other uuid;rid uuid:=gen_random_uuid();foreign_actor uuid;begin
 insert into auth.users(id) values(u);
 insert into public.ly_auth_orgs(id,name) values(o,'Plan fixture');
 insert into public.ly_auth_accounts(id,auth_user_id,login_id,auth_alias,org_id,display_name,role_code,password_change_required,discovery_completed,tour_completed,accepted_legal_documents) values(a,u,'LY-PLANFIX','planfixture@example.invalid',o,'Plan fixture','owner',false,true,true,array['terms:2026-11-v1','privacy:2026-11-v1']);
 insert into public.ly_bill_subscription(org_id,room_count,annual_eligible) values(o,6,true);
 select actor into foreign_actor from f where idx=1;
 if public.ly_bill_quote_plan(foreign_actor,o,'monthly','mtn_momo',gen_random_uuid(),'access') is not null or public.ly_bill_quote_plan(a,o,'monthly','mtn_momo',gen_random_uuid(),'free') is not null then raise exception 'plan quote scope';end if;
 q:=public.ly_bill_quote_plan(a,o,'monthly','mtn_momo',rid,'access');
 other:=public.ly_bill_quote_plan(a,o,'monthly','mtn_momo',gen_random_uuid(),'premium');
 if q is null or other is null or public.ly_bill_quote_plan(a,o,'monthly','mtn_momo',rid,'access') is distinct from q or public.ly_bill_quote_plan(a,o,'monthly','mtn_momo',rid,'premium') is not null then raise exception 'plan idempotence';end if;
 if not exists(select 1 from public.ly_bill_intent where id=q and plan='access' and tariff_version='marginal-v1' and amount=2900 and unit_price=500) then raise exception 'plan snapshot';end if;
 if public.ly_bill_confirm(q,'plan-null-channel',null,'PLANNULL01',2900) is distinct from false then raise exception 'null settlement channel';end if;
 if public.ly_bill_declare(a,o,q,null,'699000002',now()) is distinct from 'denied' or public.ly_bill_declare(a,o,q,'PLANNULL02',null,now()) is distinct from 'denied' then raise exception 'null declaration proof';end if;
 update public.ly_auth_accounts set active=false where id=a;
 if public.ly_bill_confirm(q,'plan-inactive-owner','mtn_momo','PLANBLOCK01',2900) is distinct from false then raise exception 'inactive owner settlement';end if;
 update public.ly_auth_accounts set active=true where id=a;
 update public.ly_auth_orgs set active=false where id=o;
 if public.ly_bill_confirm(q,'plan-inactive-org','mtn_momo','PLANBLOCK02',2900) is distinct from false then raise exception 'inactive org settlement';end if;
 update public.ly_auth_orgs set active=true where id=o;
 if not exists(select 1 from public.ly_bill_intent where id=q and status='pending') or exists(select 1 from public.ly_bill_payment where intent_id=q) then raise exception 'denied settlement mutated ledger';end if;
 if public.ly_bill_confirm(q,'plan-wrong-amount','mtn_momo','PLANWRONG01',3000) or not public.ly_bill_confirm(q,'plan-access-confirm','mtn_momo','PLANACCESS01',2900) then raise exception 'plan settlement';end if;
 if public.ly_bill_confirm(other,'plan-racing-premium','mtn_momo','PLANPREMIUM01',5800) or public.ly_bill_quote_plan(a,o,'monthly','mtn_momo',gen_random_uuid(),'premium') is not null then raise exception 'incompatible midperiod plan';end if;
 if not exists(select 1 from public.ly_bill_subscription where org_id=o and paid_plan='access' and paid_rooms=6) or not exists(select 1 from public.ly_bill_period where intent_id=q and plan='access' and tariff_version='marginal-v1' and amount=2900) then raise exception 'settled plan persistence';end if;
 q:=public.ly_bill_quote(a,o,'annual','orange_money',gen_random_uuid());
 if not exists(select 1 from public.ly_bill_intent where id=q and amount=29000 and plan='access') then raise exception 'legacy caller renews settled plan';end if;
 update public.ly_bill_subscription set valid_until=now()+interval '24 hours' where org_id=o;
 perform public.ly_bill_prepare_reminders();
 if not exists(select 1 from public.ly_bill_reminder where org_id=o and amount=2900) then raise exception 'plan reminder price';end if;
 if has_function_privilege('authenticated','public.ly_bill_quote_plan(uuid,uuid,text,text,uuid,text)','execute') or has_function_privilege('anon','public.ly_bill_quote_plan(uuid,uuid,text,text,uuid,text)','execute') then raise exception 'plan ACL';end if;
end$plans$;
rollback;
select 'LOYABLE_N2_POSTGRES_PASS: server clock, quote snapshot, idempotent settlement, suspension, visibility, referral threshold, reward, reminder and ACL' as proof;
