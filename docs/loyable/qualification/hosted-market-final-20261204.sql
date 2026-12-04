-- Adapted existing N2 test.sql and N5 application-test.sql. Synthetic data only; P9001 rolls back all writes, no real collection. Do not expose as RPC.
do $hosted_market$
declare o uuid:=gen_random_uuid(); a uuid:=gen_random_uuid(); au uuid:=gen_random_uuid(); oo uuid:=gen_random_uuid(); op uuid:=gen_random_uuid(); ou uuid:=gen_random_uuid(); d uuid:=gen_random_uuid(); od uuid:=gen_random_uuid(); sess uuid:=gen_random_uuid(); st uuid:=gen_random_uuid(); unit uuid:=gen_random_uuid(); listing uuid:=gen_random_uuid(); req uuid:=gen_random_uuid(); allocation uuid:=gen_random_uuid(); q uuid; extra uuid; sub uuid; p jsonb; r jsonb; tm timestamptz:=now(); suffix text:=upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)); refpack text:='PK'||suffix; refextra text:='EX'||suffix; dest text:='699000001'; payer text:='699000002'; note text:='Synthetic authorized fixture review';
begin
 if exists(select 1 from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where not t.tgisinternal and n.nspname='auth' and c.relname='users') then raise exception 'unexpected auth triggers';end if;
 begin
  insert into auth.users(id) values(au),(ou);
  insert into public.ly_auth_orgs(id,name) values(o,'LOYABLE synthetic owner '||suffix),(oo,'LOYABLE synthetic operator '||suffix);
  insert into public.ly_auth_accounts(id,auth_user_id,login_id,auth_alias,org_id,display_name,role_code,password_change_required,discovery_completed,tour_completed,accepted_legal_documents) values
  (a,au,'LY-F'||suffix,lower('owner-'||suffix)||'@example.invalid',o,'Fixture owner','owner',false,true,true,array['terms:2026-11-v1','privacy:2026-11-v1']),
  (op,ou,'LY-S'||suffix,lower('support-'||suffix)||'@example.invalid',oo,'Fixture support','support',false,true,true,array['terms:2026-11-v1','privacy:2026-11-v1']);
  insert into public.ly_auth_operators(account_id) values(op);
  insert into public.ly_auth_devices(id,account_id,installation_id,session_id,refresh_hash) values(d,a,gen_random_uuid(),gen_random_uuid(),d::text),(od,op,gen_random_uuid(),sess,od::text);
  insert into public.ly_bill_beneficiary_device(device_id,channel,session_id,destination,active) values(od,'mtn_momo',sess,dest,true);
  if not public.ly_bill_free_activate(a,o) then raise exception 'FREE activation';end if;
  if public.ly_arch_workspace(a,o,d,'architecture_site_create',jsonb_build_object('event_id',st,'name','Fixture site'))->>'ok' is distinct from 'true' then raise exception 'FREE site';end if;
  if public.ly_property_workspace(a,o,d,'create_unit',jsonb_build_object('event_id',unit,'site_id',st,'label','Fixture unit'))->>'ok' is distinct from 'true' then raise exception 'FREE unit';end if;
  p:=jsonb_build_object('event_id',listing,'confirmed',true,'unit_id',unit,'title','Fixture paid publication '||suffix,'description','Synthetic publication only','city','Douala','neighborhood','Akwa','rent',20000);
  if public.ly_n5_application(a,o,d,'n5_listing_create',p)->>'state' is distinct from 'draft' then raise exception 'FREE draft';end if;
  select x into r from jsonb_array_elements(public.ly_n5_application(a,o,d,'n5_listing_list','{}')->'rows') x where x->>'id'=listing::text;
  if r->>'publication_access' is distinct from 'payment_required' then raise exception 'unpaid projection';end if;
  p:=jsonb_build_object('event_id',gen_random_uuid(),'confirmed',true,'record_id',listing);
  if public.ly_n5_application(a,o,d,'n5_listing_publish',p) is not null or public.ly_n5_listing_visible(listing) then raise exception 'FREE unpaid publication';end if;
  if public.ly_bill_market_quote(op,o,'pack6','mtn_momo',gen_random_uuid()) is not null or public.ly_bill_market_quote(a,o,'extra1','mtn_momo',gen_random_uuid()) is not null then raise exception 'market quote scope';end if;
  q:=public.ly_bill_market_quote(a,o,'pack6','mtn_momo',req);
  if q is null or public.ly_bill_market_quote(a,o,'pack6','mtn_momo',req) is distinct from q or public.ly_bill_market_quote(a,o,'pack6','orange_money',req) is not null then raise exception 'market quote replay';end if;
  if not exists(select 1 from public.ly_bill_market_intent where id=q and amount=2000 and publications=6 and status='pending') then raise exception 'pack tariff';end if;
  if public.ly_n5_market_allocate(op,listing,q,allocation,note,true) then raise exception 'unsettled allocation';end if;
  if public.ly_bill_market_declare(a,o,q,refpack,payer,tm)<>'pending' or exists(select 1 from public.ly_bill_market_payment where intent_id=q) then raise exception 'declaration without proof';end if;
  if public.ly_bill_ingest_credit(od,op,gen_random_uuid(),'mtn_momo',refpack,dest,2000,payer,tm,tm,repeat('c',64))<>'denied' then raise exception 'wrong receiving session';end if;
  if public.ly_bill_ingest_credit(od,op,sess,'mtn_momo',refpack,dest,2000,payer,tm,tm,repeat('c',64))<>'confirmed' or public.ly_bill_market_declare(a,o,q,refpack,payer,tm)<>'confirmed' then raise exception 'market match or replay';end if;
  if public.ly_n5_application(a,o,d,'n5_listing_publish',p) is not null then raise exception 'payment alone publishes';end if;
  if public.ly_n5_market_allocate(a,listing,q,allocation,note,true) or public.ly_n5_market_allocate(op,listing,q,allocation,note,false) then raise exception 'unreviewed allocation';end if;
  if not public.ly_n5_market_allocate(op,listing,q,allocation,note,true) or not public.ly_n5_market_allocate(op,listing,q,allocation,note,true) or public.ly_n5_market_allocate(op,listing,q,gen_random_uuid(),note,true) then raise exception 'allocation or replay';end if;
  if public.ly_n5_listing_visible(listing) then raise exception 'allocation alone publishes';end if;
  select x into r from jsonb_array_elements(public.ly_n5_application(a,o,d,'n5_listing_list','{}')->'rows') x where x->>'id'=listing::text;
  if r->>'publication_access' is distinct from 'paid_allocation' then raise exception 'allocation projection';end if;
  r:=public.ly_n5_application(a,o,d,'n5_listing_publish',p);
  if r->>'state' is distinct from 'published' then raise exception 'paid publication state: %',coalesce(r->>'state','null');end if;
  if not public.ly_n5_listing_visible(listing) then raise exception 'paid publication visibility';end if;
  if public.ly_bill_active(o) or not public.ly_bill_free_active(o) or public.ly_n5_application(a,o,d,'n5_provider_search','{}') is not null or exists(select 1 from public.ly_bill_period where org_id=o) then raise exception 'market leaked paid management';end if;
  extra:=public.ly_bill_market_quote(a,o,'extra1','mtn_momo',gen_random_uuid());
  if not exists(select 1 from public.ly_bill_market_intent where id=extra and amount=500 and publications=1 and status='pending') then raise exception 'extra tariff';end if;
  if public.ly_bill_ingest_credit(od,op,sess,'mtn_momo',refextra,dest,500,payer,tm,tm,repeat('d',64))<>'pending' then raise exception 'credit before declaration';end if;
  if public.ly_bill_market_declare(a,o,extra,refextra,payer,tm)<>'confirmed' then raise exception 'credit-first reconciliation';end if;
  sub:=public.ly_bill_quote_plan(a,o,'monthly','mtn_momo',gen_random_uuid(),'access');
  if sub is null or public.ly_bill_declare(a,o,sub,refextra,payer,tm)<>'denied' or public.ly_bill_confirm(sub,'reuse-'||suffix,'mtn_momo',refextra,500) then raise exception 'cross-product reuse';end if;
  if (select count(*) from public.ly_bill_market_payment where intent_id in(q,extra))<>2 or public.ly_bill_active(o) then raise exception 'settlement boundary';end if;
  update public.ly_bill_subscription set administratively_suspended=true where org_id=o;
  if public.ly_n5_listing_visible(listing) then raise exception 'suspended publication';end if;
  update public.ly_bill_subscription set administratively_suspended=false where org_id=o;
  update public.ly_n5_market_allocation set reviewed_at=now()-interval '3 months',expires_at=now()-interval '1 month' where listing_id=listing;
  if public.ly_n5_listing_visible(listing) or public.ly_n5_application(a,o,d,'n5_listing_publish',p) is not null then raise exception 'expired publication replay';end if;
  raise exception using errcode='P9001',message='LOYABLE synthetic rollback';
 exception when sqlstate 'P9001' then null;end;
 if exists(select 1 from public.ly_auth_orgs where id in(o,oo)) or exists(select 1 from auth.users where id in(au,ou)) or exists(select 1 from public.ly_bill_credit where reference in(refpack,refextra)) or exists(select 1 from public.ly_n5_listing where id=listing) then raise exception 'fixture rollback failed';end if;
end $hosted_market$;
select 'LOYABLE_HOSTED_N2_N5_SYNTHETIC_MARKET_PASS' as proof;
