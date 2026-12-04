-- Independent disposable PostgreSQL qualification, no hosted mutations.
begin;
create function pg_temp.expect_state(actual jsonb, expected text, label text) returns void language plpgsql as $expect$begin if actual->>'state' is distinct from expected then raise exception '% expected % got %',label,expected,actual;end if;end $expect$;
do $test$
declare personal uuid:=gen_random_uuid(); a uuid:=gen_random_uuid(); d uuid:=gen_random_uuid(); other uuid:=gen_random_uuid(); op uuid:=gen_random_uuid(); od uuid:=gen_random_uuid(); o1 uuid:=gen_random_uuid(); o2 uuid:=gen_random_uuid(); s1 uuid:=gen_random_uuid(); s2 uuid:=gen_random_uuid(); owner uuid:=gen_random_uuid(); owner2 uuid:=gen_random_uuid(); u1 uuid:=gen_random_uuid(); u2 uuid:=gen_random_uuid(); m1 uuid:=gen_random_uuid(); m2 uuid:=gen_random_uuid(); l1 uuid:=gen_random_uuid(); l2 uuid:=gen_random_uuid(); e1 uuid:=gen_random_uuid(); e2 uuid:=gen_random_uuid(); z record; au uuid; p jsonb; r jsonb; cap text:=current_setting('loyable.test_cap'); own_d uuid:=gen_random_uuid(); own2_d uuid:=gen_random_uuid(); staff uuid:=gen_random_uuid(); staff_d uuid:=gen_random_uuid(); pub uuid:=gen_random_uuid(); pub_d uuid:=gen_random_uuid(); sup uuid:=gen_random_uuid(); sup_d uuid:=gen_random_uuid(); settlement uuid:=gen_random_uuid(); vacant uuid:=gen_random_uuid(); listing uuid:=gen_random_uuid(); assisted uuid:=gen_random_uuid(); provider uuid:=gen_random_uuid(); other_provider uuid:=gen_random_uuid(); mission uuid:=gen_random_uuid(); mission2 uuid:=gen_random_uuid(); conversation uuid:=gen_random_uuid(); quote1 uuid:=gen_random_uuid(); quote2 uuid:=gen_random_uuid(); cam uuid:=gen_random_uuid(); link uuid:=gen_random_uuid(); msg uuid:=gen_random_uuid(); q jsonb; note jsonb:='{"note":"Synthetic authorized fixture reason"}'; today date:=(now() at time zone 'Africa/Douala')::date;
begin
 insert into public.ly_auth_orgs(id,name) values(personal,'Personal'),(op,'Other personal'),(o1,'Landlord one'),(o2,'Landlord two');
 for z in select * from (values(a,personal,'tenant','TEN01'),(other,op,'tenant','TEN02'),(owner,o1,'owner','OWN01'),(owner2,o2,'owner','OWN02')) v(id,org,role,code) loop
  au:=gen_random_uuid();insert into auth.users(id) values(au);
  insert into public.ly_auth_accounts(id,auth_user_id,login_id,auth_alias,org_id,display_name,role_code,password_change_required,discovery_completed,tour_completed,accepted_legal_documents) values(z.id,au,'LY-N5'||z.code,z.code||'@example.invalid',z.org,z.code,z.role,false,true,true,array['terms:2026-11-v1','privacy:2026-11-v1']);
 end loop;
 insert into public.ly_auth_devices(id,account_id,installation_id,session_id,refresh_hash) values(d,a,gen_random_uuid(),gen_random_uuid(),d::text),(od,other,gen_random_uuid(),gen_random_uuid(),od::text);
 insert into public.ly_auth_personal_tenants values(a,personal),(other,op);
 insert into public.ly_auth_sites(id,org_id,name) values(s1,o1,'Site one'),(s2,o2,'Site two');
 insert into public.ly_auth_tenant_memberships(id,tenant_id,landlord_org_id,site_id,created_by,state) values(m1,a,o1,s1,owner,'active'),(m2,a,o2,s2,owner2,'active');
 insert into public.ly_property_unit(id,org_id,site_id,label) values(u1,o1,s1,'Unit one'),(u2,o2,s2,'Unit two');
 insert into public.ly_property_lease(id,org_id,unit_id,membership_id,starts_on,ends_on,monthly_rent) values(l1,o1,u1,m1,today-1,today+30,10000),(l2,o2,u2,m2,today-1,today+30,20000);
 insert into public.ly_bill_subscription(org_id,room_count,paid_rooms,valid_until) values(o1,1,1,now()+interval '1 day'),(o2,1,1,now()-interval '1 day');

 insert into public.ly_auth_devices(id,account_id,installation_id,session_id,refresh_hash) values(own_d,owner,gen_random_uuid(),gen_random_uuid(),own_d::text),(own2_d,owner2,gen_random_uuid(),gen_random_uuid(),own2_d::text);
 for z in select * from (values(staff,'concierge','STAFF',staff_d),(pub,'publisher','PUB',pub_d),(sup,'support','SUP',sup_d)) v(id,role,code,device) loop
  au:=gen_random_uuid();insert into auth.users(id) values(au);
  insert into public.ly_auth_accounts(id,auth_user_id,login_id,auth_alias,org_id,display_name,role_code,password_change_required,discovery_completed,tour_completed,accepted_legal_documents) values(z.id,au,'LY-N5'||z.code,z.code||'@example.invalid',o1,z.code,z.role,false,true,true,array['terms:2026-11-v1','privacy:2026-11-v1']);
  insert into public.ly_auth_devices(id,account_id,installation_id,session_id,refresh_hash) values(z.device,z.id,gen_random_uuid(),gen_random_uuid(),z.device::text);
 end loop;
 insert into public.ly_auth_scopes(account_id,org_id,site_id) values(staff,o1,s1);
 insert into public.ly_auth_operators(account_id) values(sup);
 insert into public.ly_property_unit(id,org_id,site_id,label) values(vacant,o1,s1,'Vacant fixture');
 insert into public.ly_n5_provider(id,name,category,city,neighborhood,specialty,active,available,verified_at) values(provider,'Repair fixture','repair','Douala','Akwa','Electronics',true,true,now()),(other_provider,'Other fixture','carpentry','Yaounde','Centre','Wood',true,false,now());
 p:=jsonb_build_object('event_id',e1,'lease_id',l1,'title','Fixture problem','description','Synthetic diagnostic only');
 perform pg_temp.expect_state(public.ly_n5_tenant_workspace(a,personal,d,'maintenance_create',p),'received','tenant fixture');
 p:=jsonb_build_object('confirmed',true,'event_id',gen_random_uuid(),'record_id',e1)||note;
 if cap in ('27','28','29') then
  perform pg_temp.expect_state(public.ly_n5_application(owner,o1,own_d,'n5_maintenance_triage',p||'{"priority":"normal"}'),'qualified','triage');
 end if;
 update public.ly_bill_subscription set valid_until=now()+interval '1 hour' where org_id=o2;
 if cap='24' then
  p:=jsonb_build_object('event_id',listing,'confirmed',true,'unit_id',vacant,'title','Fixture studio','description','Description publique fixture','city','Douala','neighborhood','Akwa','property_type','studio','rent',20000);
  r:=public.ly_n5_application(owner,o1,own_d,'n5_listing_create',p);perform pg_temp.expect_state(r,'draft','draft');
  if public.ly_n5_application(owner,o1,own_d,'n5_listing_create',p) is distinct from r then raise exception 'listing replay';end if;
  if public.ly_n5_application(owner,o1,own_d,'n5_listing_create',p||'{"title":"collision"}') is not null then raise exception 'listing collision';end if;
  if jsonb_array_length(public.ly_n5_market_search('{}')->'rows')<>0 then raise exception 'draft leak';end if;
  if jsonb_array_length(public.ly_n5_application(owner,o1,own_d,'n5_listing_list','{}')->'rows')<>1 then raise exception 'listing list';end if;
  p:=jsonb_build_object('event_id',gen_random_uuid(),'confirmed',true,'record_id',listing);
  if public.ly_n5_application(owner2,o2,own2_d,'n5_listing_publish',p) is not null then raise exception 'foreign publication';end if;
  perform pg_temp.expect_state(public.ly_n5_application(owner,o1,own_d,'n5_listing_publish',p),'published','publish');
  r:=public.ly_n5_market_search('{"city":"Douala","neighborhood":"Akwa","property_type":"studio","max_rent":20000}');
  if jsonb_array_length(r->'rows')<>1 or (r->'rows'->0) ?| array['org_id','unit_id','actor','address','tenant_id'] then raise exception 'market projection %',r;end if;
  if jsonb_array_length(public.ly_n5_market_search('{"max_rent":19999}')->'rows')<>0 then raise exception 'rent filter';end if;
  if jsonb_array_length(public.ly_n5_application(a,personal,d,'n5_marketplace_search','{}')->'rows')<>1 then raise exception 'authenticated marketplace';end if;
  -- CAP-24 direct lookup and deterministic page boundaries share public visibility.
  if jsonb_array_length(public.ly_n5_market_search('{"offset":0}')->'rows')<>1 then raise exception 'first page';end if;
  if jsonb_array_length(public.ly_n5_market_search('{"offset":1}')->'rows')<>0 then raise exception 'second page';end if;
  if jsonb_array_length(public.ly_n5_market_search('{"offset":-1}')->'rows')<>0 then raise exception 'negative offset';end if;
  if jsonb_array_length(public.ly_n5_market_search('{"offset":"invalid"}')->'rows')<>0 then raise exception 'invalid offset';end if;
  r:=public.ly_n5_market_search('{}');
  if jsonb_array_length(public.ly_n5_market_search(jsonb_build_object('listing_id',r->'rows'->0->>'id'))->'rows')<>1 then raise exception 'direct visible listing';end if;
  if jsonb_array_length(public.ly_n5_market_search(jsonb_build_object('listing_id',gen_random_uuid()))->'rows')<>0 then raise exception 'unknown listing';end if;
  -- More than 100 actual listings, stable order and no overlap, with strict input validation.
  insert into public.ly_property_unit(id,org_id,site_id,label) select gen_random_uuid(),o1,s1,'Page fixture '||i from generate_series(1,101) i;
  insert into public.ly_n5_listing(id,org_id,unit_id,actor,title,description,city,neighborhood,property_type,rent,partner,state)
   select gen_random_uuid(),o1,u.id,owner,u.label,'Synthetic public pagination description','Douala','Akwa','studio',20000,true,'published' from public.ly_property_unit u where u.org_id=o1 and u.label like 'Page fixture %';
  r:=public.ly_n5_market_search('{"limit":100}');q:=public.ly_n5_market_search('{"offset":100,"limit":100}');
  if jsonb_array_length(r->'rows')<>100 or r->>'next_offset' is distinct from '100' or r->>'has_more' is distinct from 'true' or jsonb_array_length(q->'rows')<>2 or q->>'has_more' is distinct from 'false' then raise exception 'pagination boundary';end if;
  if exists(select 1 from jsonb_array_elements(r->'rows') as page_one(item) join jsonb_array_elements(q->'rows') as page_two(item) on page_one.item->>'id'=page_two.item->>'id') then raise exception 'overlapping pages';end if;
  if public.ly_n5_market_search('{"limit":100}') is distinct from r or jsonb_array_length(public.ly_n5_market_search('{"limit":101}')->'rows')<>0 or jsonb_array_length(public.ly_n5_market_search('{"offset":null}')->'rows')<>0 then raise exception 'unstable or invalid paging';end if;
  delete from public.ly_n5_listing where org_id=o1 and title like 'Page fixture %';
  delete from public.ly_property_unit where org_id=o1 and label like 'Page fixture %';
  q:=jsonb_build_object('event_id',gen_random_uuid(),'confirmed',true,'record_id',listing,'expected_revision',2,'title','Updated fixture studio','rent',22000);
  if public.ly_n5_application(owner2,o2,own2_d,'n5_listing_edit',q) is not null then raise exception 'foreign edit';end if;
  r:=public.ly_n5_application(owner,o1,own_d,'n5_listing_edit',q);
  if r->>'revision' is distinct from '3' or public.ly_n5_application(owner,o1,own_d,'n5_listing_edit',q) is distinct from r then raise exception 'edit/replay %',r;end if;
  if public.ly_n5_application(owner,o1,own_d,'n5_listing_edit',q||jsonb_build_object('event_id',gen_random_uuid())) is not null then raise exception 'stale edit';end if;
  if public.ly_n5_application(owner,o1,own_d,'n5_listing_edit',q||jsonb_build_object('event_id',gen_random_uuid(),'expected_revision',3,'unit_id',u1)) is not null then raise exception 'unit reassignment';end if;
  if jsonb_array_length(public.ly_n5_market_search('{"query":"updated","min_rent":21000,"max_rent":23000}')->'rows')<>1 or jsonb_array_length(public.ly_n5_market_search('{"min_rent":23000}')->'rows')<>0 then raise exception 'new search filters';end if;
  q:=jsonb_build_object('record_id',listing);
  if public.ly_n5_application(owner2,o2,own2_d,'n5_listing_stats',q) is not null then raise exception 'foreign views';end if;
  r:=public.ly_n5_market_detail(listing,quote1);
  if r->>'rent' is distinct from '22000' or public.ly_n5_market_detail(listing,quote1) is distinct from r or public.ly_n5_market_detail(gen_random_uuid(),quote1) is not null then raise exception 'detail view/replay/collision';end if;
  r:=public.ly_n5_application(owner,o1,own_d,'n5_listing_stats',q);
  if r->>'views' is distinct from '1' or jsonb_array_length(r->'daily')<>30 then raise exception 'view count %',r;end if;
  update public.ly_bill_subscription set valid_until=now()-interval '1 hour' where org_id=o1;
  if public.ly_n5_market_detail(listing,quote2) is not null or jsonb_array_length(public.ly_n5_market_search('{}')->'rows')<>0 then raise exception 'expired listing visible';end if;
  update public.ly_bill_subscription set valid_until=now()+interval '1 hour' where org_id=o1;
  if jsonb_array_length(public.ly_n5_market_search('{}')->'rows')<>1 then raise exception 'renewal did not restore';end if;
  -- Occupancy is authoritative and vacancy does not itself republish a previously withdrawn listing.
  insert into public.ly_property_lease(id,org_id,unit_id,membership_id,starts_on,ends_on,monthly_rent) values(quote2,o1,vacant,m1,today,today+30,22000);
  if public.ly_n5_listing_visible(listing) or (select withdrawal_reason from public.ly_n5_listing where id=listing) is distinct from 'occupied' then raise exception 'occupied listing';end if;
  insert into public.ly_property_lease_close(lease_id,actor,note) values(quote2,owner,'Synthetic closure fixture');
  if public.ly_n5_listing_visible(listing) then raise exception 'silent republication';end if;
  perform pg_temp.expect_state(public.ly_n5_application(owner,o1,own_d,'n5_listing_publish',p||jsonb_build_object('event_id',gen_random_uuid())),'published','explicit republication');
  perform pg_temp.expect_state(public.ly_n5_application(owner,o1,own_d,'n5_listing_withdraw',p||jsonb_build_object('event_id',gen_random_uuid())||note),'withdrawn','withdraw');
  if jsonb_array_length(public.ly_n5_market_search('{}')->'rows')<>0 then raise exception 'withdrawal visible';end if;
  -- FREE Marketplace: payment alone does not publish, a reviewed allocation is required.
  update public.ly_property_lease set starts_on=today-30,ends_on=today-1 where id=l2;
  update public.ly_bill_subscription set valid_until=null,paid_rooms=0 where org_id=o2;
  if not public.ly_bill_free_activate(owner2,o2) then raise exception 'free market fixture';end if;
  p:=jsonb_build_object('event_id',assisted,'confirmed',true,'unit_id',u2,'title','Free paid market fixture','description','Synthetic paid publication fixture','city','Douala','neighborhood','Akwa','rent',20000);
  perform pg_temp.expect_state(public.ly_n5_application(owner2,o2,own2_d,'n5_listing_create',p),'draft','free draft');
  select x into r from jsonb_array_elements(public.ly_n5_application(owner2,o2,own2_d,'n5_listing_list','{}')->'rows') x where x->>'id'=assisted::text;
  if r->>'publication_access' is distinct from 'payment_required' then raise exception 'publication entitlement unpaid %',r;end if;
  p:=jsonb_build_object('event_id',gen_random_uuid(),'confirmed',true,'record_id',assisted);
  if public.ly_n5_application(owner2,o2,own2_d,'n5_listing_publish',p) is not null or public.ly_n5_listing_visible(assisted) then raise exception 'free unpaid visibility';end if;
  settlement:=public.ly_bill_market_quote(owner2,o2,'pack6','mtn_momo',gen_random_uuid());
  if settlement is null or public.ly_n5_market_allocate(sup,assisted,settlement,gen_random_uuid(),'Manual tariff reviewed fixture',true) then raise exception 'unsettled allocation';end if;
  -- N2 already proves independent SMS matching; seed confirmed ledger only in this disposable N5 test.
  update public.ly_bill_market_intent set status='confirmed' where id=settlement;
  insert into public.ly_bill_market_payment(intent_id,channel,reference,amount) values(settlement,'mtn_momo','N5MARKETFIX01',2000);
  if public.ly_n5_application(owner2,o2,own2_d,'n5_listing_publish',p) is not null then raise exception 'payment alone publishes';end if;
  if public.ly_n5_market_allocate(owner2,assisted,settlement,gen_random_uuid(),'Manual tariff reviewed fixture',true) or public.ly_n5_market_allocate(sup,assisted,settlement,gen_random_uuid(),'Manual tariff reviewed fixture',false) then raise exception 'unreviewed allocation';end if;
  quote1:=gen_random_uuid();
  if not public.ly_n5_market_allocate(sup,assisted,settlement,quote1,'Manual tariff reviewed fixture',true) then raise exception 'paid allocation';end if;
  if not public.ly_n5_market_allocate(sup,assisted,settlement,quote1,'Manual tariff reviewed fixture',true) or public.ly_n5_market_allocate(sup,assisted,settlement,gen_random_uuid(),'Manual tariff reviewed fixture',true) then raise exception 'allocation replay';end if;
  if public.ly_n5_listing_visible(assisted) then raise exception 'allocation publishes without owner';end if;
  select x into r from jsonb_array_elements(public.ly_n5_application(owner2,o2,own2_d,'n5_listing_list','{}')->'rows') x where x->>'id'=assisted::text;
  if r->>'publication_access' is distinct from 'paid_allocation' then raise exception 'publication entitlement allocated %',r;end if;
  perform pg_temp.expect_state(public.ly_n5_application(owner2,o2,own2_d,'n5_listing_publish',p),'published','free paid publication');
  if not public.ly_n5_listing_visible(assisted) or public.ly_bill_active(o2) or public.ly_n5_application(owner2,o2,own2_d,'n5_provider_search','{}') is not null then raise exception 'paid listing leaked management or maintenance';end if;
  if exists(select 1 from jsonb_array_elements(public.ly_n5_market_search('{}')->'rows') x where x ? 'publication_access') then raise exception 'private publication entitlement leaked';end if;
  update public.ly_bill_subscription set administratively_suspended=true where org_id=o2;
  if public.ly_n5_listing_visible(assisted) or public.ly_n5_market_detail(assisted,gen_random_uuid()) is not null then raise exception 'suspended paid publication';end if;
  update public.ly_bill_subscription set administratively_suspended=false where org_id=o2;
  update public.ly_n5_market_allocation set reviewed_at=now()-interval '3 months',expires_at=now()-interval '1 month' where listing_id=assisted;
  if public.ly_n5_listing_visible(assisted) or public.ly_n5_application(owner2,o2,own2_d,'n5_listing_publish',p) is not null then raise exception 'expired allocation replay';end if;
  select x into r from jsonb_array_elements(public.ly_n5_application(owner2,o2,own2_d,'n5_listing_list','{}')->'rows') x where x->>'id'=assisted::text;
  if r->>'publication_access' is distinct from 'payment_required' then raise exception 'publication entitlement expired %',r;end if;
  if has_function_privilege('authenticated','public.ly_n5_market_allocate(uuid,uuid,uuid,uuid,text,boolean)','EXECUTE') or has_table_privilege('anon','public.ly_n5_market_allocation','SELECT') then raise exception 'market allocation ACL';end if;
 elsif cap='25' then
  p:=jsonb_build_object('event_id',assisted,'confirmed',true,'title','Assisted fixture','description','Description publique fixture','city','Douala','neighborhood','Akwa','property_type','studio','rent',20000,'duration_days',7);
  perform pg_temp.expect_state(public.ly_n5_application(pub,o1,pub_d,'n5_assisted_listing_create',p),'draft','assisted draft');
  if public.ly_n5_application(owner,o1,own_d,'n5_assisted_listing_create',p||jsonb_build_object('event_id',gen_random_uuid())) is not null then raise exception 'owner impersonates publisher';end if;
  if jsonb_array_length(public.ly_n5_application(pub,o1,pub_d,'n5_assisted_listing_list','{}')->'rows')<>1 then raise exception 'assisted list';end if;
  p:=jsonb_build_object('event_id',gen_random_uuid(),'confirmed',true,'record_id',assisted);
  perform pg_temp.expect_state(public.ly_n5_application(pub,o1,pub_d,'n5_assisted_listing_submit',p),'under_review','assisted review');
  if jsonb_array_length(public.ly_n5_market_search('{}')->'rows')<>0 then raise exception 'unapproved assisted leak';end if;
  q:=jsonb_build_object('confirmed',true,'event_id',settlement,'external_landlord_ref','LAND-TEST','payment_reference','EXTERNAL-FIXTURE','amount',2000,'approved_publications',6,'declared_on',today,'channel','cash','note','Synthetic human external payment declaration');
  if public.ly_n5_application(pub,o1,pub_d,'n5_assisted_listing_declare_payment',q) is not null then raise exception 'publisher attests payment';end if;
  perform pg_temp.expect_state(public.ly_n5_application(sup,o1,sup_d,'n5_assisted_listing_declare_payment',q),'external_payment_declared','external declaration');
  if jsonb_array_length(public.ly_n5_application(sup,o1,sup_d,'n5_assisted_listing_settlements','{}')->'rows')<>1 then raise exception 'settlement journal missing';end if;
  q:=jsonb_build_object('confirmed',true,'event_id',gen_random_uuid(),'record_id',assisted,'settlement_id',settlement,'external_landlord_ref','LAND-TEST','note','Synthetic manual tariff approval');
  if public.ly_n5_application(sup,o1,sup_d,'n5_assisted_listing_activate',q) is not null then raise exception 'missing tariff review';end if;
  perform pg_temp.expect_state(public.ly_n5_application(sup,o1,sup_d,'n5_assisted_listing_activate',q||'{"manual_tariff_review":true}'),'published','assisted manual publish');
  if (select expires_at from public.ly_n5_listing where id=assisted) is distinct from now()+interval '2 months' then raise exception 'assisted duration';end if;
  if jsonb_array_length(public.ly_n5_market_search('{}')->'rows')<>1 then raise exception 'approved assisted missing';end if;

  perform pg_temp.expect_state(public.ly_n5_application(pub,o1,pub_d,'n5_assisted_listing_withdraw',p||jsonb_build_object('event_id',gen_random_uuid())||note),'withdrawn','assisted withdraw');
 elsif cap='26' then
  insert into public.ly_n5_locality(city,neighborhood,latitude,longitude) values('Douala','Akwa',4.05,9.70);
  r:=public.ly_n5_application(owner,o1,own_d,'n5_provider_search','{"latitude":"4.05","longitude":"9.70","radius_km":5}');
  if jsonb_array_length(r->'rows')<>1 or (r->'rows'->0->>'distance_km')::numeric<>0 then raise exception 'proximity fixture %',r;end if;
  if jsonb_array_length(public.ly_n5_application(owner,o1,own_d,'n5_provider_search','{"latitude":"99","longitude":"9.70","radius_km":5}')->'rows')<>0 then raise exception 'invalid coordinate accepted';end if;
  if jsonb_array_length(public.ly_n5_application(owner,o1,own_d,'n5_provider_search','{"latitude":"4.05","longitude":"9.70","radius_km":1}')->'rows')<>1 then raise exception 'near radius';end if;
  r:=public.ly_n5_application(owner,o1,own_d,'n5_provider_search','{"category":"repair","city":"Douala","neighborhood":"Akwa","specialty":"Electronics"}');
  if jsonb_array_length(r->'rows')<>1 or r->'rows'->0->>'id'<>provider::text or (r->'rows'->0) ?| array['address','latitude','longitude','distance_label','tenant_id'] then raise exception 'provider filter/privacy %',r;end if;
  if jsonb_array_length(public.ly_n5_application(owner,o1,own_d,'n5_provider_search','{"category":"carpentry"}')->'rows')<>0 then raise exception 'unavailable provider';end if;
  if jsonb_array_length(public.ly_n5_application(owner,o1,own_d,'n5_provider_search','{"category":"other"}')->'rows')<>0 then raise exception 'category exclusion';end if;
  if public.ly_n5_application(a,personal,d,'n5_provider_search','{}') is not null then raise exception 'tenant directory access';end if;
 elsif cap='27' then
  if jsonb_array_length(public.ly_n5_application(owner,o1,own_d,'n5_maintenance_inbox','{}')->'rows')<>1 then raise exception 'owner inbox';end if;
  if public.ly_n5_application(owner,o1,own_d,'n5_maintenance_close',p||jsonb_build_object('event_id',gen_random_uuid())) is not null then raise exception 'premature close';end if;
  perform pg_temp.expect_state(public.ly_n5_application(owner,o1,own_d,'n5_maintenance_clarify',p||jsonb_build_object('event_id',gen_random_uuid())),'clarification_requested','clarify');
  perform pg_temp.expect_state(public.ly_n5_application(owner,o1,own_d,'n5_maintenance_triage',p||jsonb_build_object('event_id',gen_random_uuid(),'priority','urgent')),'qualified','retriage');
  perform pg_temp.expect_state(public.ly_n5_application(owner,o1,own_d,'n5_maintenance_assign',p||jsonb_build_object('event_id',gen_random_uuid(),'assignee_id',staff)),'assigned','assign');
  if jsonb_array_length(public.ly_n5_application(staff,o1,staff_d,'n5_maintenance_inbox','{}')->'rows')<>1 then raise exception 'assigned inbox';end if;
  q:=p||jsonb_build_object('event_id',gen_random_uuid());
  perform pg_temp.expect_state(public.ly_n5_application(staff,o1,staff_d,'n5_maintenance_start',q),'in_progress','start');
  delete from public.ly_auth_scopes where account_id=staff and site_id=s1;
  if public.ly_n5_application(staff,o1,staff_d,'n5_maintenance_start',q) is not null then raise exception 'revoked staff exact replay';end if;
  insert into public.ly_auth_scopes(account_id,org_id,site_id) values(staff,o1,s1);
  perform pg_temp.expect_state(public.ly_n5_application(staff,o1,staff_d,'n5_maintenance_complete',p||jsonb_build_object('event_id',gen_random_uuid())),'work_completed','complete');
  if public.ly_n5_application(staff,o1,staff_d,'n5_maintenance_close',p||jsonb_build_object('event_id',gen_random_uuid())) is not null then raise exception 'concierge closure';end if;
  perform pg_temp.expect_state(public.ly_n5_application(owner,o1,own_d,'n5_maintenance_rework',p||jsonb_build_object('event_id',gen_random_uuid())),'rework_requested','rework');
  perform pg_temp.expect_state(public.ly_n5_application(staff,o1,staff_d,'n5_maintenance_start',p||jsonb_build_object('event_id',gen_random_uuid())),'in_progress','restart');
  perform pg_temp.expect_state(public.ly_n5_application(staff,o1,staff_d,'n5_maintenance_complete',p||jsonb_build_object('event_id',gen_random_uuid())),'work_completed','complete again');
  perform pg_temp.expect_state(public.ly_n5_application(owner,o1,own_d,'n5_maintenance_close',p||jsonb_build_object('event_id',gen_random_uuid())),'closed','close');
  if public.ly_n5_tenant_workspace(a,personal,d,'maintenance_list',jsonb_build_object('lease_id',l1))->'data'->0->>'state' is distinct from 'closed' then raise exception 'tenant closure projection';end if;
  -- Trusted integration fixtures exercise quote authorization only, not external delivery.
  insert into public.ly_n5_maintenance_request(id,org_id,lease_id,tenant_id,title,description,state) values(e2,o1,l1,a,'Quote fixture','Synthetic diagnostic only','qualified');
  insert into public.ly_n5_mission(id,org_id,request_id,provider_id,category,city,description,state) values(mission,o1,e2,provider,'repair','Douala','Synthetic order fixture','accepted');
  insert into public.ly_n5_quote(id,mission_id,amount,state,valid_until,received_at) values(quote1,mission,10000,'submitted',now()+interval '1 hour',now()),(quote2,mission,12000,'submitted',now()+interval '1 hour',now());
  p:=jsonb_build_object('confirmed',true,'event_id',gen_random_uuid(),'record_id',e2,'quote_id',quote1)||note;
  perform pg_temp.expect_state(public.ly_n5_application(owner,o1,own_d,'n5_maintenance_quote_approve',p),'qualified','quote approval');
  perform pg_temp.expect_state(public.ly_n5_application(owner,o1,own_d,'n5_maintenance_quote_revise',p||jsonb_build_object('event_id',gen_random_uuid(),'quote_id',quote2)),'qualified','quote revision');
  if (select state from public.ly_n5_quote where id=quote1)<>'approved' or (select state from public.ly_n5_quote where id=quote2)<>'revision_requested' then raise exception 'quote persistence';end if;
 elsif cap='28' then
  p:=jsonb_build_object('confirmed',true,'event_id',mission,'request_id',e1,'category','repair','city','Douala','neighborhood','Akwa','description','Synthetic anonymized diagnostic');
  perform pg_temp.expect_state(public.ly_n5_application(owner,o1,own_d,'n5_mission_draft',p),'draft','mission draft');
  if (select mode from public.ly_n5_mission where id=mission) is not null then raise exception 'automatic diffusion';end if;
  q:=jsonb_build_object('confirmed',true,'event_id',gen_random_uuid(),'record_id',mission,'provider_id',other_provider)||note;
  if public.ly_n5_application(owner,o1,own_d,'n5_mission_invite',q) is not null then raise exception 'ineligible provider';end if;
  perform pg_temp.expect_state(public.ly_n5_application(owner,o1,own_d,'n5_mission_invite',q||jsonb_build_object('provider_id',provider)),'pending_transmission','invite');
  if (select acknowledged_at from public.ly_n5_mission where id=mission) is not null then raise exception 'false acknowledgement';end if;
  perform pg_temp.expect_state(public.ly_n5_application(owner,o1,own_d,'n5_mission_withdraw',q||jsonb_build_object('event_id',gen_random_uuid())),'withdrawn','withdraw');
  perform pg_temp.expect_state(public.ly_n5_application(owner,o1,own_d,'n5_mission_draft',p||jsonb_build_object('event_id',mission2)),'draft','second draft');
  perform pg_temp.expect_state(public.ly_n5_application(owner,o1,own_d,'n5_mission_publish',jsonb_build_object('confirmed',true,'event_id',gen_random_uuid(),'record_id',mission2)||note),'pending_transmission','publish explicitly');
  if jsonb_array_length(public.ly_n5_application(owner,o1,own_d,'n5_mission_list','{}')->'rows')<>2 then raise exception 'mission list';end if;
  if jsonb_array_length(public.ly_n5_application(owner2,o2,own2_d,'n5_mission_list','{}')->'rows')<>0 then raise exception 'foreign mission leak';end if;
 elsif cap='29' then
  insert into public.ly_n5_mission(id,org_id,request_id,provider_id,category,city,description,state) values(mission,o1,e1,provider,'repair','Douala','Synthetic order fixture','accepted');
  insert into public.ly_n5_conversation(id,mission_id,provider_id,active,authorized_at) values(conversation,mission,provider,true,now());
  if jsonb_array_length(public.ly_n5_application(owner,o1,own_d,'n5_conversation_list','{}')->'rows')<>1 then raise exception 'conversation list';end if;
  p:=jsonb_build_object('confirmed',true,'event_id',msg,'record_id',conversation,'message','Synthetic message fixture');
  r:=public.ly_n5_application(owner,o1,own_d,'n5_message_send',p);perform pg_temp.expect_state(r,'pending_transmission','send pending');
  if public.ly_n5_application(owner,o1,own_d,'n5_message_send',p) is distinct from r then raise exception 'message replay';end if;
  if (select count(*) from public.ly_n5_message where conversation_id=conversation)<>1 then raise exception 'duplicate message';end if;
  r:=public.ly_n5_application(owner,o1,own_d,'n5_conversation_list','{}');if jsonb_array_length(r->'rows'->0->'messages')<>1 or r->'rows'->0->'messages'->0->>'body'<>'Synthetic message fixture' then raise exception 'message history missing';end if;
  if public.ly_n5_application(owner2,o2,own2_d,'n5_message_send',p||jsonb_build_object('event_id',gen_random_uuid())) is not null then raise exception 'foreign conversation write';end if;
  perform pg_temp.expect_state(public.ly_n5_application(owner,o1,own_d,'n5_message_read',p||jsonb_build_object('event_id',gen_random_uuid())),'read_locally','read locally');
  update public.ly_n5_conversation set active=false where id=conversation;
  if public.ly_n5_application(owner,o1,own_d,'n5_message_send',p) is not null then raise exception 'revoked exact replay';end if;
  if public.ly_n5_application(owner,o1,own_d,'n5_message_send',p||jsonb_build_object('event_id',gen_random_uuid())) is not null then raise exception 'revoked send';end if;
  if jsonb_array_length(public.ly_n5_application(owner,o1,own_d,'n5_conversation_list','{}')->'rows')<>0 then raise exception 'revoked read';end if;
 elsif cap='30' then
  p:=jsonb_build_object('confirmed',true,'event_id',link,'site_id',s1,'camera_id',cam);
  perform pg_temp.expect_state(public.ly_n5_application(owner,o1,own_d,'n5_camera_link',p),'pending_verification','camera link');
  if public.ly_n5_application(owner,o1,own_d,'n5_camera_link',p||jsonb_build_object('event_id',gen_random_uuid())) is not null then raise exception 'duplicate camera';end if;
  if public.ly_n5_application(owner,o1,own_d,'n5_camera_link',p||jsonb_build_object('event_id',gen_random_uuid(),'site_id',s2)) is not null then raise exception 'foreign site';end if;
  r:=public.ly_n5_application(owner,o1,own_d,'n5_camera_list','{}');
  if jsonb_array_length(r->'rows')<>1 or r->'rows'->0->>'state'<>'pending_verification' or (r->'rows'->0) ?| array['token','stream_url','password'] then raise exception 'camera projection %',r;end if;
  -- A manager with ordinary property permission still has no camera permission.
  update public.ly_auth_accounts set role_code='manager' where id=staff;
  insert into public.ly_manager_grant(org_id,account_id,site_id,capability,can_read,can_write) values(o1,staff,s1,'property',true,true);
  if jsonb_array_length(public.ly_n5_application(staff,o1,staff_d,'n5_camera_list','{}')->'rows')<>0 then raise exception 'property permission leaked camera';end if;
  perform pg_temp.expect_state(public.ly_n5_application(owner,o1,own_d,'n5_camera_grant',jsonb_build_object('confirmed',true,'event_id',gen_random_uuid(),'record_id',link,'account_id',staff)),'access_granted','explicit camera grant');
  if jsonb_array_length(public.ly_n5_application(staff,o1,staff_d,'n5_camera_list','{}')->'rows')<>1 then raise exception 'camera grant not applied';end if;
  perform pg_temp.expect_state(public.ly_n5_application(owner,o1,own_d,'n5_camera_revoke_grant',jsonb_build_object('confirmed',true,'event_id',gen_random_uuid(),'record_id',link,'account_id',staff)),'access_revoked','camera revoke grant');
  if jsonb_array_length(public.ly_n5_application(staff,o1,staff_d,'n5_camera_list','{}')->'rows')<>0 then raise exception 'revoked camera grant leak';end if;
  perform pg_temp.expect_state(public.ly_n5_application(owner,o1,own_d,'n5_camera_unlink',jsonb_build_object('confirmed',true,'event_id',gen_random_uuid(),'record_id',link)||note),'revoked','camera revoke');
 else raise exception 'Unknown CAP %',cap;
 end if;
 -- All authenticated application routes must reject foreign device and anonymous actor.
 for z in select unnest(array['n5_marketplace_search','n5_listing_list','n5_listing_create','n5_listing_publish','n5_listing_withdraw','n5_assisted_listing_list','n5_assisted_listing_create','n5_assisted_listing_submit','n5_assisted_listing_withdraw','n5_provider_search','n5_maintenance_inbox','n5_maintenance_triage','n5_maintenance_clarify','n5_maintenance_assign','n5_maintenance_start','n5_maintenance_complete','n5_maintenance_quote_approve','n5_maintenance_quote_revise','n5_maintenance_rework','n5_maintenance_close','n5_mission_list','n5_mission_draft','n5_mission_invite','n5_mission_publish','n5_mission_withdraw','n5_conversation_list','n5_message_send','n5_message_read','n5_camera_list','n5_camera_link','n5_camera_unlink']) as operation loop
  if public.ly_n5_application(owner,o1,od,z.operation,'{}') is not null or public.ly_n5_application(gen_random_uuid(),o1,own_d,z.operation,'{}') is not null then raise exception 'ACL bypass %',z.operation;end if;
 end loop;
 raise notice 'LOYABLE_B5_CAP_%_LOCAL_FUNCTIONS_PASS',cap;
end $test$;
rollback;
