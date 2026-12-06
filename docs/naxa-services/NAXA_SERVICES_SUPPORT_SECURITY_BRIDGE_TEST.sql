-- Run only against disposable PostgreSQL after donor and candidate contracts.
begin;
insert into auth.users(id) values ('10000000-0000-4000-8000-000000000001'),('10000000-0000-4000-8000-000000000002');
insert into public.ns_organizations(id,display_name,business_mode,status) values ('20000000-0000-4000-8000-000000000001','Fixture Services','multi_site_network','active');
insert into public.ns_sites(id,org_id,code,name) values ('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','A','Fixture A'),('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','B','Fixture B');
insert into public.ns_accounts(id,auth_user_id,login_id,auth_alias,status,password_change_required) values ('50000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','BRIDGE-CI','bridge@example.invalid','active',false);
insert into public.ns_members(id,org_id,account_id,display_name,role_code,status) values ('60000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','Fixture manager','site_manager','active');
insert into public.ns_member_scopes(id,org_id,member_id,scope_type,scope_id,site_id,can_read,can_operate,can_manage) values ('70000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','site','30000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',true,true,true);
insert into public.ns_devices(id,account_id,installation_id,platform,label,remember_device,session_id) values ('80000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','ci-bridge','web','CI device',true,'ci-bridge-session');
insert into public.ns_support_requests(id,org_id,site_id,subject,description,priority,created_by) values ('90000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','Fixture assistance','Fixture message','normal','60000000-0000-4000-8000-000000000001');
insert into public.sec_organizations(id,name,active) values ('21000000-0000-4000-8000-000000000001','Fixture Security',true);
insert into public.sec_sites(id,organization_id,name,active) values ('31000000-0000-4000-8000-000000000001','21000000-0000-4000-8000-000000000001','Security A',true),('31000000-0000-4000-8000-000000000002','21000000-0000-4000-8000-000000000001','Security B',true);
insert into public.sec_memberships(organization_id,user_id,role,active) values ('21000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','manager',true);
insert into public.sec_site_memberships(organization_id,site_id,user_id,active) values ('21000000-0000-4000-8000-000000000001','31000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',true);
insert into public.sec_devices(id,organization_id,site_id,label,kind) values ('81000000-0000-4000-8000-000000000001','21000000-0000-4000-8000-000000000001','31000000-0000-4000-8000-000000000001','Camera A','camera'),('81000000-0000-4000-8000-000000000002','21000000-0000-4000-8000-000000000001','31000000-0000-4000-8000-000000000002','Camera B','camera');
insert into public.sec_incidents(id,organization_id,site_id,device_id,subject,priority,state) values ('91000000-0000-4000-8000-000000000001','21000000-0000-4000-8000-000000000001','31000000-0000-4000-8000-000000000001','81000000-0000-4000-8000-000000000001','Fixture incident','P2','new');
insert into public.ns_v1_security_site_links(org_id,site_id,security_org_id,security_site_id) values ('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','21000000-0000-4000-8000-000000000001','31000000-0000-4000-8000-000000000001');
update famille_core.applications set status='active' where code='naxa_services';
insert into famille_core.organizations(id,legal_name,organization_type,status) values ('22000000-0000-4000-8000-000000000001','Fixture Central','company','active');
insert into famille_core.memberships(id,user_id,organization_id,app_id,status) select '62000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','22000000-0000-4000-8000-000000000001',id,'active' from famille_core.applications where code='naxa_services';
insert into famille_core.role_assignments(membership_id,app_id,organization_id,role_code) select id,app_id,organization_id,'owner' from famille_core.memberships where id='62000000-0000-4000-8000-000000000001';
insert into public.ns_v1_core_org_links values ('20000000-0000-4000-8000-000000000001','22000000-0000-4000-8000-000000000001');
-- Second member on the same Services site.
insert into public.ns_accounts(id,auth_user_id,login_id,auth_alias,status,password_change_required) values ('50000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','BRIDGE-CI-2','bridge2@example.invalid','active',false);
insert into public.ns_members(id,org_id,account_id,display_name,role_code,status) values ('60000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000002','Fixture manager 2','site_manager','active');
insert into public.ns_member_scopes(id,org_id,member_id,scope_type,scope_id,site_id,can_read,can_operate,can_manage) values ('70000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000002','site','30000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',true,true,true);
insert into public.ns_devices(id,account_id,installation_id,platform,label,remember_device,session_id) values ('80000000-0000-4000-8000-000000000002','50000000-0000-4000-8000-000000000002','ci-bridge-2','web','CI device 2',true,'ci-bridge-session-2');
insert into public.ns_support_requests(id,org_id,site_id,subject,description,priority,created_by) values ('90000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','Other private request','Other private message','normal','60000000-0000-4000-8000-000000000002');
-- Real donor grant, synthetic fixture only. Distinct reviewer and owner.
insert into public.sec_memberships(organization_id,user_id,role,active) values ('21000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','manager',true);
insert into public.sec_site_memberships(organization_id,site_id,user_id,active) values ('21000000-0000-4000-8000-000000000001','31000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002',true);
insert into sec_private.media_origins values ('21000000-0000-4000-8000-000000000001','31000000-0000-4000-8000-000000000001','https://media.example.invalid');
insert into public.sec_module_requests(organization_id,site_id,reporter_id,request_id,kind,payload,state,reviewed_by,reviewed_at,review_reason) values
('21000000-0000-4000-8000-000000000001','31000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','92000000-0000-4000-8000-000000000001','media','{"reference":"81000000-0000-4000-8000-000000000001","purpose":"QA","consent":"yes","media":"video"}','reviewed','10000000-0000-4000-8000-000000000002',now(),'QA');
select sec_private.issue_media('21000000-0000-4000-8000-000000000001','31000000-0000-4000-8000-000000000001','92000000-0000-4000-8000-000000000001','93000000-0000-4000-8000-000000000001','/security/media/fixture_video_12345678',120);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001","session_id":"ci-bridge-session"}',true);
set local role authenticated;
do $test$
declare snap jsonb; receipt jsonb; media jsonb; own jsonb;
begin
 snap:=public.ns_v1_security_snapshot('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001');
 if snap->>'state' is distinct from 'linked' or jsonb_array_length(snap->'devices') is distinct from 1 or snap->'devices'->0->>'label' is distinct from 'Camera A' or jsonb_array_length(snap->'incidents') is distinct from 1 then raise exception 'Security snapshot failed'; end if;
 begin
  perform public.ns_v1_security_snapshot('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002');
  raise exception 'Unauthorized site accepted';
 exception when insufficient_privilege then null; end;
 receipt:=public.ns_v1_forward_support_ticket('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','90000000-0000-4000-8000-000000000001');
 if receipt->>'state' is distinct from 'confirmed' then raise exception 'Ticket not forwarded'; end if;
 own:=public.ns_v1_my_support_requests('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001');
 if jsonb_array_length(own->'requests') is distinct from 1 or own->'requests'->0->>'id' is distinct from '90000000-0000-4000-8000-000000000001' or own->'requests'->0->>'status' is distinct from 'open' then raise exception 'Personal support receipt missing or other ticket leaked';end if;
 begin
  perform public.ns_v1_forward_support_ticket('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','90000000-0000-4000-8000-000000000002');raise exception 'Other member ticket forwarded';
 exception when insufficient_privilege then null;end;
 media:=public.ns_v1_security_media_list('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001');
 if jsonb_array_length(media->'grants') is distinct from 1 or media::text like '%https://%' then raise exception 'Media grant list or privacy failed';end if;
 media:=public.ns_v1_security_media_open('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','93000000-0000-4000-8000-000000000001');
 if media->>'state' is distinct from 'authorized' or media->>'playback_url' is distinct from 'https://media.example.invalid/security/media/fixture_video_12345678' then raise exception 'Donor media opening failed';end if;
 if not exists(select 1 from public.sec_access_audit where operation='media_open_authorized' and object_id='93000000-0000-4000-8000-000000000001' and actor_id=auth.uid()) then raise exception 'Missing donor audit trace';end if;
 begin
  perform public.ns_v1_security_media_open('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002','93000000-0000-4000-8000-000000000001');raise exception 'Cross-site media accepted';
 exception when insufficient_privilege then null;end;
 if public.ns_v1_forward_support_ticket('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','90000000-0000-4000-8000-000000000001') is distinct from receipt then raise exception 'Replay changed receipt'; end if;
 if (select count(*) from famille_core.support_tickets where id='90000000-0000-4000-8000-000000000001') <> 1 then raise exception 'Ticket duplicate'; end if;
 begin
  delete from public.ns_v1_security_site_links;
  raise exception 'Client may modify mapping';
 exception when insufficient_privilege then null; end;
end $test$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000002","session_id":"ci-bridge-session-2"}',true);
do $private$
declare v jsonb;
begin
 if public.ns_current_account_id() is distinct from '50000000-0000-4000-8000-000000000002'::uuid then raise exception 'Second Services session not active';end if;
 v:=public.ns_v1_security_media_list('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001');
 if v->>'state' is distinct from 'linked' or jsonb_array_length(v->'grants') is distinct from 0 then raise exception 'Other member grant exposed';end if;
 begin
  perform public.ns_v1_security_media_open('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','93000000-0000-4000-8000-000000000001');raise exception 'Manager opened other user grant';
 exception when insufficient_privilege then null;end;
end $private$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001","session_id":"ci-bridge-session"}',true);
do $live$
begin
 if public.ns_v1_livecare('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','90000000-0000-4000-8000-000000000001','open')->>'state' is distinct from 'unavailable' then raise exception 'Unapproved Livecare activation';end if;
end $live$;
reset role;
update public.ns_v1_security_site_links set livecare_enabled=true;
insert into sec_private.support_agents values ('21000000-0000-4000-8000-000000000001','31000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002',true);
set local role authenticated;
do $live$
declare v jsonb;
begin
 v:=public.ns_v1_livecare('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','90000000-0000-4000-8000-000000000001','open');
 if v->>'case_state' is distinct from 'open' or jsonb_array_length(v->'messages') is distinct from 1 then raise exception 'Livecare initial thread missing';end if;
 if public.ns_v1_livecare('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','90000000-0000-4000-8000-000000000001','open') is distinct from v then raise exception 'Livecare replay differs';end if;
end $live$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000002","session_id":"ci-bridge-session-2"}',true);
do $agent$
begin
 begin perform public.ns_v1_livecare('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','90000000-0000-4000-8000-000000000001','read');raise exception 'Other member customer route accepted';exception when insufficient_privilege then null;end;
 perform public.sec_support_action('21000000-0000-4000-8000-000000000001','31000000-0000-4000-8000-000000000001','90000000-0000-4000-8000-000000000001','94000000-0000-4000-8000-000000000001','claim','{}');
 perform public.sec_support_action('21000000-0000-4000-8000-000000000001','31000000-0000-4000-8000-000000000001','90000000-0000-4000-8000-000000000001','94000000-0000-4000-8000-000000000002','reply','{"body":"QA agent reply"}');
end $agent$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001","session_id":"ci-bridge-session"}',true);
do $live$
declare v jsonb;
begin
 v:=public.ns_v1_livecare('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','90000000-0000-4000-8000-000000000001','read');
 if v->>'case_state' is distinct from 'waiting_customer' or jsonb_array_length(v->'messages') is distinct from 2 or not exists(select 1 from jsonb_array_elements(v->'messages') x where x->>'body'='QA agent reply' and x->>'mine'='false') then raise exception 'Agent reply not visible';end if;
 v:=public.ns_v1_livecare('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','90000000-0000-4000-8000-000000000001','reply','94000000-0000-4000-8000-000000000003','QA customer reply');
 if v->>'event_id' is distinct from '94000000-0000-4000-8000-000000000003' or jsonb_array_length(v->'messages') is distinct from 3 then raise exception 'Customer reply not persisted';end if;
 if public.ns_v1_livecare('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','90000000-0000-4000-8000-000000000001','reply','94000000-0000-4000-8000-000000000003','QA customer reply') is distinct from v then raise exception 'Reply duplicate';end if;
end $live$;
reset role;
update public.sec_site_memberships set active=false;
set local role authenticated;
do $test$
begin
 if public.ns_v1_security_snapshot('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001')->>'state' is distinct from 'unavailable' then raise exception 'Revoked SECURITY scope accepted'; end if;
 begin
  perform public.ns_v1_security_media_open('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','93000000-0000-4000-8000-000000000001');raise exception 'Revoked SECURITY media scope accepted';
 exception when insufficient_privilege then null;end;
end $test$;
reset role;
update public.ns_devices set revoked_at=now();
set local role authenticated;
do $test$
begin
 begin
  perform public.ns_v1_forward_support_ticket('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','90000000-0000-4000-8000-000000000001');
  raise exception 'Revoked session accepted';
 exception when insufficient_privilege then null; end;
end $test$;
reset role;
select 'PASS scoped security snapshot, incident isolation, revoked security membership, canonical central ticket, idempotence, denied mapping writes and revoked session; own tickets and donor media authorization; no physical stream';
rollback;
