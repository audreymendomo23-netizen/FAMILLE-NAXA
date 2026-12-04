-- Independent disposable PostgreSQL qualification, no hosted mutations.
begin;
do $test$
declare personal uuid:=gen_random_uuid(); a uuid:=gen_random_uuid(); d uuid:=gen_random_uuid(); other uuid:=gen_random_uuid(); op uuid:=gen_random_uuid(); od uuid:=gen_random_uuid(); o1 uuid:=gen_random_uuid(); o2 uuid:=gen_random_uuid(); s1 uuid:=gen_random_uuid(); s2 uuid:=gen_random_uuid(); owner uuid:=gen_random_uuid(); owner2 uuid:=gen_random_uuid(); u1 uuid:=gen_random_uuid(); u2 uuid:=gen_random_uuid(); m1 uuid:=gen_random_uuid(); m2 uuid:=gen_random_uuid(); l1 uuid:=gen_random_uuid(); l2 uuid:=gen_random_uuid(); e1 uuid:=gen_random_uuid(); e2 uuid:=gen_random_uuid(); z record; au uuid; p jsonb; r jsonb; today date:=(now() at time zone 'Africa/Douala')::date;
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
 r:=public.ly_n5_tenant_workspace(a,personal,d,'dossiers','{}');
 if jsonb_array_length(r->'data') is distinct from 2 then raise exception 'N5 two dossiers %',r; end if;
 if jsonb_array_length(public.ly_n5_tenant_workspace(other,op,od,'dossiers','{}')->'data') is distinct from 0 then raise exception 'N5 leak';end if;
 p:=jsonb_build_object('event_id',e1,'lease_id',l1,'title','Fixture problem','description','Synthetic diagnostic only');
 r:=public.ly_n5_tenant_workspace(a,personal,d,'maintenance_create',p);
 if r->>'state' is distinct from 'received' then raise exception 'N5 active %',r;end if;
 if public.ly_n5_tenant_workspace(a,personal,d,'maintenance_create',p) is distinct from r then raise exception 'N5 replay';end if;
 if public.ly_n5_tenant_workspace(a,personal,d,'maintenance_create',p||'{"title":"Changed"}'::jsonb) is not null then raise exception 'N5 collision';end if;
 if public.ly_n5_tenant_workspace(other,op,od,'maintenance_create',p) is not null then raise exception 'N5 foreign mutation';end if;
 if public.ly_n5_tenant_workspace(a,personal,od,'dossiers','{}') is not null then raise exception 'N5 wrong device';end if;
 r:=public.ly_n5_tenant_workspace(a,personal,d,'maintenance_create',p||jsonb_build_object('event_id',e2,'lease_id',l2));
 if r->>'state' is distinct from 'awaiting_landlord_reactivation' then raise exception 'N5 suspended %',r;end if;
 if jsonb_array_length(public.ly_n5_tenant_workspace(a,personal,d,'maintenance_list',jsonb_build_object('lease_id',l2))->'data') is distinct from 1 then raise exception 'N5 own request';end if;
 if public.ly_n5_tenant_workspace(other,op,od,'maintenance_list',jsonb_build_object('lease_id',l2)) is not null then raise exception 'N5 foreign read';end if;
 update public.ly_auth_tenant_memberships set state='ended' where id=m1;
 if jsonb_array_length(public.ly_n5_tenant_workspace(a,personal,d,'dossiers','{}')->'data') is distinct from 1 then raise exception 'N5 relation revocation';end if;
 if public.ly_n5_tenant_workspace(a,personal,d,'maintenance_list',jsonb_build_object('lease_id',l1)) is not null then raise exception 'N5 revoked access';end if;
 if (select count(*) from public.ly_n5_maintenance_request)<>2 then raise exception 'N5 write count';end if;
 -- Re-use the never-settled disposable fixture to exercise the FREE policy, including old request visibility.
 update public.ly_bill_subscription set valid_until=null,paid_rooms=0 where org_id=o2;
 if not public.ly_bill_free_activate(owner2,o2) then raise exception 'FREE fixture activation';end if;
 r:=public.ly_n5_tenant_workspace(a,personal,d,'dossiers','{}');
 if r->'data'->0->>'subscription_active' is distinct from 'true' or r->'data'->0->>'maintenance_available' is distinct from 'false' then raise exception 'FREE dossier entitlement %',r;end if;
 if public.ly_n5_tenant_workspace(a,personal,d,'maintenance_create',p||jsonb_build_object('lease_id',l2,'event_id',gen_random_uuid())) is not null or public.ly_n5_tenant_workspace(a,personal,d,'maintenance_list',jsonb_build_object('lease_id',l2)) is not null or public.ly_n5_tenant_workspace(a,personal,d,'maintenance_similar',jsonb_build_object('lease_id',l2,'title','Fixture problem')) is not null then raise exception 'FREE maintenance denied';end if;
 if (select count(*) from public.ly_n5_maintenance_request)<>2 then raise exception 'FREE unexpected request';end if;
 if has_table_privilege('authenticated','public.ly_n5_maintenance_request','SELECT') or has_table_privilege('anon','public.ly_n5_maintenance_request','INSERT') or has_function_privilege('authenticated','public.ly_n5_tenant_workspace(uuid,uuid,uuid,text,jsonb)','EXECUTE') then raise exception 'N5 ACL';end if;
end $test$;
rollback;
select 'LOYABLE_N5_TENANT_MAINTENANCE_FOUNDATION_PASS' as proof;
