\set ON_ERROR_STOP on
begin;
-- Isolated auth fixture, no production identities.
alter table auth.users add column if not exists phone text;
alter table auth.users add column if not exists phone_confirmed_at timestamptz;
insert into auth.users(id,email,phone,phone_confirmed_at) values
 ('c1000000-0000-0000-0000-000000000001','grillad-owner@x.invalid','237699000011',now()),
 ('c1000000-0000-0000-0000-000000000002','grillad-operator@x.invalid','237699000012',now()),
 ('c1000000-0000-0000-0000-000000000003','grillad-seller@x.invalid','237699000013',now());
insert into auth.sessions(id,user_id) values('c1000000-0000-0000-0000-000000000011','c1000000-0000-0000-0000-000000000001'),('c1000000-0000-0000-0000-000000000013','c1000000-0000-0000-0000-000000000003'),('c1000000-0000-0000-0000-000000000012','c1000000-0000-0000-0000-000000000002');
set role service_role;
do $test$ declare e uuid:='c2000000-0000-0000-0000-000000000001';u uuid:='c1000000-0000-0000-0000-000000000001';op uuid:='c1000000-0000-0000-0000-000000000002';v jsonb;begin
 v:=public.grillad_central_provision(e,op,u,'+237699000011','Test grillad','Point test','grillad_premium_month');
 if v->>'status'<>'billing_only' or public.grillad_central_provision(e,op,u,'+237699000011','Test grillad','Point test','grillad_premium_month')<>v then raise exception 'provision replay';end if;
 perform set_config('grillad.test.org',v->>'org',true);perform set_config('grillad.test.site',v->>'site',true);
 if not public.grillad_auth_begin(repeat('c',64),false) or not public.grillad_auth_finish(repeat('c',64),u,'c1000000-0000-0000-0000-000000000011',gen_random_uuid(),'web') then raise exception 'billing login';end if;
 perform public.grillad_payment_prepare(e,'mtn_momo');
 begin perform public.grillad_payment_confirm(e,op,'TEST-GRILLAD-1',5999,now(),repeat('a',64));raise exception 'wrong payment';exception when invalid_parameter_value then null;end;
 if public.grillad_payment_confirm(e,op,'TEST-GRILLAD-1',6000,now(),repeat('a',64))->>'status'<>'processed' then raise exception 'payment activation';end if;
 if public.grillad_payment_confirm(e,op,'TEST-GRILLAD-1',6000,now(),repeat('a',64))->>'status'<>'processed' then raise exception 'payment replay';end if;

end $test$;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','c1000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"session_id":"c1000000-0000-0000-0000-000000000011"}',true);
do $test$ declare o uuid:=current_setting('grillad.test.org')::uuid;s uuid:=current_setting('grillad.test.site')::uuid;i uuid:=gen_random_uuid();e uuid:=gen_random_uuid();l jsonb;v jsonb;d date:=(now() at time zone 'Africa/Douala')::date;
begin
 if jsonb_array_length(public.grillad_workspace())<>1 then raise exception 'workspace after payment';end if;
 v:=public.grillad_employee_delegation_authority(o,s);
 if v->>'role' is distinct from 'owner' or v->>'actor' is distinct from auth.uid()::text or v->>'org' is distinct from o::text or v->>'plan' is distinct from 'grillad_premium_month' or v->'sites' is distinct from jsonb_build_array(s::text) then raise exception 'delegation authority';end if;
 if public.grillad_organization_preference(o,s,null,null) is distinct from '{"mode":null,"revision":0}'::jsonb then raise exception 'initial preference';end if;
 v:=public.grillad_organization_preference(o,s,'team',0);
 if v is distinct from '{"mode":"team","revision":1}'::jsonb or public.grillad_organization_preference(o,s,'team',0) is distinct from v or public.grillad_organization_preference(o,s,null,null) is distinct from v then raise exception 'preference write/replay';end if;
 begin perform public.grillad_organization_preference(o,s,'solo',0);raise exception 'stale preference accepted';exception when serialization_failure then null;end;
 if public.grillad_organization_preference(o,s,'multisite',1) is distinct from '{"mode":"multisite","revision":2}'::jsonb then raise exception 'premium preference';end if;
 begin perform public.grillad_employee_delegation_authority(o,gen_random_uuid());raise exception 'foreign delegation scope';exception when insufficient_privilege then null;end;
 begin perform public.grillad_organization_preference(o,gen_random_uuid(),null,null);raise exception 'foreign preference scope';exception when insufficient_privilege then null;end;
 if (public.grillad_menu_design_read(o,s)->>'revision')::int<>0 then raise exception 'menu initial revision';end if;
 v:=public.grillad_menu_design_write(o,s,0,'{"title":"Carte test","accent":"#C2410C","photos":true,"logo":null,"cover":null}',true);
 if (v->>'revision')::int<>1 or (v->>'published_revision')::int<>1 then raise exception 'menu publish';end if;
 v:=public.grillad_menu_design_write(o,s,1,'{"title":"Brouillon test","accent":"#251A12","photos":false,"logo":null,"cover":null}',false);
 if (v->>'revision')::int<>2 or (v->>'published_revision')::int<>1 then raise exception 'menu draft replaced published version';end if;
 v:=public.grillad_menu_public_toggle(o,s,true);if v->>'public_slug' is null then raise exception 'public menu slug missing';end if;perform set_config('grillad.test.public_menu_slug',v->>'public_slug',true);
 begin perform public.grillad_menu_design_write(o,s,1,'{"title":"Conflict","accent":"#C2410C","photos":true,"logo":null,"cover":null}',true);raise exception 'stale revision accepted';exception when serialization_failure then null;end;
 begin perform public.grillad_menu_design_write(o,s,2,'{"title":"Bad","accent":"javascript","photos":true,"logo":null,"cover":null}',true);raise exception 'invalid design accepted';exception when invalid_parameter_value then null;end;
 begin perform public.grillad_menu_design_read(o,gen_random_uuid());raise exception 'foreign scope accepted';exception when insufficient_privilege then null;end;

 begin perform public.grillad_payment_prepare(gen_random_uuid(),'mtn_momo');raise exception 'client payment admin';exception when insufficient_privilege then null;end;
 perform public.grillad_action(o,s,i,'add_item','{"name":"Poulet test","family":"Poulet","price":1000,"cost":400}');
 perform set_config('grillad.test.variant_item',i::text,true);
 v:=public.grillad_variant_write(o,s,i,0,'{"type":"Poulet","cuisson":"Braisé"}');
 if (v->>'revision')::int<>1 or v->'attributes'->>'cuisson' is distinct from 'Braisé' then raise exception 'variant write';end if;
 begin perform public.grillad_variant_write(o,s,i,0,'{"cuisson":"Frit"}');raise exception 'stale variant accepted';exception when serialization_failure then null;end;
 begin perform public.grillad_variant_write(o,s,i,1,'{"price":"0"}');raise exception 'invalid variant accepted';exception when invalid_parameter_value then null;end;
 perform public.grillad_action(o,s,'c6000000-0000-0000-0000-000000000001','add_item','{"name":"Plantain test","family":"Accompagnements","price":500,"cost":200}');
 perform public.grillad_action(o,s,gen_random_uuid(),'prepare','{"item":"c6000000-0000-0000-0000-000000000001","qty":3}');

 l:=jsonb_build_array(jsonb_build_object('event',gen_random_uuid(),'operation','prepare','payload',jsonb_build_object('item',i,'qty',2)),jsonb_build_object('event',gen_random_uuid(),'operation','prepare','payload',jsonb_build_object('item',i,'qty',3)));
 v:=public.grillad_offline_batch(o,s,e,d,null,l);
 if (v->>'count')::int<>2 or public.grillad_offline_batch(o,s,e,d,null,l)<>v then raise exception 'offline replay';end if;
 begin perform public.grillad_offline_batch(o,s,gen_random_uuid(),d-1,null,l);raise exception 'old batch accepted';exception when invalid_parameter_value then null;end;
 begin perform public.grillad_offline_batch(o,s,gen_random_uuid(),d,null,l);raise exception 'same line IDs accepted in different batch';exception when invalid_parameter_value then null;end;
 if public.grillad_offline_cancel(o,s,e,d,null,l)->>'status'<>'committed' then raise exception 'cancel erased committed batch';end if;
 e:=gen_random_uuid();if public.grillad_offline_cancel(o,s,e,d-1,null,l)->>'status'<>'cancelled' then raise exception 'cancel uncertain batch';end if;
 begin perform public.grillad_offline_batch(o,s,e,d-1,null,l);raise exception 'cancelled batch replayed';exception when invalid_parameter_value then null;end;
 perform public.grillad_action(o,s,gen_random_uuid(),'open_cash','{"opening":1000}');
 e:=gen_random_uuid();perform public.grillad_action(o,s,e,'sell',jsonb_build_object('item',i,'qty',1,'price',1000,'received',1000,'method','mtn_momo'));
 v:=public.grillad_snapshot(o,s,d,d);if (v->'cash'->>'expected')::bigint<>1000 or (v->'finance'->>'mtn_declared')::bigint<>1000 or (v->'finance'->>'encaissements')::bigint<>0 then raise exception 'mobile polluted physical cash';end if;
 perform public.grillad_action(o,s,gen_random_uuid(),'reconcile_mobile',jsonb_build_object('receipt',e,'source','direct','amount',1000,'reference','FIXTURE-REF-1'));
 v:=public.grillad_snapshot(o,s,d,d);if (v->'finance'->>'mobile_pending')::bigint<>0 or (v->'cash'->>'expected')::bigint<>1000 then raise exception 'reconciliation changed cash';end if;
 perform public.grillad_action(o,s,'c2000000-0000-0000-0000-000000000002','employee_request','{"phone":"+237699000013","name":"Test vendeur","role":"seller"}');
end $test$;
reset role;
set role service_role;
do $test$ declare e uuid:='c2000000-0000-0000-0000-000000000002';op uuid:='c1000000-0000-0000-0000-000000000002';u uuid:='c1000000-0000-0000-0000-000000000003';v jsonb;begin
 v:=public.grillad_central_employee(e,op,u,encode(sha256(convert_to(repeat('b',40),'UTF8')),'hex'));if v->>'status'<>'pending' then raise exception 'employee invite';end if;
 perform public.grillad_invite_rotate(e,op,encode(sha256(convert_to(repeat('d',40),'UTF8')),'hex'));
end $test$;
reset role;
set role authenticated;
do $test$ begin
 begin perform public.grillad_employee_accept('c2000000-0000-0000-0000-000000000002',repeat('b',40));raise exception 'owner accepted employee invitation';exception when insufficient_privilege then null;end;
end $test$;
select set_config('request.jwt.claim.sub','c1000000-0000-0000-0000-000000000003',true);
select set_config('request.jwt.claims','{"session_id":"c1000000-0000-0000-0000-000000000013"}',true);
do $test$ declare e uuid:='c2000000-0000-0000-0000-000000000002';v jsonb;begin
 begin perform public.grillad_employee_accept(e,repeat('z',40));raise exception 'wrong invitation accepted';exception when insufficient_privilege then null;end;
 begin perform public.grillad_employee_accept(e,repeat('b',40));raise exception 'old token accepted';exception when insufficient_privilege then null;end;
 v:=public.grillad_employee_accept(e,repeat('d',40));
 begin perform public.grillad_employee_delegation_authority(current_setting('grillad.test.org')::uuid,current_setting('grillad.test.site')::uuid);raise exception 'seller gained delegated account authority';exception when insufficient_privilege then null;end;
 begin perform public.grillad_organization_preference(current_setting('grillad.test.org')::uuid,current_setting('grillad.test.site')::uuid,'team',0);raise exception 'seller changed owner preference';exception when insufficient_privilege then null;end;
 begin perform public.grillad_menu_design_write(current_setting('grillad.test.org')::uuid,current_setting('grillad.test.site')::uuid,2,'{"title":"Bad","accent":"#C2410C","photos":true,"logo":null,"cover":null}',true);raise exception 'seller published menu';exception when insufficient_privilege then null;end;

 if v->>'status'<>'processed' or public.grillad_employee_accept(e,repeat('d',40))<>v then raise exception 'employee accept replay';end if;
end $test$;
reset role;
-- Partner fixtures only; exercise central proof and real relational source contract.
create table public.sec_organizations(id uuid primary key,active boolean not null);
create table public.sec_sites(id uuid primary key,organization_id uuid not null,active boolean not null);
create table public.sec_devices(id uuid primary key,organization_id uuid not null,site_id uuid not null,label text,kind text,observed_at timestamptz);
create table public.sec_incidents(id uuid primary key,organization_id uuid not null,site_id uuid not null,device_id uuid,occurred_at timestamptz);
insert into famille_core.organizations(id,legal_name,organization_type,status) values('c3000000-0000-0000-0000-000000000001','ZIPPLE test','retail','active'),('c3000000-0000-0000-0000-000000000002','SECURITY test','retail','active');
update famille_core.applications set status='active' where code in ('zipple','naxa_security');
insert into famille_core.organization_apps(organization_id,app_id,status) select case code when 'zipple' then 'c3000000-0000-0000-0000-000000000001'::uuid else 'c3000000-0000-0000-0000-000000000002'::uuid end,id,'active' from famille_core.applications where code in ('zipple','naxa_security');
insert into famille_core.locations(id,organization_id,name) values('c4000000-0000-0000-0000-000000000001','c3000000-0000-0000-0000-000000000001','Snack test'),('c4000000-0000-0000-0000-000000000002','c3000000-0000-0000-0000-000000000002','Cam test');
insert into famille_core.plans(app_id,code,name,amount_fcfa,billing_period) select id,'fixture-plan','Fixture',1,'monthly' from famille_core.applications where code in ('zipple','naxa_security');
insert into famille_core.subscriptions(organization_id,app_id,plan_id,status,starts_at,ends_at) select o.organization_id,p.app_id,p.id,'active',now(),now()+interval '1 day' from famille_core.plans p join famille_core.organization_apps o on o.app_id=p.app_id where p.code='fixture-plan';

insert into public.sec_organizations values('c3000000-0000-0000-0000-000000000002',true);
insert into public.sec_sites values('c4000000-0000-0000-0000-000000000002','c3000000-0000-0000-0000-000000000002',true);
insert into public.sec_devices values('c5000000-0000-0000-0000-000000000001','c3000000-0000-0000-0000-000000000002','c4000000-0000-0000-0000-000000000002','Caméra test','camera',now());
insert into public.sec_incidents values('c5000000-0000-0000-0000-000000000002','c3000000-0000-0000-0000-000000000002','c4000000-0000-0000-0000-000000000002','c5000000-0000-0000-0000-000000000001',now());
set role service_role;
do $test$ declare o uuid:=current_setting('grillad.test.org')::uuid;s uuid:=current_setting('grillad.test.site')::uuid;op uuid:='c1000000-0000-0000-0000-000000000002';zo uuid:='c3000000-0000-0000-0000-000000000001';zs uuid:='c4000000-0000-0000-0000-000000000001';so uuid:='c3000000-0000-0000-0000-000000000002';ss uuid:='c4000000-0000-0000-0000-000000000002';v jsonb;e uuid:=gen_random_uuid();begin
 begin perform public.grillad_partner_zipple(e,o,s,zo,zs,repeat('c',64),now()+interval '1 day');raise exception 'missing consent accepted';exception when insufficient_privilege then null;end;
 perform public.grillad_partner_approval('zipple',o,s,zo,zs,op,repeat('a',64),repeat('b',64));
 if not public.grillad_partner_zipple(e,o,s,zo,zs,repeat('c',64),now()+interval '1 day') then raise exception 'zipple link';end if;
 perform set_config('grillad.test.first_partner',e::text,true);
 if public.grillad_connect_catalog(repeat('c',64))->>'merchant'<>'GRILLAD' then raise exception 'zipple catalog';end if;
 begin perform public.grillad_connect_pair_check(repeat('c',64),repeat('9',64));raise exception 'unpaired table accepted';exception when insufficient_privilege then null;end;
 if not public.grillad_connect_pair_set(e,repeat('9',64),op,repeat('8',64),true) then raise exception 'pair registration';end if;
 v:=public.grillad_connect_pair_check(repeat('c',64),repeat('9',64));if v->>'approved'<>'true' then raise exception 'paired QR';end if;
 if public.grillad_menu_design_public(repeat('c',64))->'design'->>'title' is distinct from 'Carte test' then raise exception 'draft leaked into public menu';end if;
 if public.grillad_menu_public_read(current_setting('grillad.test.public_menu_slug')::uuid)->'design'->>'title' is distinct from 'Carte test' then raise exception 'public classic menu';end if;
 begin perform public.grillad_menu_public_read(gen_random_uuid());raise exception 'invalid public slug';exception when insufficient_privilege then null;end;
 if jsonb_array_length(public.grillad_market_list(repeat('9',64))->'partners')<>1 then raise exception 'market directory missing';end if;
 if public.grillad_market_request(repeat('9',64),e,'design',null,null)->'design'->>'title' is distinct from 'Carte test' then raise exception 'market design';end if;
 begin perform public.grillad_market_request(repeat('7',64),e,'catalog',null,null);raise exception 'other table accessed partner';exception when insufficient_privilege then null;end;
 begin perform public.grillad_market_request(repeat('9',64),gen_random_uuid(),'catalog',null,null);raise exception 'other partner accessed';exception when insufficient_privilege then null;end;

 if not public.grillad_connect_pair_set(e,repeat('9',64),op,repeat('8',64),false) then raise exception 'pair revocation';end if;
 begin perform public.grillad_connect_pair_check(repeat('c',64),repeat('9',64));raise exception 'revoked pair accepted';exception when insufficient_privilege then null;end;
 if jsonb_array_length(public.grillad_market_list(repeat('9',64))->'partners')<>0 then raise exception 'revoked market still visible';end if;
 begin perform public.grillad_market_request(repeat('9',64),e,'catalog',null,null);raise exception 'revoked market accessible';exception when insufficient_privilege then null;end;

 perform public.grillad_partner_approval('security',o,s,so,ss,op,repeat('d',64),repeat('e',64));
 if not public.grillad_security_bind(o,s,so,ss,so,ss) then raise exception 'security bind';end if;
 v:=public.grillad_security_project(o,s,so,ss);if (v->>'cameras')::int<>1 or (v->>'incidents')::int<>0 or (v->>'live_available')::boolean then raise exception 'security projection';end if;
 v:=public.grillad_security_project(o,s,so,ss);if (v->>'incidents')::int<>0 then raise exception 'security duplicate';end if;
end $test$;
reset role;
-- B3: independent partner, real SKU composition and separate supplement lines. All rows rolled back.
insert into famille_core.organizations(id,legal_name,organization_type,status) values('c3000000-0000-0000-0000-000000000003','Second grillad fixture','retail','active');
insert into famille_core.organization_apps(organization_id,app_id,status) select 'c3000000-0000-0000-0000-000000000003',id,'active' from famille_core.applications where code='grillad';
insert into famille_core.locations(id,organization_id,name) values('c4000000-0000-0000-0000-000000000003','c3000000-0000-0000-0000-000000000003','Second grillad point');
insert into grillad_private.enabled_sites(org,site) values('c3000000-0000-0000-0000-000000000003','c4000000-0000-0000-0000-000000000003');
insert into famille_core.subscriptions(organization_id,app_id,plan_id,status,starts_at,ends_at) select 'c3000000-0000-0000-0000-000000000003',app_id,id,'active',now()-interval '1 day',now()+interval '1 day' from famille_core.plans where code='grillad_premium_month';
set role service_role;
do $test$ declare o uuid:='c3000000-0000-0000-0000-000000000003';s uuid:='c4000000-0000-0000-0000-000000000003';op uuid:='c1000000-0000-0000-0000-000000000002';zo uuid:='c3000000-0000-0000-0000-000000000001';zs uuid:='c4000000-0000-0000-0000-000000000001';e uuid:='c6000000-0000-0000-0000-000000000002';begin
 perform public.grillad_partner_approval('zipple',o,s,zo,zs,op,repeat('1',64),repeat('2',64));
 if not public.grillad_partner_zipple(e,o,s,zo,zs,repeat('3',64),now()+interval '1 day') then raise exception 'second partner';end if;
 if not public.grillad_connect_pair_set(e,repeat('6',64),op,repeat('5',64),true) then raise exception 'second partner pair';end if;
end $test$;
reset role;
-- Existing first link uses a new table binding, not the revoked binding.
set role service_role;
do $test$ declare e uuid;op uuid:='c1000000-0000-0000-0000-000000000002';begin
 -- Link id was retained from the first fixture.
 e:=current_setting('grillad.test.first_partner')::uuid;
 if not public.grillad_connect_pair_set(e,repeat('6',64),op,repeat('4',64),true) then raise exception 'first partner pair';end if;
 if jsonb_array_length(public.grillad_market_list(repeat('6',64))->'partners')<>2 then raise exception 'two independent partners missing';end if;
end $test$;
reset role;
insert into grillad_private.connect_catalog(link,org,site,item)
select current_setting('grillad.test.first_partner')::uuid,current_setting('grillad.test.org')::uuid,current_setting('grillad.test.site')::uuid,x
from unnest(array[current_setting('grillad.test.variant_item')::uuid,'c6000000-0000-0000-0000-000000000001'::uuid]) x;
-- Synthetic owner configuration; independent orders remain valid.
insert into grillad_private.garnish_rule_versions(org,site,primary_item,revision,rules,changed_by)
values(current_setting('grillad.test.org')::uuid,current_setting('grillad.test.site')::uuid,current_setting('grillad.test.variant_item')::uuid,1,'[{"item":"c6000000-0000-0000-0000-000000000001","min":1,"max":2}]','c1000000-0000-0000-0000-000000000001');
set role authenticated;
select set_config('request.jwt.claim.sub','c1000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"session_id":"c1000000-0000-0000-0000-000000000011"}',true);
do $test$ declare o uuid:=current_setting('grillad.test.org')::uuid;s uuid:=current_setting('grillad.test.site')::uuid;v jsonb;begin
 if public.grillad_connect_deadline_policy(o,s)->>'enabled' is distinct from 'false' then raise exception 'invented deadline';end if;
 v:=public.grillad_connect_deadline_policy(o,s,0,20);
 if v->>'revision' is distinct from '1' or v->>'minutes' is distinct from '20' then raise exception 'deadline policy write';end if;
 begin perform public.grillad_connect_deadline_policy(o,s,0,30);raise exception 'stale deadline accepted';exception when serialization_failure then null;end;
 begin perform public.grillad_connect_deadline_policy(o,s,1,0);raise exception 'invalid deadline accepted';exception when invalid_parameter_value then null;end;
end $test$;
reset role;
set role service_role;
do $test$ declare e uuid:=current_setting('grillad.test.first_partner')::uuid;other uuid:='c6000000-0000-0000-0000-000000000002';i uuid:=current_setting('grillad.test.variant_item')::uuid;sup uuid:='c6000000-0000-0000-0000-000000000001';q uuid:=gen_random_uuid();l jsonb;v jsonb;op uuid:='c1000000-0000-0000-0000-000000000002';begin
 v:=public.grillad_market_request(repeat('6',64),e,'catalog',null,null);
 if not exists(select 1 from jsonb_array_elements(v->'items') x where x->>'id'=i::text and x->>'variant_revision'='1' and x->'attributes'->>'cuisson'='Braisé') then raise exception 'variant missing from public catalog';end if;
 if not exists(select 1 from jsonb_array_elements(v->'items') x where x->>'id'=sup::text and x->>'family'='Accompagnements' and x->>'price'='500' and x->>'available'='true') then raise exception 'supplement missing from public catalog';end if;
 begin perform public.grillad_market_request(repeat('6',64),e,'submit',gen_random_uuid(),jsonb_build_array(jsonb_build_object('item',i,'qty',1,'variant_revision',0,'attributes','{}'::jsonb)));raise exception 'stale variant order accepted';exception when invalid_parameter_value then null;end;
 l:=jsonb_build_array(jsonb_build_object('item',i,'qty',1,'variant_revision',1,'attributes','{"type":"Poulet","cuisson":"Braisé"}'::jsonb),jsonb_build_object('item',sup,'qty',2));
 v:=public.grillad_market_request(repeat('6',64),e,'submit',q,l);
 if v->>'status' is distinct from 'submitted' or (v->>'total')::bigint is distinct from 2000::bigint then raise exception 'independent supplement total';end if;
 v:=public.grillad_market_request(repeat('6',64),e,'submit',q,l);
 if v->>'id' is distinct from q::text or (v->>'total')::bigint is distinct from 2000::bigint then raise exception 'order replay';end if;
 begin perform public.grillad_market_request(repeat('6',64),other,'status',q,null);raise exception 'other partner accessed order';exception when insufficient_privilege then null;end;
 -- Verified table label can only be provisioned against the stored bilateral proof.
 if not public.grillad_connect_table_label(e,repeat('6',64),repeat('4',64),'Table 08') then raise exception 'table label missing';end if;
 begin perform public.grillad_connect_table_label(e,repeat('6',64),repeat('9',64),'Table 99');raise exception 'invalid proof accepted';exception when insufficient_privilege then null;end;
 if not public.grillad_connect_pair_set(e,repeat('8',64),op,repeat('4',64),true) then raise exception 'second table pair';end if;
 -- Explicit QR composition: revision, mandatory portion, exact quoted prices and replay.
 if not exists(select 1 from jsonb_array_elements(public.grillad_market_request(repeat('6',64),e,'catalog',null,null)->'items') x where x->>'id'=i::text and x->>'garnish_revision'='1' and x->'garnish_options'->0->>'item'=sup::text and x->'garnish_options'->0->>'published'='true') then raise exception 'QR garnish catalog missing';end if;
 l:=jsonb_build_array(jsonb_build_object('item',i,'qty',1,'variant_revision',1,'attributes','{"type":"Poulet","cuisson":"Braisé"}'::jsonb,'quoted_price',1000,'garnish_revision',1,'garnish_sides',jsonb_build_array(sup)),jsonb_build_object('item',sup,'qty',2,'quoted_price',500));
 begin perform public.grillad_market_request(repeat('6',64),e,'submit',gen_random_uuid(),jsonb_set(l,'{0,garnish_revision}','2'));raise exception 'stale garnish accepted';exception when serialization_failure then null;end;
 begin perform public.grillad_market_request(repeat('6',64),e,'submit',gen_random_uuid(),jsonb_set(l,'{1,quoted_price}','1'));raise exception 'stale quote accepted';exception when invalid_parameter_value then null;end;
 begin perform public.grillad_market_request(repeat('6',64),e,'submit',gen_random_uuid(),jsonb_build_array(jsonb_set(l->0,'{garnish_sides}','[]')));raise exception 'missing mandatory garnish accepted';exception when invalid_parameter_value then null;end;
 q:=gen_random_uuid();v:=public.grillad_market_request(repeat('6',64),e,'submit',q,l);
 if v->>'total' is distinct from '2000' or public.grillad_market_request(repeat('6',64),e,'submit',q,l)->>'id' is distinct from q::text then raise exception 'QR composition total/replay';end if;
 begin perform public.grillad_market_request(repeat('8',64),e,'status',q,null);raise exception 'cross table status accepted';exception when insufficient_privilege then null;end;
 begin perform public.grillad_market_request(repeat('8',64),e,'submit',q,l);raise exception 'cross table replay accepted';exception when insufficient_privilege then null;end;
 if public.grillad_market_request(repeat('6',64),e,'status',q,null)->>'id' is distinct from q::text then raise exception 'same table status failed';end if;
 if not public.grillad_connect_table_label(e,repeat('6',64),repeat('4',64),'Table renumérotée') then raise exception 'table relabel failed';end if;
 perform set_config('grillad.test.composed_order',q::text,true);
 -- Two portions with different amounts of the same garnish, one order line per SKU.
 l:=jsonb_build_array(jsonb_build_object('item',i,'qty',2,'variant_revision',1,'attributes','{"type":"Poulet","cuisson":"Braisé"}'::jsonb,'quoted_price',1000,'garnish_revision',1,'garnish_groups',jsonb_build_array(jsonb_build_object('qty',1,'sides',jsonb_build_array(jsonb_build_object('item',sup,'qty',1))),jsonb_build_object('qty',1,'sides',jsonb_build_array(jsonb_build_object('item',sup,'qty',2))))),jsonb_build_object('item',sup,'qty',3,'quoted_price',500));
 begin perform public.grillad_market_request(repeat('6',64),e,'submit',gen_random_uuid(),jsonb_set(l,'{1,qty}','2'));raise exception 'unallocated stock accepted';exception when invalid_parameter_value then null;end;
 begin perform public.grillad_market_request(repeat('6',64),e,'submit',gen_random_uuid(),jsonb_set(l,'{0,garnish_groups,1,sides}','[]'));raise exception 'missing second garnish accepted';exception when invalid_parameter_value then null;end;
 q:=gen_random_uuid();v:=public.grillad_market_request(repeat('6',64),e,'submit',q,l);
 if v->>'total' is distinct from '3500' or public.grillad_market_request(repeat('6',64),e,'submit',q,l)->>'id' is distinct from q::text then raise exception 'QR group total/replay';end if;
 perform set_config('grillad.test.multi_qr_order',q::text,true);
 if not public.grillad_connect_pair_set(e,repeat('6',64),op,repeat('4',64),false) then raise exception 'first pair revoke';end if;
 if jsonb_array_length(public.grillad_market_list(repeat('6',64))->'partners')<>1 then raise exception 'revocation affected other partner';end if;
 if jsonb_array_length(public.grillad_market_request(repeat('6',64),other,'catalog',null,null)->'items')<>0 then raise exception 'cross-partner items leaked';end if;
end $test$;
reset role;
-- Preparation queue retains the order's association even after the QR is revoked.
set role authenticated;
select set_config('request.jwt.claim.sub','c1000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"session_id":"c1000000-0000-0000-0000-000000000011"}',true);
do $test$ declare o uuid:=current_setting('grillad.test.org')::uuid;s uuid:=current_setting('grillad.test.site')::uuid;q text:=current_setting('grillad.test.composed_order');v jsonb;begin
 select x into v from jsonb_array_elements(public.grillad_connect_list(o,s)->'orders') x where x->>'id'=q;
 if v->>'table_label' is distinct from 'Table 08' or v->>'table_verified' is distinct from 'true' or (v->>'elapsed_minutes')::bigint<0 or v?'origin_table_ref' then raise exception 'table provenance or elapsed time incorrect';end if;
 if v is null or jsonb_array_length(v->'compositions') is distinct from 1 or v->'compositions'->0->>'primary_item' is distinct from current_setting('grillad.test.variant_item') or v->'compositions'->0->'sides'->>0 is distinct from 'c6000000-0000-0000-0000-000000000001' or v->'compositions'->0->>'revision' is distinct from '1' then raise exception 'preparation composition missing';end if;
 if jsonb_array_length(v->'lines') is distinct from 2 or not exists(select 1 from jsonb_array_elements(v->'lines') x where x->>'item'='c6000000-0000-0000-0000-000000000001' and x->>'qty'='2' and x->>'price'='500') then raise exception 'preparation line missing';end if;
 begin perform public.grillad_connect_list('c3000000-0000-0000-0000-000000000003','c4000000-0000-0000-0000-000000000003');raise exception 'foreign preparation queue leaked';exception when insufficient_privilege then null;end;
end $test$;
reset role;
select 'GARNISH_QR_PREPARATION_ASSERTIONS_PASS';
set role authenticated;
do $test$ declare v jsonb;o uuid:=current_setting('grillad.test.org')::uuid;s uuid:=current_setting('grillad.test.site')::uuid;begin
 select x into v from jsonb_array_elements(public.grillad_connect_list(o,s)->'orders') x where x->>'id'=current_setting('grillad.test.multi_qr_order');
 if jsonb_array_length(v->'compositions') is distinct from 2 or v->'compositions'->0->'allocations'->0->>'qty' is distinct from '1' or v->'compositions'->1->'allocations'->0->>'qty' is distinct from '2' or v->>'total' is distinct from '3500' then raise exception 'QR multi preparation allocation %',v;end if;
end $test$;
reset role;
-- Remove this isolated submitted fixture before legacy queue-cardinality tests.
delete from grillad_private.connect_lines where order_id=current_setting('grillad.test.multi_qr_order')::uuid;
delete from grillad_private.connect_orders where id=current_setting('grillad.test.multi_qr_order')::uuid and status='submitted';
select 'GARNISH_QR_MULTI_GROUP_ASSERTIONS_PASS';
-- Dashboard and Connect notification policy share the same scoped orders and stable notice IDs.
set role authenticated;
select set_config('request.jwt.claim.sub','c1000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"session_id":"c1000000-0000-0000-0000-000000000011"}',true);
do $test$ declare o uuid:=current_setting('grillad.test.org')::uuid;s uuid:=current_setting('grillad.test.site')::uuid;q text:=current_setting('grillad.test.composed_order');v jsonb;n jsonb;partner text;link text;
begin
 v:=public.grillad_connect_list(o,s);
 select x->>'partner_name',x->>'link' into partner,link from jsonb_array_elements(v->'orders') x where x->>'id'=q;
 if coalesce(partner,'')='' or coalesce(link,'')='' or (v->'summary'->>'submitted')::bigint<1 or (v->'summary'->>'pending_value')::bigint<2000 or not exists(select 1 from jsonb_array_elements(v->'partners') p where p->>'link'=link and (p->>'open_orders')::bigint>=1) then raise exception 'Connect dashboard missing partner or queue';end if;
 perform public.grillad_notice_set(o,s,'connect',true);
 select x into n from jsonb_array_elements(public.grillad_notice_feed(o,s)->'items') x where x->>'id'='connect:'||q;
 if n is null or n->>'partner_name' is distinct from partner or n->>'order_id' is distinct from q or n->>'destination' is distinct from 'ZIPPLE Connect' then raise exception 'Connect notice partner or destination missing';end if;
 if not public.grillad_notice_ack(o,s,'connect:'||q) then raise exception 'Connect ack failed';end if;
 if not exists(select 1 from jsonb_array_elements(public.grillad_notice_feed(o,s)->'items') x where x->>'id'='connect:'||q and x->>'read'='true') then raise exception 'Connect notice read state lost';end if;
 perform public.grillad_notice_set(o,s,'connect',false);
 if exists(select 1 from jsonb_array_elements(public.grillad_notice_feed(o,s)->'items') x where x->>'category'='connect') then raise exception 'Connect preference ignored';end if;
 perform public.grillad_notice_set(o,s,'connect',true);
end $test$;
reset role;
select 'GRILLAD_CONNECT_DASHBOARD_NOTICE_ASSERTIONS_PASS';

-- Explicit deadline freezes on submission; prospective changes never rewrite an existing order.
do $test$ declare q uuid:=current_setting('grillad.test.composed_order')::uuid;begin
 if not exists(select 1 from grillad_private.connect_orders where id=q and deadline_revision=1 and deadline_at=created_at+interval '20 minutes') then raise exception 'deadline not frozen';end if;
end $test$;
set role authenticated;
select set_config('request.jwt.claim.sub','c1000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"session_id":"c1000000-0000-0000-0000-000000000011"}',true);
do $test$ declare o uuid:=current_setting('grillad.test.org')::uuid;s uuid:=current_setting('grillad.test.site')::uuid;begin
 if public.grillad_connect_deadline_policy(o,s,1,35)->>'revision' is distinct from '2' then raise exception 'deadline revision failed';end if;
end $test$;
reset role;
-- Fixture-only clock advance, retaining original target interval.
update grillad_private.connect_orders set created_at=now()-interval '25 minutes',deadline_at=now()-interval '5 minutes' where id=current_setting('grillad.test.composed_order')::uuid;
set role authenticated;
do $test$ declare o uuid:=current_setting('grillad.test.org')::uuid;s uuid:=current_setting('grillad.test.site')::uuid;q text:=current_setting('grillad.test.composed_order');v jsonb;n jsonb;begin
 select x into v from jsonb_array_elements(public.grillad_connect_list(o,s)->'orders') x where x->>'id'=q;
 if v->>'deadline_revision' is distinct from '1' or v->>'overdue' is distinct from 'true' or v->>'overdue_minutes' is distinct from '5' then raise exception 'deadline retroactivity or overdue calculation';end if;
 if (public.grillad_connect_list(o,s)->'summary'->>'overdue')::bigint<1 then raise exception 'dashboard overdue count missing';end if;
 select x into n from jsonb_array_elements(public.grillad_notice_feed(o,s)->'items') x where x->>'id'='connect:'||q||':overdue';
 if n->>'text' is distinct from 'Commande Connect en retard' or n->>'order_id' is distinct from q then raise exception 'overdue notice missing';end if;
 perform public.grillad_notice_set(o,s,'connect',false);
 if exists(select 1 from jsonb_array_elements(public.grillad_notice_feed(o,s)->'items') x where x->>'id'='connect:'||q||':overdue') then raise exception 'overdue preference ignored';end if;
 perform public.grillad_notice_set(o,s,'connect',true);
 if public.grillad_connect_deadline_policy(o,s,2,null)->>'enabled' is distinct from 'false' then raise exception 'deadline disable failed';end if;
end $test$;
reset role;
-- Terminal readiness removes the active delay alert without altering the original target.
update grillad_private.connect_orders set status='ready' where id=current_setting('grillad.test.composed_order')::uuid;
set role authenticated;
do $test$ declare o uuid:=current_setting('grillad.test.org')::uuid;s uuid:=current_setting('grillad.test.site')::uuid;q text:=current_setting('grillad.test.composed_order');begin
 if exists(select 1 from jsonb_array_elements(public.grillad_notice_feed(o,s)->'items') x where x->>'id'='connect:'||q||':overdue') then raise exception 'resolved delay still active';end if;
end $test$;
reset role;
-- Restore fixture status for subsequent independent assertions.
update grillad_private.connect_orders set status='submitted' where id=current_setting('grillad.test.composed_order')::uuid;
select 'GRILLAD_CONNECT_DEADLINE_ASSERTIONS_PASS';

-- C01: same GrillaD serves two ZIPPLE locations; table and link are independently authorized.
insert into famille_core.locations(id,organization_id,name) values('c4000000-0000-0000-0000-000000000004','c3000000-0000-0000-0000-000000000001','Snack test B');
set role service_role;
do $test$ declare o uuid:=current_setting('grillad.test.org')::uuid;s uuid:=current_setting('grillad.test.site')::uuid;op uuid:='c1000000-0000-0000-0000-000000000002';z uuid:='c3000000-0000-0000-0000-000000000001';zs uuid:='c4000000-0000-0000-0000-000000000004';e uuid:=gen_random_uuid();first_link uuid:=current_setting('grillad.test.first_partner')::uuid; q uuid:=current_setting('grillad.test.composed_order')::uuid;begin
 perform public.grillad_partner_approval('zipple',o,s,z,zs,op,repeat('1',64),repeat('2',64));
 if not public.grillad_partner_zipple(e,o,s,z,zs,repeat('7',64),now()+interval '1 day') then raise exception 'second ZIPPLE link';end if;
 begin perform public.grillad_connect_provision_table(e,repeat('d',64),op,repeat('3',64),' ');raise exception 'invalid label provisioned';exception when invalid_parameter_value then null;end;
 if jsonb_array_length(public.grillad_market_list(repeat('d',64))->'partners')<>0 then raise exception 'invalid label left an active pair';end if;
 if not public.grillad_connect_provision_table(e,repeat('a',64),op,repeat('3',64),'Table 02') then raise exception 'atomic table provisioning';end if;
 if not public.grillad_connect_provision_table(e,repeat('a',64),op,repeat('3',64),'Table 02') then raise exception 'atomic provisioning replay';end if;
 if public.grillad_connect_pair_check(repeat('7',64),repeat('a',64))->>'link' is distinct from e::text then raise exception 'duo link missing';end if;
 begin perform public.grillad_connect_status(repeat('c',64),q);raise exception 'direct route leaked table order';exception when insufficient_privilege then null;end;
 begin perform public.grillad_market_request(repeat('a',64),e,'status',q,null);raise exception 'second ZIPPLE leaked first order';exception when insufficient_privilege then null;end;
 perform set_config('grillad.test.second_zipple',e::text,true);
end $test$;
reset role;
insert into grillad_private.connect_catalog(link,org,site,item)
select current_setting('grillad.test.second_zipple')::uuid,current_setting('grillad.test.org')::uuid,current_setting('grillad.test.site')::uuid,'c6000000-0000-0000-0000-000000000001'::uuid;
set role service_role;
do $test$ declare e uuid:=current_setting('grillad.test.second_zipple')::uuid;q uuid:=gen_random_uuid();l jsonb:=jsonb_build_array(jsonb_build_object('item','c6000000-0000-0000-0000-000000000001','qty',1));v jsonb;begin
 v:=public.grillad_market_request(repeat('a',64),e,'submit',q,l);
 if v->>'status' is distinct from 'submitted' or v->>'total' is distinct from '500' or v->>'target_ready_at' is not null then raise exception 'second ZIPPLE submission';end if;
 begin perform public.grillad_connect_submit(repeat('7',64),q,l);raise exception 'direct replay leaked table order';exception when insufficient_privilege then null;end;
 perform set_config('grillad.test.second_zipple_order',q::text,true);
end $test$;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','c1000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"session_id":"c1000000-0000-0000-0000-000000000011"}',true);
do $test$ declare o uuid:=current_setting('grillad.test.org')::uuid;s uuid:=current_setting('grillad.test.site')::uuid;q uuid:=current_setting('grillad.test.composed_order')::uuid;q2 uuid:=current_setting('grillad.test.second_zipple_order')::uuid;u uuid:=auth.uid();e uuid:=gen_random_uuid();v jsonb;begin
 begin perform public.grillad_connect_provision_table(current_setting('grillad.test.second_zipple')::uuid,repeat('e',64),u,repeat('3',64),'Table interdite');raise exception 'authenticated direct provisioning allowed';exception when insufficient_privilege then null;end;
 v:=public.grillad_connect_page(o,s,0,'active',current_setting('grillad.test.second_zipple')::uuid);
 if jsonb_array_length(v->'orders')<>1 or v->'orders'->0->>'id' is distinct from q2::text or v->'orders'->0->>'table_label' is distinct from 'Table 02' then raise exception 'partner page isolation';end if;
 v:=public.grillad_connect_assign(o,s,q,e,0,u);
 if v->>'revision' is distinct from '1' or public.grillad_connect_assign(o,s,q,e,0,u)<>v then raise exception 'assignment replay';end if;
 begin perform public.grillad_connect_assign(o,s,q,gen_random_uuid(),0,u);raise exception 'stale assignment accepted';exception when serialization_failure then null;end;
 begin perform public.grillad_connect_assign(o,s,q,gen_random_uuid(),1,gen_random_uuid());raise exception 'unauthorized assignee accepted';exception when insufficient_privilege then null;end;
 if not exists(select 1 from jsonb_array_elements(public.grillad_connect_page(o,s,0,'overdue',null)->'orders') x where x->>'id'=q::text and x->'assignment'->>'assignee'=u::text) then raise exception 'overdue assignment projection';end if;
 if not exists(select 1 from jsonb_array_elements(public.grillad_notice_feed(o,s)->'items') x where x->>'id'='connect:'||q||':assignment:'||e) then raise exception 'assignment notice missing';end if;
 if public.grillad_connect_assign(o,s,q,gen_random_uuid(),1,null)->>'revision' is distinct from '2' then raise exception 'unassign failed';end if;
 if exists(select 1 from jsonb_array_elements(public.grillad_notice_feed(o,s)->'items') x where x->>'id'='connect:'||q||':assignment:'||e) then raise exception 'stale assignment notice';end if;
end $test$;
reset role;
select 'GRILLAD_CONNECT_C01_ASSERTIONS_PASS';

-- C01 end-to-end lifecycle, shared inventory and exact receipts. All changes are isolated.
savepoint c01_lifecycle;
do $test$ declare i uuid:='c6000000-0000-0000-0000-000000000001';begin
 perform set_config('grillad.test.c01_sold',(select sold::text from grillad_private.items where id=i),true);
 perform set_config('grillad.test.c01_reserved',(select connect_reserved::text from grillad_private.items where id=i),true);
end $test$;
set role authenticated;
select set_config('request.jwt.claim.sub','c1000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"session_id":"c1000000-0000-0000-0000-000000000011"}',true);
do $test$ declare o uuid:=current_setting('grillad.test.org')::uuid;s uuid:=current_setting('grillad.test.site')::uuid;q uuid;ev uuid;amount bigint;v jsonb;
begin
 foreach q in array array[current_setting('grillad.test.composed_order')::uuid,current_setting('grillad.test.second_zipple_order')::uuid] loop
  perform public.grillad_connect_transition(o,s,q,gen_random_uuid(),'accepted',null,null);
  perform public.grillad_connect_transition(o,s,q,gen_random_uuid(),'preparing',null,null);
  perform public.grillad_connect_transition(o,s,q,gen_random_uuid(),'ready',null,null);
 end loop;
end $test$;
reset role;
do $test$ begin
 if (select connect_reserved from grillad_private.items where id='c6000000-0000-0000-0000-000000000001')<>current_setting('grillad.test.c01_reserved')::bigint+3 then raise exception 'shared reserve mismatch';end if;
end $test$;
set role authenticated;
do $test$ declare o uuid:=current_setting('grillad.test.org')::uuid;s uuid:=current_setting('grillad.test.site')::uuid;q uuid;ev uuid;amount bigint;v jsonb;
begin
 foreach q in array array[current_setting('grillad.test.composed_order')::uuid,current_setting('grillad.test.second_zipple_order')::uuid] loop
  amount:=case when q=current_setting('grillad.test.composed_order')::uuid then 2000 else 500 end;
  begin perform public.grillad_connect_transition(o,s,q,gen_random_uuid(),'handed',amount-1,null);raise exception 'wrong receipt accepted';exception when invalid_parameter_value then null;end;
  ev:=gen_random_uuid();v:=public.grillad_connect_transition(o,s,q,ev,'handed',amount,null);
  if v->>'status' is distinct from 'handed' or public.grillad_connect_transition(o,s,q,ev,'handed',amount,null)<>v then raise exception 'handoff replay';end if;
 end loop;
end $test$;
reset role;
do $test$ declare q uuid[]:=array[current_setting('grillad.test.composed_order')::uuid,current_setting('grillad.test.second_zipple_order')::uuid];begin
 if (select count(*) from grillad_private.cash_receipts where id=any(q) and source='connect' and reversed_at is null)<>2 or (select sum(amount) from grillad_private.cash_receipts where id=any(q) and source='connect')<>2500 then raise exception 'two partner receipt mismatch';end if;
 if (select coalesce(sum(total),0) from grillad_private.sales where connect_order=any(q) and cancelled_at is null)<>2500 then raise exception 'double or missing Connect revenue';end if;
 if not exists(select 1 from grillad_private.items where id='c6000000-0000-0000-0000-000000000001' and sold=current_setting('grillad.test.c01_sold')::bigint+3 and connect_reserved=current_setting('grillad.test.c01_reserved')::bigint) then raise exception 'shared inventory after handoff';end if;
end $test$;
rollback to savepoint c01_lifecycle;
release savepoint c01_lifecycle;
select 'GRILLAD_CONNECT_C01_LIFECYCLE_PASS';

-- >100 rows: deterministic filtered paging, no truncation of counters. Synthetic queue only.
savepoint c01_pagination;
insert into grillad_private.connect_orders(id,link,org,site,request,total,created_at,updated_at)
select gen_random_uuid(),current_setting('grillad.test.second_zipple')::uuid,current_setting('grillad.test.org')::uuid,current_setting('grillad.test.site')::uuid,'[]'::jsonb,1,now()+g*interval '1 second',now()+g*interval '1 second' from generate_series(1,101) g;
set role authenticated;
do $test$ declare o uuid:=current_setting('grillad.test.org')::uuid;s uuid:=current_setting('grillad.test.site')::uuid;l uuid:=current_setting('grillad.test.second_zipple')::uuid;a jsonb;b jsonb;begin
 a:=public.grillad_connect_page(o,s,0,'active',l);b:=public.grillad_connect_page(o,s,100,'active',l);
 if a->>'total_rows' is distinct from '102' or a->>'has_more' is distinct from 'true' or b->>'has_more' is distinct from 'false' or jsonb_array_length(a->'orders')<>100 or jsonb_array_length(b->'orders')<>2 or a->'summary' is distinct from b->'summary' then raise exception 'pagination count mismatch';end if;
 if exists(select 1 from jsonb_array_elements(a->'orders') x join jsonb_array_elements(b->'orders') y on x->>'id'=y->>'id') then raise exception 'duplicate paginated order';end if;
end $test$;
reset role;
rollback to savepoint c01_pagination;
release savepoint c01_pagination;
select 'GRILLAD_CONNECT_C01_PAGINATION_PASS';

-- C01 R2: exact contract of the inspected ZIPPLE registry, synthetic only in this rolled-back test.
savepoint c01_zipple_registry;
create table public.zp_tables(id uuid primary key,org_id uuid not null,site_id uuid not null,label text not null,qr_hash text not null unique);
create table public.zp_table_sessions(id uuid primary key,table_id uuid not null,org_id uuid not null,site_id uuid not null,closed_at timestamptz);
create table public.zp_guest_sessions(id uuid primary key,table_session_id uuid not null,org_id uuid not null,site_id uuid not null,token_hash text not null unique,expires_at timestamptz not null);
create table public.zp_sites(id uuid primary key,org_id uuid not null,active boolean not null);
create table public.zp_organizations(id uuid primary key,active boolean not null);
create function public.zp_operational_plan(p_org uuid) returns text language sql stable as $fixture$select 'synthetic'::text where exists(select 1 from public.zp_organizations where id=p_org and active)$fixture$;
insert into public.zp_organizations values('c3000000-0000-0000-0000-000000000001',true);
insert into public.zp_sites values('c4000000-0000-0000-0000-000000000004','c3000000-0000-0000-0000-000000000001',true);
insert into public.zp_tables values('c7000000-0000-0000-0000-000000000001','c3000000-0000-0000-0000-000000000001','c4000000-0000-0000-0000-000000000004','Table registre 12',repeat('f',64));
insert into public.zp_table_sessions values('c7000000-0000-0000-0000-000000000002','c7000000-0000-0000-0000-000000000001','c3000000-0000-0000-0000-000000000001','c4000000-0000-0000-0000-000000000004',null);
insert into public.zp_guest_sessions values
 ('c7000000-0000-0000-0000-000000000003','c7000000-0000-0000-0000-000000000002','c3000000-0000-0000-0000-000000000001','c4000000-0000-0000-0000-000000000004',repeat('b',64),now()+interval '1 hour'),
 ('c7000000-0000-0000-0000-000000000004','c7000000-0000-0000-0000-000000000002','c3000000-0000-0000-0000-000000000001','c4000000-0000-0000-0000-000000000004',repeat('c',64),now()+interval '1 hour');
set role service_role;
do $test$ declare l uuid:=current_setting('grillad.test.second_zipple')::uuid;q uuid:=gen_random_uuid();ticket jsonb;h text;h2 text;foreign_h text;scope text;lines jsonb:=jsonb_build_array(jsonb_build_object('item','c6000000-0000-0000-0000-000000000001','qty',1));begin
 begin perform public.grillad_zipple_issue_ticket(repeat('0',64));raise exception 'unverified guest issued ticket';exception when insufficient_privilege then null;end;
 ticket:=public.grillad_zipple_issue_ticket(repeat('b',64));
 if ticket->>'partner_count' is distinct from '1' or (ticket->>'expires_at')::timestamptz>now()+interval '15 minutes' or ticket->>'ticket'!~'^[a-f0-9]{64}$' then raise exception 'invalid registry ticket';end if;
 h:=encode(sha256(convert_to(ticket->>'ticket','UTF8')),'hex');
 if h=repeat('f',64) or h=repeat('b',64) or jsonb_array_length(public.grillad_market_list(h)->'partners')<>1 or jsonb_array_length(public.grillad_market_list(repeat('f',64))->'partners')<>0 then raise exception 'raw QR or guest credential crossed boundary';end if;
 scope:=public.grillad_market_request(h,l,'catalog',null,null)->>'resume_scope';
 if scope is null or scope!~'^[a-f0-9]{64}$' then raise exception 'resume scope missing';end if;
 if public.grillad_market_request(h,l,'submit',q,lines)->>'total' is distinct from '500' then raise exception 'registry order failed';end if;
 h2:=encode(sha256(convert_to(public.grillad_zipple_issue_ticket(repeat('b',64))->>'ticket','UTF8')),'hex');
 if h2=h or public.grillad_market_request(h2,l,'catalog',null,null)->>'resume_scope' is distinct from scope or public.grillad_market_request(h2,l,'status',q,null)->>'id' is distinct from q::text or public.grillad_market_request(h2,l,'submit',q,lines)->>'id' is distinct from q::text then raise exception 'ticket renewal lost order or resume';end if;
 foreign_h:=encode(sha256(convert_to(public.grillad_zipple_issue_ticket(repeat('c',64))->>'ticket','UTF8')),'hex');
 if public.grillad_market_request(foreign_h,l,'catalog',null,null)->>'resume_scope' is not distinct from scope then raise exception 'guest resume scope collision';end if;
 begin perform public.grillad_market_request(foreign_h,l,'status',q,null);raise exception 'cross guest status accepted';exception when insufficient_privilege then null;end;
 begin perform public.grillad_market_request(foreign_h,l,'submit',q,lines);raise exception 'cross guest replay accepted';exception when insufficient_privilege then null;end;
 perform set_config('grillad.test.registry_order',q::text,true);
 perform set_config('grillad.test.registry_ticket',h,true);
 perform set_config('grillad.test.registry_renewed_ticket',h2,true);
end $test$;
reset role;
set role authenticated;
do $test$ declare o uuid:=current_setting('grillad.test.org')::uuid;s uuid:=current_setting('grillad.test.site')::uuid;v jsonb;begin
 select x into v from jsonb_array_elements(public.grillad_connect_page(o,s,0,'active',current_setting('grillad.test.second_zipple')::uuid)->'orders') x where x->>'id'=current_setting('grillad.test.registry_order');
 if v->>'table_label' is distinct from 'Table registre 12' or v->>'table_verified' is distinct from 'true' or v?'origin_guest_ref' or v?'zipple_source_hash' then raise exception 'registry provenance not visible or secret exposed';end if;
 begin perform public.grillad_zipple_issue_ticket(repeat('b',64));raise exception 'authenticated direct ticket issue';exception when insufficient_privilege then null;end;
end $test$;
reset role;
-- Expiry, QR rotation, and closure revoke authorization without editing existing orders.
update grillad_private.connect_table_pairs set partner_ticket_expires_at=now()-interval '1 second' where zipple_hash=current_setting('grillad.test.registry_ticket');
update public.zp_tables set qr_hash=repeat('e',64) where id='c7000000-0000-0000-0000-000000000001';
set role service_role;
do $test$ declare l uuid:=current_setting('grillad.test.second_zipple')::uuid;begin
 if jsonb_array_length(public.grillad_market_list(current_setting('grillad.test.registry_ticket'))->'partners')<>0 or jsonb_array_length(public.grillad_market_list(current_setting('grillad.test.registry_renewed_ticket'))->'partners')<>0 then raise exception 'expired or rotated ticket still available';end if;
 begin perform public.grillad_market_request(current_setting('grillad.test.registry_renewed_ticket'),l,'status',current_setting('grillad.test.registry_order')::uuid,null);raise exception 'rotated ticket still authorized';exception when insufficient_privilege then null;end;
end $test$;
reset role;
update public.zp_table_sessions set closed_at=now() where id='c7000000-0000-0000-0000-000000000002';
set role service_role;
do $test$ begin
 begin perform public.grillad_zipple_issue_ticket(repeat('b',64));raise exception 'closed table issued ticket';exception when insufficient_privilege then null;end;
end $test$;
reset role;
rollback to savepoint c01_zipple_registry;
release savepoint c01_zipple_registry;
select 'GRILLAD_CONNECT_C01_ZIPPLE_REGISTRY_PASS';




-- A second renewal request with an expired intent is a fixture, not a real debit.
insert into grillad_private.central_requests(id,org,site,actor,kind,details) values('c2000000-0000-0000-0000-000000000009',current_setting('grillad.test.org')::uuid,current_setting('grillad.test.site')::uuid,'c1000000-0000-0000-0000-000000000001','renewal','{"plan":"grillad_premium_month","amount":6000,"currency":"FCFA"}');
set role service_role;
select public.grillad_payment_prepare('c2000000-0000-0000-0000-000000000009','mtn_momo');
reset role;
update famille_core.payment_intents set expires_at=now()-interval '1 second' where id=(select intent_id from grillad_private.renewal_payment_links where request_id='c2000000-0000-0000-0000-000000000009');
set role service_role;
do $test$ declare v jsonb;e uuid:=gen_random_uuid();q uuid:='c2000000-0000-0000-0000-000000000009';op uuid:='c1000000-0000-0000-0000-000000000002';begin
 if public.grillad_payment_prepare(q,'bank')->>'status'<>'expired' or public.grillad_payment_prepare(q,'bank')->>'channel'<>'mtn_momo' then raise exception 'expired payment status';end if;
 v:=public.grillad_payment_reissue(e,q,op,'orange_money',repeat('f',64));
 if v->>'status'<>'reissued' or v->>'intent'=v->>'previous' or public.grillad_payment_reissue(e,q,op,'orange_money',repeat('f',64))<>v then raise exception 'payment reissue';end if;
 if public.grillad_payment_prepare(q,'bank')->>'channel'<>'orange_money' or public.grillad_payment_prepare(q,'bank')->>'status'<>'pending' then raise exception 'reissued payment status';end if;
 begin perform public.grillad_payment_reissue(gen_random_uuid(),q,op,'bank',repeat('e',64));raise exception 'unexpired intent reissued';exception when invalid_parameter_value then null;end;
 v:=public.grillad_security_tick(10);if (v->>'processed')::int<>1 or (v->>'failed')::int<>0 then raise exception 'security tick';end if;
end $test$;
reset role;
-- Reading an inactive donor must not expose old cached inventory.
update public.sec_sites set active=false where id='c4000000-0000-0000-0000-000000000002';
set role authenticated;
select set_config('request.jwt.claim.sub','c1000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"session_id":"c1000000-0000-0000-0000-000000000011"}',true);
do $test$ declare v jsonb;begin
 v:=public.grillad_security_list(current_setting('grillad.test.org')::uuid,current_setting('grillad.test.site')::uuid);
 if (v->>'available')::boolean or jsonb_array_length(v->'cameras')<>0 or jsonb_array_length(v->'incidents')<>0 or v->>'reason'<>'SOURCE_INACTIVE' then raise exception 'inactive source leak';end if;
end $test$;
reset role;
-- NAXA-derived independent debit/credit proof, fixture only.
set role service_role;
select public.grillad_subscription_destination_set('orange_money','Fixture beneficiary','FIXTURE-DEST',true);
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','c1000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"session_id":"c1000000-0000-0000-0000-000000000011"}',true);
do $test$ declare q uuid:='c2000000-0000-0000-0000-000000000009';v jsonb;begin
 v:=public.grillad_payment_quote(current_setting('grillad.test.org')::uuid,current_setting('grillad.test.site')::uuid,q,'orange_money');
 if v->'destination'->>'reference'<>'FIXTURE-DEST' then raise exception 'destination not frozen';end if;
 v:=public.grillad_subscription_declare(current_setting('grillad.test.org')::uuid,current_setting('grillad.test.site')::uuid,q,'MANUAL-FIXTURE',6000,'699000011',now());
 if v->>'status'<>'manual_review' then raise exception 'manual declaration auto approved';end if;
end $test$;
reset role;
set role service_role;
do $test$ declare q uuid:='c2000000-0000-0000-0000-000000000009';v jsonb;begin
 v:=public.grillad_subscription_proof(q,1::smallint,'c1000000-0000-0000-0000-000000000001','DEBIT-FIXTURE',6000,'699000011','FIXTURE-DEST',now(),repeat('1',64));
 if v->>'status'<>'awaiting_independent_proof' then raise exception 'single proof auto approved';end if;
 if not public.grillad_capture_device_set('c1000000-0000-0000-0000-000000000021','c1000000-0000-0000-0000-000000000002',repeat('7',64),'orange_money','FIXTURE-DEST',true) then raise exception 'capture enrollment';end if;
 if public.grillad_capture_match('c1000000-0000-0000-0000-000000000002','c1000000-0000-0000-0000-000000000012','c1000000-0000-0000-0000-000000000021',repeat('7',64),'orange_money','debit.fixture',6000,'699000011',now()) is distinct from q then raise exception 'unique reference match';end if;
 if public.grillad_capture_match('c1000000-0000-0000-0000-000000000002','c1000000-0000-0000-0000-000000000012','c1000000-0000-0000-0000-000000000021',repeat('7',64),'orange_money','WRONG-FIXTURE',6000,'699000011',now()) is not null then raise exception 'amount-only match';end if;
 v:=public.grillad_subscription_proof(q,2::smallint,'c1000000-0000-0000-0000-000000000002','DEBIT-FIXTURE',6000,'699000011','FIXTURE-DEST',now(),repeat('2',64));
 if v->>'status'<>'processed' then raise exception 'independent proofs not matched';end if;
end $test$;
reset role;
insert into grillad_private.central_requests(id,org,site,actor,kind,details) values('c2000000-0000-0000-0000-000000000010',current_setting('grillad.test.org')::uuid,current_setting('grillad.test.site')::uuid,'c1000000-0000-0000-0000-000000000001','renewal','{"plan":"grillad_premium_month","amount":6000,"currency":"FCFA"}');
set role authenticated;
do $test$ declare q uuid:='c2000000-0000-0000-0000-000000000010';o uuid:=current_setting('grillad.test.org')::uuid;s uuid:=current_setting('grillad.test.site')::uuid;begin
 perform public.grillad_payment_quote(o,s,q,'orange_money');
 begin perform public.grillad_subscription_declare(o,s,q,'debit.fixture',6000,'699000011',now());raise exception 'cross intent reference reused';exception when unique_violation then null;end;
end $test$;
reset role;
set role service_role;
do $test$ declare q uuid:='c2000000-0000-0000-0000-000000000010';v jsonb;begin
 v:=public.grillad_subscription_proof(q,1::smallint,'c1000000-0000-0000-0000-000000000001','OTHER-DEBIT',6000,'699000011','FIXTURE-DEST',now(),repeat('8',64));
 v:=public.grillad_subscription_proof(q,2::smallint,'c1000000-0000-0000-0000-000000000002','OTHER-CREDIT',6000,'699000011','FIXTURE-DEST',now(),repeat('9',64));
 if v->>'status'<>'manual_review' then raise exception 'distinct references auto confirmed';end if;
end $test$;
do $test$ declare u uuid:='c1000000-0000-0000-0000-000000000001';op uuid:='c1000000-0000-0000-0000-000000000002';e uuid:=gen_random_uuid();h text:=encode(sha256(convert_to('grillad:+237699000011','UTF8')),'hex');begin
 if not public.grillad_identity_review(e,op,u,h,repeat('3',64),'owner',null) or not public.grillad_identity_review(e,op,u,h,repeat('3',64),'owner',null) then raise exception 'identity review';end if;
 begin perform public.grillad_identity_review(gen_random_uuid(),op,u,repeat('4',64),repeat('5',64),'owner',null);raise exception 'unverified phone';exception when insufficient_privilege then null;end;
end $test$;
reset role;
set role service_role;
do $test$ declare d uuid:=gen_random_uuid();op uuid:='c1000000-0000-0000-0000-000000000002';begin
 if not public.grillad_capture_device_set(d,op,repeat('6',64),'orange_money','FIXTURE-DEST',true) then raise exception 'capture enroll';end if;
 if not public.grillad_capture_device_set(d,op,repeat('6',64),'orange_money','FIXTURE-DEST',false) then raise exception 'capture revoke';end if;
 begin perform public.grillad_capture_device_set(d,op,repeat('6',64),'orange_money','FIXTURE-DEST',true);raise exception 'revoked device reenabled';exception when insufficient_privilege then null;end;
end $test$;
reset role;
-- My NAXA internal identity fixture. No verified phone or shared Phone provider needed.
alter table auth.users add column if not exists email_confirmed_at timestamptz;
alter table auth.users add column if not exists raw_app_meta_data jsonb;
alter table auth.users add column if not exists raw_user_meta_data jsonb;
with fixture(id, username, event, phone, confirmed, trusted) as (
 values ('c1000000-0000-0000-0000-000000000021'::uuid,'central_owner','c2000000-0000-0000-0000-000000000021'::uuid,'+237699000021',true,true),
 ('c1000000-0000-0000-0000-000000000022'::uuid,'central_untrusted','c2000000-0000-0000-0000-000000000022'::uuid,'+237699000022',true,false),
 ('c1000000-0000-0000-0000-000000000023'::uuid,'central_unconfirmed','c2000000-0000-0000-0000-000000000023'::uuid,'+237699000023',false,true),
 ('c1000000-0000-0000-0000-000000000024'::uuid,'central_wrong_alias','c2000000-0000-0000-0000-000000000024'::uuid,'+237699000024',true,true)
), marked as (
 select *,jsonb_build_object(
  'grillad_internal',true,'grillad_username',username,'control_client_request',event::text,
  'grillad_central_phone_hash',encode(sha256(convert_to('grillad:central:'||event::text||':'||phone,'UTF8')),'hex')
 ) as claims from fixture
)
insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
select id,'grillad-'||left(encode(sha256(convert_to('grillad:internal:'||
 case when username='central_wrong_alias' then 'wrong_alias' else username end,'UTF8')),'hex'),48)||'@accounts.grillad.invalid',
 case when confirmed then now() end,case when trusted then claims else '{}'::jsonb end,claims
from marked;
insert into auth.sessions(id,user_id) values('c1000000-0000-0000-0000-000000000031','c1000000-0000-0000-0000-000000000021');

set role service_role;
do $test$
declare
 operator_id uuid:='c1000000-0000-0000-0000-000000000002';
 owner_id uuid:='c1000000-0000-0000-0000-000000000021';
 event_id uuid:='c2000000-0000-0000-0000-000000000021';
 phone text:='+237699000021';
 session_id uuid:='c1000000-0000-0000-0000-000000000031';
 login_hash text:=encode(sha256(convert_to('grillad:internal:central_owner','UTF8')),'hex');
 candidate record;
 receipt jsonb;
begin
 for candidate in select * from (values
  (owner_id,gen_random_uuid(),phone),
  (owner_id,event_id,'+237699000099'),
  ('c1000000-0000-0000-0000-000000000022'::uuid,'c2000000-0000-0000-0000-000000000022'::uuid,'+237699000022'),
  ('c1000000-0000-0000-0000-000000000023'::uuid,'c2000000-0000-0000-0000-000000000023'::uuid,'+237699000023'),
  ('c1000000-0000-0000-0000-000000000024'::uuid,'c2000000-0000-0000-0000-000000000024'::uuid,'+237699000024')
 ) as inputs(user_id,request_id,contact) loop
  begin
   perform public.grillad_central_provision(candidate.request_id,operator_id,candidate.user_id,candidate.contact,'Test central alias','Site alias','grillad_premium_month');
   raise exception 'unverified central alias accepted';
  exception when insufficient_privilege then null;end;
 end loop;
 if public.grillad_auth_finish(login_hash,owner_id,session_id,gen_random_uuid(),'web') then raise exception 'unprovisioned alias could sign in';end if;
 receipt:=public.grillad_central_provision(event_id,operator_id,owner_id,phone,'Test central alias','Site alias','grillad_premium_month');
 if receipt->>'status'<>'billing_only' or public.grillad_central_provision(event_id,operator_id,owner_id,phone,'Test central alias','Site alias','grillad_premium_month')<>receipt then raise exception 'central alias replay';end if;
 if not public.grillad_auth_begin(login_hash,false) or not public.grillad_auth_finish(login_hash,owner_id,session_id,gen_random_uuid(),'web') then raise exception 'provisioned alias login binding denied';end if;
 perform set_config('grillad.test.alias_org',receipt->>'org',true);
 perform set_config('grillad.test.alias_site',receipt->>'site',true);
end $test$;
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub','c1000000-0000-0000-0000-000000000021',true);
select set_config('request.jwt.claims','{"session_id":"c1000000-0000-0000-0000-000000000031"}',true);
do $test$ declare scopes jsonb:=public.grillad_renewal_workspace();begin
 if jsonb_array_length(public.grillad_workspace())<>0 then raise exception 'unpaid alias accessed business workspace';end if;
 if jsonb_array_length(scopes)<>1 or scopes->0->>'org' is distinct from current_setting('grillad.test.alias_org')
 or scopes->0->>'site' is distinct from current_setting('grillad.test.alias_site')
 or scopes->0->>'role' is distinct from 'owner' then raise exception 'wrong renewal-only workspace';end if;
 begin
  perform public.grillad_central_provision(gen_random_uuid(),auth.uid(),auth.uid(),'+237699000021','Test central alias','Site alias','grillad_premium_month');
  raise exception 'direct native provisioning allowed';
 exception when insufficient_privilege then null;end;
end $test$;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','c1000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"session_id":"c1000000-0000-0000-0000-000000000011"}',true);
do $test$ declare o uuid:=current_setting('grillad.test.org')::uuid;s uuid:=current_setting('grillad.test.site')::uuid;v jsonb;begin
 v:=public.grillad_menu_public_toggle(o,s,false);
 if v->>'public_slug' is not null then raise exception 'public menu revocation failed';end if;
end $test$;
reset role;
set role service_role;
do $test$ begin
 begin perform public.grillad_menu_public_read(current_setting('grillad.test.public_menu_slug')::uuid);raise exception 'revoked public slug accepted';exception when insufficient_privilege then null;end;
end $test$;
reset role;
rollback;
