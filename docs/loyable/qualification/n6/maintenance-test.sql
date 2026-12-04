-- CAP-27 follow-up: independent disposable PostgreSQL test, no actual notification delivery.
begin;
do $test$
declare o uuid:=gen_random_uuid(); personal uuid:=gen_random_uuid(); other_o uuid:=gen_random_uuid(); a uuid:=gen_random_uuid(); t uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); ad uuid:=gen_random_uuid(); td uuid:=gen_random_uuid(); bd uuid:=gen_random_uuid(); site uuid:=gen_random_uuid(); unit_id uuid:=gen_random_uuid(); mem uuid:=gen_random_uuid(); lease_id uuid:=gen_random_uuid(); req uuid:=gen_random_uuid(); z record; au uuid; p jsonb; r jsonb; e uuid; mid uuid:=gen_random_uuid(); provider uuid:=gen_random_uuid(); quote1 uuid:=gen_random_uuid(); quote2 uuid:=gen_random_uuid(); detail jsonb; decision jsonb; today date:=(now() at time zone 'Africa/Douala')::date;
begin
 insert into public.ly_auth_orgs(id,name) values(o,'Maintenance owner'),(personal,'Tenant personal'),(other_o,'Other owner');
 for z in select * from (values(a,o,ad,'owner','MCOWN'),(t,personal,td,'tenant','MCTEN'),(b,other_o,bd,'owner','MCOTHER')) v(id,org,device,role,code) loop
  au:=gen_random_uuid();insert into auth.users(id) values(au);
  insert into public.ly_auth_accounts(id,auth_user_id,login_id,auth_alias,org_id,display_name,role_code,password_change_required,discovery_completed,tour_completed,accepted_legal_documents) values(z.id,au,'LY-'||z.code,z.code||'@example.invalid',z.org,z.code,z.role,false,true,true,array['terms:2026-11-v1','privacy:2026-11-v1']);
  insert into public.ly_auth_devices(id,account_id,installation_id,session_id,refresh_hash) values(z.device,z.id,gen_random_uuid(),gen_random_uuid(),z.device::text);
 end loop;
 insert into public.ly_auth_personal_tenants values(t,personal);
 insert into public.ly_auth_sites(id,org_id,name) values(site,o,'Maintenance site');
 insert into public.ly_auth_tenant_memberships(id,tenant_id,landlord_org_id,site_id,created_by,state) values(mem,t,o,site,a,'active');
 insert into public.ly_property_unit(id,org_id,site_id,label) values(unit_id,o,site,'Maintenance unit');
 insert into public.ly_property_lease(id,org_id,unit_id,membership_id,starts_on,ends_on,monthly_rent) values(lease_id,o,unit_id,mem,today-1,today+30,10000);
 insert into public.ly_bill_subscription(org_id,room_count,paid_rooms,valid_until) values(o,1,1,now()+interval '1 day'),(other_o,1,1,now()+interval '1 day');
 r:=public.ly_n5_tenant_workspace(t,personal,td,'maintenance_create',jsonb_build_object('event_id',req,'lease_id',lease_id,'title','Fixture leak','description','Synthetic fixture issue','category','plumbing','perceived_urgency','urgent','observed_at',now()-interval '1 hour','access_availability','Morning'));if r->>'state' is distinct from 'received' then raise exception 'fixture';end if;
 if jsonb_array_length(public.ly_n5_tenant_workspace(t,personal,td,'maintenance_similar',jsonb_build_object('lease_id',lease_id,'category','plumbing'))->'data')<>1 then raise exception 'similar report';end if;
 if (select category from public.ly_n5_maintenance_request where id=req) is distinct from 'plumbing' then raise exception 'category persistence';end if;
 r:=public.ly_n5_application(a,o,ad,'n5_maintenance_clarify',jsonb_build_object('event_id',gen_random_uuid(),'record_id',req,'confirmed',true,'note','Clarification requested'));if r->>'state' is distinct from 'clarification_requested' then raise exception 'clarify';end if;
 e:=gen_random_uuid();p:=jsonb_build_object('request_id',req,'event_id',e,'kind','clarification_request','body','Please describe the leak','confirmed',true);
 r:=public.ly_n6_maintenance_followup(a,o,ad,'n6_maintenance_followup_add',p);if r->>'id' is distinct from e::text then raise exception 'request';end if;
 if public.ly_n6_maintenance_followup(a,o,ad,'n6_maintenance_followup_add',p) is distinct from r or public.ly_n6_maintenance_followup(a,o,ad,'n6_maintenance_followup_add',p||'{"body":"different"}') is not null then raise exception 'replay/collision';end if;
 p:=p||jsonb_build_object('event_id',gen_random_uuid(),'kind','clarification_reply','body','Leak below sink');
 if public.ly_n6_maintenance_followup(t,personal,td,'n6_maintenance_followup_add',p) is null then raise exception 'tenant answer';end if;
 p:=p||jsonb_build_object('event_id',gen_random_uuid(),'kind','internal_note','body','Internal note not shared');
 if public.ly_n6_maintenance_followup(t,personal,td,'n6_maintenance_followup_add',p) is not null or public.ly_n6_maintenance_followup(a,o,ad,'n6_maintenance_followup_add',p) is null then raise exception 'internal boundary';end if;
 if jsonb_array_length(public.ly_n6_maintenance_followup(t,personal,td,'n6_maintenance_history',jsonb_build_object('request_id',req))->'rows')<>2 then raise exception 'tenant note leak';end if;
 if jsonb_array_length(public.ly_n6_maintenance_followup(a,o,ad,'n6_maintenance_history',jsonb_build_object('request_id',req))->'rows')<>3 then raise exception 'owner history';end if;
 if public.ly_n6_maintenance_followup(b,other_o,bd,'n6_maintenance_history',jsonb_build_object('request_id',req)) is not null then raise exception 'foreign history';end if;
 r:=public.ly_n5_application(a,o,ad,'n5_maintenance_triage',jsonb_build_object('event_id',gen_random_uuid(),'record_id',req,'confirmed',true,'note','Fixture triage','priority','normal'));if r->>'state' is distinct from 'qualified' then raise exception 'triage';end if;

 insert into public.ly_n5_provider(id,name,category,city,neighborhood,specialty,active,available,verified_at) values(provider,'Fixture provider','repair','Douala','Akwa','Plumbing',true,true,now());
 insert into public.ly_n5_mission(id,org_id,request_id,provider_id,category,city,description,state,mode) values(mid,o,req,provider,'repair','Douala','Synthetic work order','accepted','direct');
 insert into public.ly_n6_mission_outbox(mission_id,kind,state,remote_ref) values(mid,'invite','acknowledged',mid::text);
 detail:='{"diagnosis":"Leak fixture","scope":"Replace valve","duration":"1 day","warranty":"30 days","lines":[{"category":"labor","label":"Labor","quantity":1,"unit_price":5000},{"category":"parts","label":"Valve","quantity":2,"unit_price":2500}]}';
 p:=jsonb_build_object('app','loyable','kind','provider_quote','mission_id',mid,'remote_ref',mid::text,'provider_id',provider,'version',1,'amount',10000,'detail',detail,'valid_until',now()+interval '1 day');
 if public.ly_n6_remote_receive('naxa_services',quote1,p||'{"amount":9999}') then raise exception 'false total';end if;
 if not public.ly_n6_remote_receive('naxa_services',quote1,p) or not public.ly_n6_remote_receive('naxa_services',quote1,p) then raise exception 'detailed quote receipt/replay';end if;
 if public.ly_n6_remote_receive('naxa_services',quote2,p||jsonb_build_object('version',2,'parent_id',quote1)) then raise exception 'pending version supersession';end if;
 decision:=jsonb_build_object('request_id',req,'quote_id',quote1,'event_id',gen_random_uuid(),'decision','approved','reason','Owner reviewed exact scope','confirmed',true);
 if public.ly_n6_maintenance_review(b,other_o,bd,'n6_maintenance_quote_decide',decision) is not null then raise exception 'foreign quote review';end if;
 r:=public.ly_n6_maintenance_review(a,o,ad,'n6_maintenance_quote_decide',decision);if r->>'transmission' is distinct from 'queued' or public.ly_n6_maintenance_review(a,o,ad,'n6_maintenance_quote_decide',decision) is distinct from r then raise exception 'quote approval/replay';end if;
 if public.ly_n6_remote_receive('naxa_services',gen_random_uuid(),jsonb_build_object('app','loyable','kind','mission_state','mission_id',mid,'remote_ref',mid::text,'provider_id',provider,'state','completed')) then raise exception 'completion before acknowledged approval';end if;
 if not public.ly_n6_remote_receive('naxa_services',quote2,p||jsonb_build_object('version',2,'parent_id',quote1,'amount',12000,'detail',jsonb_set(detail,'{lines,0,unit_price}','7000'))) then raise exception 'amendment';end if;
 if (select state from public.ly_n5_quote where id=quote1) is distinct from 'approved' or (select state from public.ly_n5_quote where id=quote2) is distinct from 'submitted' then raise exception 'immutable approval';end if;
 if public.ly_n6_maintenance_review(a,o,ad,'n6_maintenance_quote_decide',decision||jsonb_build_object('event_id',gen_random_uuid())) is not null then raise exception 'stale quote';end if;
 r:=public.ly_n6_maintenance_review(a,o,ad,'n6_maintenance_quote_list',jsonb_build_object('request_id',req));if jsonb_array_length(r->'rows')<>2 then raise exception 'quote history';end if;
 r:=public.ly_n6_maintenance_review(a,o,ad,'n6_maintenance_quality',jsonb_build_object('request_id',req));if r->>'requests' is distinct from '1' or r->>'triage_samples' is distinct from '1' or r->>'closure_samples' is distinct from '0' then raise exception 'quality samples %',r;end if;
 p:=jsonb_build_object('request_id',req,'event_id',gen_random_uuid(),'kind','visit','body','Proposed local visit','confirmed',true,'starts_at',now()+interval '1 hour','ends_at',now()+interval '2 hours');
 if public.ly_n6_maintenance_followup(a,o,ad,'n6_maintenance_followup_add',p) is null then raise exception 'visit';end if;
 if public.ly_n6_maintenance_followup(a,o,ad,'n6_maintenance_followup_add',p||jsonb_build_object('event_id',gen_random_uuid())) is not null then raise exception 'duplicate visit';end if;
 if public.ly_n6_maintenance_followup(a,o,ad,'n6_maintenance_followup_add',p||jsonb_build_object('event_id',gen_random_uuid(),'kind','visit_cancel')) is null then raise exception 'visit cancel';end if;
 p:=p||jsonb_build_object('event_id',gen_random_uuid(),'kind','proof_before','attachment_id',gen_random_uuid(),'body','Before fixture');
 if public.ly_n6_maintenance_followup(a,o,ad,'n6_maintenance_followup_add',p) is not null then raise exception 'unverified proof';end if;
 e:=gen_random_uuid();r:=public.ly_n6_attachment(a,o,ad,'n6_attachment_put',jsonb_build_object('kind','maintenance_proof','object_id',req,'attachment_id',e,'mime','image/png','content','iVBORw0KGgo='));
 if r->>'id' is distinct from e::text then raise exception 'proof fixture';end if;
 if public.ly_n6_maintenance_followup(a,o,ad,'n6_maintenance_followup_add',p||jsonb_build_object('attachment_id',e)) is null then raise exception 'before proof';end if;
 update public.ly_n5_maintenance_request set state='in_progress' where id=req;
 if public.ly_n6_maintenance_followup(a,o,ad,'n6_maintenance_followup_add',p||jsonb_build_object('event_id',gen_random_uuid(),'kind','work_step','body','Fixture work step')) is null then raise exception 'step';end if;
 p:=p||jsonb_build_object('event_id',gen_random_uuid(),'kind','tenant_report','body','Final fixture report');
 if public.ly_n6_maintenance_followup(a,o,ad,'n6_maintenance_followup_add',p) is not null then raise exception 'premature report';end if;
 -- Fixture only: closed state simulates the existing separately tested closure path.
 update public.ly_n5_maintenance_request set state='closed' where id=req;
 if public.ly_n6_maintenance_followup(a,o,ad,'n6_maintenance_followup_add',p) is null then raise exception 'final report';end if;
 -- Disposable never-settled fixture switched to FREE: no read or write of maintenance attachments or follow-up.
 update public.ly_bill_subscription set valid_until=null,paid_rooms=0 where org_id=o;
 if not public.ly_bill_free_activate(a,o) then raise exception 'FREE maintenance fixture';end if;
 if public.ly_n6_maintenance_followup(t,personal,td,'n6_maintenance_history',jsonb_build_object('request_id',req)) is not null or public.ly_n6_attachment_access(t,personal,'maintenance_proof',req,false) or public.ly_n6_attachment_access(t,personal,'maintenance_proof',req,true) then raise exception 'FREE maintenance bypass';end if;
 update public.ly_auth_devices set revoked=true where id=td;
 if public.ly_n6_maintenance_followup(t,personal,td,'n6_maintenance_history',jsonb_build_object('request_id',req)) is not null then raise exception 'revoked device';end if;
 raise notice 'LOYABLE_CAP27_FOLLOWUP_PASS';
end $test$;
rollback;
