-- Independent transactional fixtures, never hosted. Each domain is a separate CI job.
begin;
do $test$
declare domain text:=current_setting('loyable.technical_domain'); o uuid:=gen_random_uuid(); other_org uuid:=gen_random_uuid(); support_org uuid:=gen_random_uuid(); a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); agent uuid:=gen_random_uuid(); d uuid:=gen_random_uuid(); bd uuid:=gen_random_uuid(); ad uuid:=gen_random_uuid(); site uuid:=gen_random_uuid(); eid uuid:=gen_random_uuid(); tid uuid:=gen_random_uuid(); cid uuid:=gen_random_uuid(); att uuid:=gen_random_uuid(); g uuid:=gen_random_uuid(); attempt uuid:=gen_random_uuid(); z record; u uuid; r jsonb; p jsonb; listing_id uuid:=gen_random_uuid(); unit_id uuid:=gen_random_uuid(); extra_id uuid; backup jsonb; target_id uuid:=gen_random_uuid(); profile_id uuid:=gen_random_uuid(); principal_id uuid:=gen_random_uuid();
begin
 if domain='acl' then
  for z in select c.oid,c.relname,c.relrowsecurity,c.relforcerowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and left(c.relname,6)='ly_n6_' loop
   if not z.relrowsecurity or not z.relforcerowsecurity or has_table_privilege('anon',z.oid,'SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('authenticated',z.oid,'SELECT,INSERT,UPDATE,DELETE') then raise exception 'N6 table ACL %',z.relname;end if;
  end loop;
  for z in select p.oid,p.proname,p.prosecdef from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and left(p.proname,6)='ly_n6_' loop
   if z.prosecdef or has_function_privilege('anon',z.oid,'EXECUTE') or has_function_privilege('authenticated',z.oid,'EXECUTE') then raise exception 'N6 RPC ACL %',z.proname;end if;
  end loop;
  if (select count(*) from pg_proc where left(proname,6)='ly_n6_')<40 then raise exception 'N6 missing RPCs';end if;
 else
  insert into public.ly_auth_orgs(id,name) values(o,'Technical owner'),(other_org,'Technical foreign'),(support_org,'Technical support');
  for z in select * from (values(a,o,d,'owner','T6OWN'),(b,other_org,bd,'owner','T6OTHER'),(agent,support_org,ad,'support','T6AGENT')) v(id,org,device,role,code) loop
   u:=gen_random_uuid();insert into auth.users(id) values(u);
   insert into public.ly_auth_accounts(id,auth_user_id,login_id,auth_alias,org_id,display_name,role_code,password_change_required,discovery_completed,tour_completed,accepted_legal_documents) values(z.id,u,'LY-'||z.code,z.code||'@example.invalid',z.org,z.code,z.role,false,true,true,array['terms:2026-11-v1','privacy:2026-11-v1']);
   insert into public.ly_auth_devices(id,account_id,installation_id,session_id,refresh_hash) values(z.device,z.id,gen_random_uuid(),gen_random_uuid(),z.device::text);
  end loop;
  insert into public.ly_auth_operators(account_id) values(agent);
  insert into public.ly_auth_sites(id,org_id,name) values(site,o,'Technical site');
  if public.ly_n6_account(a,o,d) is distinct from true or public.ly_n6_account(a,o,bd) is distinct from false then raise exception 'device boundary';end if;
  if domain='owner-tools' then
   insert into public.ly_bill_subscription(org_id,room_count,paid_rooms,valid_until) values(o,1,1,now()+interval '1 day'),(other_org,1,1,now()+interval '1 day');
   insert into public.ly_property_unit(id,org_id,site_id,label) values(unit_id,o,site,'Owner fixture');
   insert into public.ly_property_charge(id,org_id,unit_id,kind,description,occurred_on,amount,reference,actor) values(eid,o,unit_id,'expense','Test expense',date '2026-11-15',2500,'test-expense',a);
   r:=public.ly_n6_owner_tools(a,o,d,'n6_owner_insights','{"month":"2026-11"}');
   if r->>'expenses' is distinct from '2500' or r->>'units' is distinct from '1' or r->>'expected' is distinct from '0' or r->>'indicative_margin' is distinct from '-2500' or r->>'no_dues' is distinct from 'true' then raise exception 'insight aggregation %',r;end if;
   if public.ly_n6_owner_tools(a,o,bd,'n6_owner_insights','{"month":"2026-11"}') is not null or public.ly_n6_owner_tools(agent,support_org,ad,'n6_backup_snapshot','{}') is not null or public.ly_n6_owner_tools(b,other_org,bd,'n6_owner_insights',jsonb_build_object('month','2026-11','site_id',site)) is not null then raise exception 'owner tool ACL';end if;
   insert into public.ly_property_month_target(id,org_id,month,rent_target,actor) values(target_id,o,date '2026-11-01',45000,a);
   insert into public.ly_property_unit_profile(id,org_id,unit_id,address,property_type,room_count,equipment,actor) values(profile_id,o,unit_id,'Test address','studio',1,'fixture',a);
   insert into public.ly_property_principal(id,org_id,name,actor) values(principal_id,o,'Fixture principal',a);
   r:=public.ly_n6_owner_tools(a,o,d,'n6_backup_snapshot','{}');
   if r->>'coverage' is distinct from 'business_ledger_v3' or (select count(*) from jsonb_object_keys(r->'records'))<>53 or jsonb_array_length(r->'records'->'unit_profiles')<>1 then raise exception 'extended backup coverage';end if;
   if r->>'organization' is distinct from o::text or jsonb_array_length(r->'records'->'units')<>1 or r->'records' ?| array['auth','sessions','camera','tokens'] then raise exception 'backup projection';end if;
   backup:=r;p:=jsonb_build_object('organization',o,'digest',r->>'digest');
   if public.ly_n6_owner_tools(a,o,d,'n6_backup_compare',p)->>'same' is distinct from 'true' or public.ly_n6_owner_tools(b,other_org,bd,'n6_backup_compare',p) is not null then raise exception 'backup identity';end if;
   insert into public.ly_property_unit(id,org_id,site_id,label) values(gen_random_uuid(),o,site,'Newer fixture');
   r:=public.ly_n6_owner_tools(a,o,d,'n6_backup_compare',p);
   if r->>'same' is distinct from 'false' or r->>'restore_allowed' is distinct from 'false' then raise exception 'backup overwrite guard';end if;
   if public.ly_n6_backup_business_restore(a,o,d,'n6_backup_business_restore',backup||'{"confirmed":true}')->>'restore_allowed' is distinct from 'false' then raise exception 'newer row conflict';end if;
   delete from public.ly_property_unit where org_id=o and label='Newer fixture';
   delete from public.ly_property_charge where id=eid;
   delete from public.ly_property_month_target where id=target_id;
   delete from public.ly_property_unit_profile where id=profile_id;
   delete from public.ly_property_principal where id=principal_id;
   if public.ly_n6_backup_business_restore(a,o,d,'n6_backup_business_preview',backup)->>'missing' is distinct from '4' then raise exception 'business preview';end if;
   if exists(select 1 from public.ly_property_charge where id=eid) then raise exception 'preview mutation';end if;
   if public.ly_n6_backup_business_restore(b,other_org,bd,'n6_backup_business_restore',backup||'{"confirmed":true}') is not null or public.ly_n6_backup_business_restore(a,o,bd,'n6_backup_business_restore',backup||'{"confirmed":true}') is not null or public.ly_n6_backup_business_restore(a,o,d,'n6_backup_business_restore',backup) is not null or public.ly_n6_backup_business_restore(a,o,d,'n6_backup_business_restore',backup||'{"confirmed":true,"records":{}}') is not null then raise exception 'business restore guards';end if;
   set local role service_role;
   r:=public.ly_n6_backup_business_restore(a,o,d,'n6_backup_business_restore',backup||'{"confirmed":true}');
   reset role;
   if r->>'restored' is distinct from '4' or not exists(select 1 from public.ly_property_charge where id=eid and amount=2500) or not exists(select 1 from public.ly_property_month_target where id=target_id and rent_target=45000) or not exists(select 1 from public.ly_property_unit_profile where id=profile_id and room_count=1) or not exists(select 1 from public.ly_property_principal where id=principal_id) then raise exception 'business recovery %',r;end if;
   if public.ly_n6_backup_business_restore(a,o,d,'n6_backup_business_restore',backup||'{"confirmed":true}')->>'restored' is distinct from '0' then raise exception 'business replay';end if;
   if public.ly_n6_owner_tools(a,o,d,'n6_backup_compare',p)->>'same' is distinct from 'true' then raise exception 'business digest restored';end if;
   raise notice 'LOYABLE_CAP35_BUSINESS_RESTORE_PASS';
   insert into public.ly_n5_listing(id,org_id,unit_id,actor,title,description,city,neighborhood,property_type,rent,partner,state) values(listing_id,o,unit_id,a,'Test listing','Fixture description','Douala','Akwa','studio',65000,true,'draft');
   insert into public.ly_n5_listing_view(event_id,listing_id) values(tid,listing_id);
   backup:=public.ly_n6_owner_tools(a,o,d,'n6_backup_snapshot','{}');
   if jsonb_array_length(backup->'records'->'listings')<>1 or jsonb_array_length(backup->'records'->'listing_views')<>1 then raise exception 'market backup scope';end if;
   delete from public.ly_n5_listing_view where event_id=tid;
   delete from public.ly_n5_listing where id=listing_id;
   if public.ly_n6_backup_business_restore(a,o,d,'n6_backup_business_preview',backup)->>'missing' is distinct from '2' then raise exception 'market backup preview';end if;
   set local role service_role;
   r:=public.ly_n6_backup_business_restore(a,o,d,'n6_backup_business_restore',backup||'{"confirmed":true}');
   reset role;
   if r->>'restored' is distinct from '2' or not exists(select 1 from public.ly_n5_listing where id=listing_id and state='draft') or public.ly_n5_listing_visible(listing_id) or not exists(select 1 from public.ly_n5_listing_view where event_id=tid) then raise exception 'private market recovery %',r;end if;
   if public.ly_n6_backup_business_restore(a,o,d,'n6_backup_business_restore',backup||'{"confirmed":true}')->>'restored' is distinct from '0' then raise exception 'market replay';end if;
   update public.ly_n5_listing set state='published' where id=listing_id;
   backup:=public.ly_n6_owner_tools(a,o,d,'n6_backup_snapshot','{}');
   delete from public.ly_n5_listing_view where event_id=tid;
   delete from public.ly_n5_listing where id=listing_id;
   if public.ly_n6_backup_business_restore(a,o,d,'n6_backup_business_preview',backup)->>'reason' is distinct from 'active_relationship_reconciliation_required' or public.ly_n6_backup_business_restore(a,o,d,'n6_backup_business_restore',backup||'{"confirmed":true}')->>'restore_allowed' is distinct from 'false' or exists(select 1 from public.ly_n5_listing where id=listing_id) then raise exception 'no automatic republication';end if;
   raise notice 'LOYABLE_CAP35_MARKET_RESTORE_PASS';
   insert into public.ly_n5_listing(id,org_id,unit_id,actor,title,description,city,neighborhood,property_type,rent,partner,state) values(listing_id,o,unit_id,a,'Test listing','Fixture description','Douala','Akwa','studio',65000,true,'draft');
   insert into public.ly_n6_media(id,org_id,object_id,kind,actor,mime,bytes) values(att,o,listing_id,'listing_photo',a,'image/jpeg',decode('ffd8ff00','hex'));
   p:=public.ly_n6_backup_media(a,o,d,'n6_backup_media_export','{}');
   if jsonb_array_length(p->'items')<>1 or public.ly_n6_backup_media(agent,support_org,ad,'n6_backup_media_export','{}') is not null then raise exception 'media backup scope';end if;
   p:=p||'{"confirmed":true}';
   if public.ly_n6_backup_media(b,other_org,bd,'n6_backup_media_restore',p) is not null or public.ly_n6_backup_media(a,o,d,'n6_backup_media_restore',p||'{"confirmed":false}') is not null then raise exception 'restore ACL/consent';end if;
   r:=public.ly_n6_backup_media(a,o,d,'n6_backup_media_restore',p);if r->>'restored' is distinct from '0' then raise exception 'restore overwrite';end if;
   delete from public.ly_n6_media where id=att;
   r:=public.ly_n6_backup_media(a,o,d,'n6_backup_media_restore',p);if r->>'restored' is distinct from '1' or not exists(select 1 from public.ly_n6_media where id=att and not published and not withdrawn) then raise exception 'restore missing media %',r;end if;
   if public.ly_n6_backup_media(a,o,d,'n6_backup_media_restore',p||'{"items":[]}') is not null then raise exception 'tampered media manifest';end if;
   raise notice 'LOYABLE_CAP35_36_OWNER_TOOLS_PASS';
  elsif domain='marketplace' then
   insert into public.ly_bill_subscription(org_id,room_count,paid_rooms,valid_until) values(o,1,1,now()+interval '1 day'),(other_org,1,1,now()+interval '1 day');
   insert into public.ly_property_unit(id,org_id,site_id,label) values(unit_id,o,site,'Vacant test');
   insert into public.ly_n5_listing(id,org_id,unit_id,actor,title,description,city,neighborhood,property_type,rent,partner,state) values(listing_id,o,unit_id,a,'Studio test','Description fixture only','Douala','Akwa','studio',65000,true,'draft');
   p:=jsonb_build_object('record_id',listing_id,'expected_revision',1,'event_id',eid,'confirmed',true,'location_confirmed',true,'gps_mode','approx','gps_lat',4.085123,'gps_lon',9.745678,'gps_accuracy',8,'caution',50000,'advance_months',6,'phone','+237600000001','whatsapp','+237600000002','phone_consent',true,'whatsapp_consent',true);
   if public.ly_n5_application(b,other_org,bd,'n5_listing_configure',p) is not null or public.ly_n5_application(a,o,d,'n5_listing_configure',p||'{"location_confirmed":false}') is not null or public.ly_n5_application(a,o,d,'n5_listing_configure',p||'{"whatsapp_consent":false}') is not null then raise exception 'GPS consent/ACL';end if;
   r:=public.ly_n5_application(a,o,d,'n5_listing_configure',p);if r->>'revision' is distinct from '2' then raise exception 'GPS configuration %',r;end if;
   r:=public.ly_n5_application(a,o,d,'n5_listing_publish',jsonb_build_object('record_id',listing_id,'event_id',gen_random_uuid(),'confirmed',true));if r->>'state' is distinct from 'published' then raise exception 'publish %',r;end if;
   r:=public.ly_n5_market_search('{"max_rent":65000,"max_caution":50000}') ->'rows'->0;
   if (r->>'latitude')::numeric is distinct from 4.09::numeric or (r->>'longitude')::numeric is distinct from 9.75::numeric or r ?| array['gps_lat','gps_lon','gps_accuracy','org_id','unit_id','actor'] or r->>'public_whatsapp' is distinct from '+237600000002' then raise exception 'GPS public projection %',r;end if;
   if jsonb_array_length(public.ly_n5_market_search('{"max_caution":49999}')->'rows')<>0 then raise exception 'budget filter';end if;
   p:=jsonb_build_object('event_id',tid,'listing_id',listing_id,'listing_revision',r->>'revision','consent',true,'full_name','Test Person','age',28,'profession','Test profession','occupants',2,'rent',60000,'advance_months',3,'whatsapp','+237600000003','wait_hours',48);
   if public.ly_n6_market_submit(p||'{"consent":false}') is not null then raise exception 'proposal consent';end if;
   r:=public.ly_n6_market_submit(p);if r->>'received' is distinct from 'true' or r ?| array['whatsapp','age','full_name','org_id'] or public.ly_n6_market_submit(p) is distinct from r then raise exception 'proposal receipt/replay %',r;end if;
   if public.ly_n6_market_submit(p||jsonb_build_object('event_id',gen_random_uuid())) is not null or public.ly_n6_market_submit(p||'{"rent":55000}') is not null then raise exception 'proposal duplicate/collision';end if;
   if (select count(*) from public.ly_n6_notification where event_id=tid and account_id=a)<>1 or exists(select 1 from public.ly_n6_notification where event_id=tid and account_id<>a) then raise exception 'proposal notification scope';end if;
   r:=public.ly_n6_market_owner(b,other_org,bd,'n6_market_proposals','{}');if jsonb_array_length(r->'rows') is distinct from 0 then raise exception 'foreign proposal list';end if;
   r:=public.ly_n6_market_owner(a,o,d,'n6_market_proposals','{}');if r->'rows'->0->>'full_name' is distinct from 'Test Person' then raise exception 'owner inbox %',r;end if;
   p:=jsonb_build_object('id',tid,'decision','interested','confirmed',true);
   if public.ly_n6_market_owner(b,other_org,bd,'n6_market_decide',p) is not null then raise exception 'foreign decision';end if;
   r:=public.ly_n6_market_owner(a,o,d,'n6_market_decide',p);if r->>'state' is distinct from 'interested' or public.ly_n6_market_owner(a,o,d,'n6_market_decide',p) is distinct from r or public.ly_n6_market_owner(a,o,d,'n6_market_decide',p||'{"decision":"declined"}') is not null then raise exception 'decision replay/conflict';end if;
   update public.ly_bill_subscription set valid_until=now()-interval '1 minute' where org_id=o;
   if jsonb_array_length(public.ly_n5_market_search('{}')->'rows')<>0 or public.ly_n6_market_owner(a,o,d,'n6_market_proposals','{}') is not null then raise exception 'suspension';end if;
   raise notice 'LOYABLE_MARKETPLACE_GPS_BUDGET_PROPOSAL_PASS';
  elsif domain='notifications' then
   perform public.ly_n6_emit(eid,o,'rent.due',eid,site,null,null,null,array['owner']);
   perform public.ly_n6_emit(eid,o,'rent.due',eid,site,null,null,null,array['owner']);
   if (select count(*) from public.ly_n6_notification where event_id=eid)<>1 or (select count(*) from public.ly_n6_delivery where event_id=eid)<>1 then raise exception 'outbox dedup';end if;
   r:=public.ly_n6_workspace(a,o,d,'n6_notification_list','{}');if r->>'unread' is distinct from '1' then raise exception 'unread %',r;end if;
   if public.ly_n6_workspace(b,other_org,bd,'n6_notification_read',jsonb_build_object('event_id',eid)) is not null then raise exception 'foreign read mutation';end if;
   r:=public.ly_n6_delivery_claim(attempt);if r->>'event_id' is distinct from eid::text or not public.ly_n6_delivery_authorize(attempt) then raise exception 'claim';end if;
   perform public.ly_n6_workspace(a,o,d,'n6_notification_read',jsonb_build_object('event_id',eid));
   if public.ly_n6_delivery_authorize(attempt) then raise exception 'read not revalidated';end if;
   if not public.ly_n6_delivery_finish(attempt,'cancelled',null) or public.ly_n6_delivery_finish(attempt,'accepted','fixture') then raise exception 'delivery state';end if;
   perform public.ly_n6_workspace(a,o,d,'n6_notification_archive',jsonb_build_object('event_id',eid));
   if jsonb_array_length(public.ly_n6_workspace(a,o,d,'n6_notification_list','{}')->'rows')<>0 then raise exception 'archive';end if;
   r:=public.ly_n6_workspace(a,o,d,'n6_notification_preferences','{"push_enabled":false,"quiet_start":"22:00","quiet_end":"06:00"}');if r->>'push_enabled' is distinct from 'false' then raise exception 'preferences';end if;
  elsif domain in ('support','residual') then
   p:=jsonb_build_object('event_id',tid,'category','technical','subject','Fixture ticket','message','Synthetic support request');
   r:=public.ly_n6_workspace(a,o,d,'n6_support_create',p);if r->>'id' is distinct from tid::text then raise exception 'ticket create %',r;end if;
   if public.ly_n6_workspace(a,o,d,'n6_support_create',p) is distinct from r then raise exception 'ticket replay';end if;
   if public.ly_n6_workspace(b,other_org,bd,'n6_support_messages',jsonb_build_object('ticket_id',tid)) is not null then raise exception 'foreign ticket';end if;
   if domain='support' then
    r:=public.ly_n6_workspace(agent,support_org,ad,'n6_support_claim',jsonb_build_object('ticket_id',tid));if r->>'state' is distinct from 'assigned' then raise exception 'claim ticket';end if;
    r:=public.ly_n6_support_call_action(a,o,d,'n6_call_request',jsonb_build_object('ticket_id',tid,'event_id',cid));if r->>'state' is distinct from 'requested' then raise exception 'call request';end if;
    if public.ly_n6_support_call_action(b,other_org,bd,'n6_call_get',jsonb_build_object('call_id',cid)) is not null then raise exception 'foreign call';end if;
    r:=public.ly_n6_support_call_action(agent,support_org,ad,'n6_call_transition',jsonb_build_object('call_id',cid,'action','accept'));if r->>'state' is distinct from 'accepted' then raise exception 'call accept';end if;
    if public.ly_n6_support_call_action(a,o,d,'n6_share_start',jsonb_build_object('call_id',cid,'event_id',eid,'consent',true)) is not null then raise exception 'share before connected';end if;
    if not public.ly_n6_call_connected(cid) then raise exception 'connect';end if;
    if public.ly_n6_support_call_action(a,o,d,'n6_share_start',jsonb_build_object('call_id',cid,'event_id',eid,'consent',false)) is not null then raise exception 'consent';end if;
    r:=public.ly_n6_support_call_action(a,o,d,'n6_share_start',jsonb_build_object('call_id',cid,'event_id',eid,'consent',true));if r->>'active' is distinct from 'true' then raise exception 'share start';end if;
    if public.ly_n6_rtc(b,other_org,bd,'n6_rtc_poll',jsonb_build_object('call_id',cid)) is not null then raise exception 'foreign RTC';end if;
    r:=public.ly_n6_support_call_action(a,o,d,'n6_call_transition',jsonb_build_object('call_id',cid,'action','end'));if r->>'state' is distinct from 'ended' or exists(select 1 from public.ly_n6_support_share where call_id=cid and stopped_at is null) then raise exception 'call termination';end if;
   else
    p:=jsonb_build_object('kind','support_attachment','object_id',tid,'attachment_id',att,'mime','application/pdf','content',encode(convert_to('%PDF-fixture','UTF8'),'base64'));
    r:=public.ly_n6_attachment(a,o,d,'n6_attachment_put',p);if r->>'id' is distinct from att::text then raise exception 'attachment put';end if;
    if public.ly_n6_attachment(b,other_org,bd,'n6_attachment_get',p) is not null then raise exception 'private attachment leak';end if;
    r:=public.ly_n6_attachment(a,o,d,'n6_attachment_get',p);if r->>'content' is distinct from p->>'content' then raise exception 'attachment bytes';end if;
    if public.ly_n6_attachment(a,o,d,'n6_attachment_put',p||'{"content":"YWJj"}'::jsonb) is not null then raise exception 'invalid MIME';end if;
    if public.ly_n6_public_photo(gen_random_uuid(),att) is not null then raise exception 'private attachment public';end if;
    -- Exact quota boundaries, idempotency at capacity and release after withdrawal.
    for i in 2..20 loop
     extra_id:=gen_random_uuid();r:=public.ly_n6_attachment(a,o,d,'n6_attachment_put',p||jsonb_build_object('attachment_id',extra_id));
     if r->>'id' is distinct from extra_id::text then raise exception 'support quota premature rejection %',i;end if;
    end loop;
    if public.ly_n6_attachment(a,o,d,'n6_attachment_put',p||jsonb_build_object('attachment_id',gen_random_uuid())) is not null then raise exception 'support quota 21';end if;
    if public.ly_n6_attachment(a,o,d,'n6_attachment_put',p)->>'id' is distinct from att::text then raise exception 'support quota idempotency';end if;
    if public.ly_n6_attachment(a,o,d,'n6_attachment_withdraw',p)->>'withdrawn' is distinct from 'true' then raise exception 'support withdrawal';end if;
    extra_id:=gen_random_uuid();if public.ly_n6_attachment(a,o,d,'n6_attachment_put',p||jsonb_build_object('attachment_id',extra_id))->>'id' is distinct from extra_id::text then raise exception 'support quota release';end if;
    insert into public.ly_bill_subscription(org_id,room_count,paid_rooms,valid_until) values(o,1,1,now()+interval '1 day');
    insert into public.ly_property_unit(id,org_id,site_id,label) values(unit_id,o,site,'Fixture unit');
    insert into public.ly_n5_listing(id,org_id,unit_id,actor,title,description,city,neighborhood,rent,partner,state) values(listing_id,o,unit_id,a,'Fixture listing','Technical photo quota','Douala','Fixture',10000,true,'draft');
    p:=jsonb_build_object('kind','listing_photo','object_id',listing_id,'mime','image/png','content',encode(decode('89504e470d0a1a0a','hex'),'base64'));
    if jsonb_array_length(public.ly_n6_public_photo(listing_id)->'rows')<>0 then raise exception 'draft gallery leak';end if;
    for i in 1..6 loop
     extra_id:=gen_random_uuid();r:=public.ly_n6_attachment(a,o,d,'n6_attachment_put',p||jsonb_build_object('attachment_id',extra_id));
     if r->>'id' is distinct from extra_id::text then raise exception 'photo quota premature rejection %',i;end if;
    end loop;
    if public.ly_n6_attachment(a,o,d,'n6_attachment_put',p||jsonb_build_object('attachment_id',gen_random_uuid())) is not null then raise exception 'photo quota 7';end if;
    if public.ly_n6_attachment(a,o,d,'n6_attachment_put',p||jsonb_build_object('attachment_id',extra_id))->>'id' is distinct from extra_id::text then raise exception 'photo quota idempotency';end if;
    r:=public.ly_n6_workspace(a,o,d,'n6_locale_set','{"locale":"ar"}');if r->>'locale' is distinct from 'ar' or (select locale from public.ly_auth_accounts where id=a)<>'ar' then raise exception 'AR persistence';end if;
    if public.ly_n6_workspace(a,o,d,'n6_locale_set','{"locale":"xx"}') is not null then raise exception 'invalid locale';end if;
   end if;
  elsif domain='media' then
   insert into public.ly_bill_subscription(org_id,room_count,paid_rooms,valid_until) values(o,1,1,now()+interval '1 day');
   p:=jsonb_build_object('event_id',g,'site_id',site,'label','Fixture gateway','privacy_approved',true);
   if public.ly_n6_workspace(b,other_org,bd,'n6_gateway_enroll',p) is not null then raise exception 'foreign gateway';end if;
   if public.ly_n6_workspace(a,o,d,'n6_gateway_enroll',p||'{"privacy_approved":false}'::jsonb) is not null then raise exception 'privacy consent';end if;
   r:=public.ly_n6_workspace(a,o,d,'n6_gateway_enroll',p);if r->>'id' is distinct from g::text or length(r->>'enrollment_secret')<>64 then raise exception 'gateway enrollment';end if;
   if public.ly_n6_publish_authorize(g,r->>'enrollment_secret',gen_random_uuid()) then raise exception 'unlinked camera publication';end if;
   if public.ly_n6_replay_authorize(repeat('a',64),gen_random_uuid()) then raise exception 'unknown replay';end if;
   if public.ly_n6_workspace(a,o,d,'n6_camera_session',jsonb_build_object('link_id',gen_random_uuid(),'kind','live')) is not null then raise exception 'unqualified camera';end if;
   r:=public.ly_n6_workspace(a,o,d,'n6_gateway_revoke',jsonb_build_object('gateway_id',g));if r->>'revoked' is distinct from 'true' then raise exception 'gateway revoke';end if;
  else raise exception 'unknown domain';end if;
  update public.ly_auth_devices set revoked=true where id=d;
  if public.ly_n6_workspace(a,o,d,'n6_notification_list','{}') is not null then raise exception 'revoked device access';end if;
 end if;
 raise notice 'LOYABLE_N6_TECHNICAL_PASS %',domain;
end $test$;
rollback;
