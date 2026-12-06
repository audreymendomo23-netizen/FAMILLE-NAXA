begin;
insert into auth.users(id,email) select ('19000000-0000-4000-8000-00000000000'||n)::uuid,'billing-'||n||'@example.invalid' from generate_series(1,4)n;
insert into auth.sessions(id,user_id) select ('29000000-0000-4000-8000-00000000000'||n)::uuid,('19000000-0000-4000-8000-00000000000'||n)::uuid from generate_series(1,4)n;
insert into naxa_control_private.operators(user_id,role_code) select ('19000000-0000-4000-8000-00000000000'||n)::uuid,(array['administrator','finance','finance','commercial'])[n] from generate_series(1,4)n;
update famille_core.applications set status='active' where code='bootik';
select set_config('control.test.app',(select id::text from famille_core.applications where code='bootik'),true);
insert into naxa_control_private.operator_app_scopes(user_id,app_id) values('19000000-0000-4000-8000-000000000002',current_setting('control.test.app')::uuid);
insert into famille_core.organizations(id,legal_name,organization_type) values('39000000-0000-4000-8000-000000000001','Fixture organization','fixture');
insert into famille_core.organization_apps(organization_id,app_id,status) values('39000000-0000-4000-8000-000000000001',current_setting('control.test.app')::uuid,'active');
insert into famille_core.plans(id,app_id,code,name,amount_fcfa,billing_period) values('49000000-0000-4000-8000-000000000001',current_setting('control.test.app')::uuid,'fixture','Fixture',4000,'monthly');
insert into famille_core.subscriptions(id,organization_id,app_id,plan_id,status,starts_at,ends_at) values('59000000-0000-4000-8000-000000000001','39000000-0000-4000-8000-000000000001',current_setting('control.test.app')::uuid,'49000000-0000-4000-8000-000000000001','active',now(),now()+interval '1 month');
insert into famille_core.payment_intents(id,subscription_id,expected_amount_fcfa,channel,status) select ('69000000-0000-4000-8000-00000000000'||n)::uuid,'59000000-0000-4000-8000-000000000001',4000,'fixture','matched' from generate_series(1,3)n;
insert into famille_core.payment_matches(payment_intent_id,provider,transaction_reference,amount_fcfa,occurred_at,verified_by,verified_at,status) values
('69000000-0000-4000-8000-000000000001','fixture','fixture-ok',4000,now()-interval '1 minute','19000000-0000-4000-8000-000000000001',now(),'confirmed'),
('69000000-0000-4000-8000-000000000002','fixture','fixture-partial',3000,now()-interval '1 minute','19000000-0000-4000-8000-000000000001',now(),'confirmed');
set local role authenticated;
select set_config('request.jwt.claim.sub','19000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"29000000-0000-4000-8000-000000000002"}',true);
do $$declare d jsonb:=public.naxa_control_billing_reconciliation(null);begin
 if jsonb_array_length(d)<>3 then raise exception 'billing count';end if;
 if jsonb_array_length(public.naxa_control_dashboard(null)->'payments') is distinct from 3 then raise exception 'finance dashboard disagrees with diagnostic scope';end if;
 if not exists(select 1 from jsonb_array_elements(d)x where x->>'reconciliation_status'='canonical_activation_unverified') or not exists(select 1 from jsonb_array_elements(d)x where x->>'reconciliation_status'='payment_mismatch') or not exists(select 1 from jsonb_array_elements(d)x where x->>'reconciliation_status'='payment_unconfirmed') then raise exception 'billing classification';end if;
 if exists(select 1 from jsonb_array_elements(d)x where x?'transaction_reference') then raise exception 'provider reference exposed';end if;
end $$;
-- Explicit territorial Finance assignment must never expose nationwide product records.
reset role;
insert into naxa_control_private.operator_territories(user_id,region_code,territory)
values('19000000-0000-4000-8000-000000000002','LT','Douala');
set local role authenticated;
do $territory$begin
 if jsonb_array_length(public.naxa_control_dashboard(null)->'applications') is distinct from 0
 or jsonb_array_length(public.naxa_control_dashboard(null)->'payments') is distinct from 0
 or jsonb_array_length(public.naxa_control_dashboard(null)->'subscriptions') is distinct from 0
 or jsonb_array_length(public.naxa_control_dashboard(null)->'plans') is distinct from 0
 or jsonb_array_length(public.naxa_control_billing_reconciliation(null)) is distinct from 0 then raise exception 'territorial finance data exposed';end if;
 begin perform public.naxa_control_billing_reconciliation(current_setting('control.test.app')::uuid);raise exception 'territorial finance filter allowed';exception when insufficient_privilege then null;end;
 begin perform public.naxa_control_dashboard(current_setting('control.test.app')::uuid);raise exception 'territorial finance dashboard allowed';exception when insufficient_privilege then null;end;
end $territory$;
reset role;
update naxa_control_private.operator_territories set region_code='ALL',territory=null where user_id='19000000-0000-4000-8000-000000000002';
set local role authenticated;
do $territory$begin
 if jsonb_array_length(public.naxa_control_billing_reconciliation(null)) is distinct from 3 then raise exception 'national finance regression';end if;
end $territory$;
select 'MY_NAXA_FINANCE_TERRITORY_BOUNDARY_PASS' as result;
select set_config('request.jwt.claim.sub','19000000-0000-4000-8000-000000000003',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"29000000-0000-4000-8000-000000000003"}',true);
do $$begin if jsonb_array_length(public.naxa_control_dashboard(null)->'payments') is distinct from 0 then raise exception 'finance dashboard scope leak';end if; if jsonb_array_length(public.naxa_control_billing_reconciliation(null))<>0 then raise exception 'finance scope leak';end if;begin perform public.naxa_control_billing_reconciliation(current_setting('control.test.app')::uuid);raise exception 'scope bypass';exception when insufficient_privilege then null;end;end $$;
select set_config('request.jwt.claim.sub','19000000-0000-4000-8000-000000000004',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"29000000-0000-4000-8000-000000000004"}',true);
do $$begin begin perform public.naxa_control_billing_reconciliation(null);raise exception 'commercial financial detail';exception when insufficient_privilege then null;end;end $$;
reset role;
insert into auth.users(id,email) values('19000000-0000-4000-8000-000000000005','support-governance@example.invalid');
insert into auth.sessions(id,user_id) values('29000000-0000-4000-8000-000000000005','19000000-0000-4000-8000-000000000005');
insert into naxa_control_private.operators(user_id,role_code) values('19000000-0000-4000-8000-000000000005','support');
insert into famille_core.support_tickets(id,user_id,app_id,subject,description) values('39000000-0000-4000-8000-000000000009','19000000-0000-4000-8000-000000000004',current_setting('control.test.app')::uuid,'Fixture scope','Fixture support');
set local role authenticated;
select set_config('request.jwt.claim.sub','19000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"29000000-0000-4000-8000-000000000001"}',true);
do $staff$declare u uuid;v jsonb;begin
 foreach u in array array['19000000-0000-4000-8000-000000000003'::uuid,'19000000-0000-4000-8000-000000000005'::uuid] loop
 v:=public.naxa_control_staff_admin_snapshot(u);
 begin perform public.naxa_control_staff_admin_change(u,v,array[current_setting('control.test.app')::uuid],'LT','Douala',null,'Unsupported territory scope');raise exception 'territorial widening';exception when insufficient_privilege then null;end;
 perform public.naxa_control_staff_admin_change(u,v,array[current_setting('control.test.app')::uuid],'ALL',null,null,'Fixture product authorization');
 if jsonb_array_length(public.naxa_control_staff_admin_history(u))<>1 then raise exception 'scope audit missing';end if;
 end loop;
end $staff$;
reset role;
insert into auth.sessions(id,user_id,created_at) values('29000000-0000-4000-8000-000000000013','19000000-0000-4000-8000-000000000003',clock_timestamp()),('29000000-0000-4000-8000-000000000015','19000000-0000-4000-8000-000000000005',clock_timestamp());
set local role authenticated;
select set_config('request.jwt.claim.sub','19000000-0000-4000-8000-000000000003',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"29000000-0000-4000-8000-000000000003"}',true);
do $staff$begin if public.naxa_control_session_allowed() then raise exception 'finance old session alive';end if;end $staff$;
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"29000000-0000-4000-8000-000000000013"}',true);
do $staff$begin if jsonb_array_length(public.naxa_control_billing_reconciliation(null))<>3 then raise exception 'finance authorized scope missing';end if;end $staff$;
select set_config('request.jwt.claim.sub','19000000-0000-4000-8000-000000000005',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"29000000-0000-4000-8000-000000000015"}',true);
do $staff$begin if jsonb_array_length(public.naxa_control_dashboard(null)->'tickets')<>1 then raise exception 'support authorized scope missing';end if;perform public.naxa_control_ticket_transition('39000000-0000-4000-8000-000000000009','open','in_progress','Fixture assigned ticket');end $staff$;
select set_config('request.jwt.claim.sub','19000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"29000000-0000-4000-8000-000000000001"}',true);
do $staff$declare u uuid;begin foreach u in array array['19000000-0000-4000-8000-000000000003'::uuid,'19000000-0000-4000-8000-000000000005'::uuid] loop perform public.naxa_control_staff_admin_change(u,public.naxa_control_staff_admin_snapshot(u),array[]::uuid[],'ALL',null,null,'Fixture scope revocation');end loop;end $staff$;
select set_config('request.jwt.claim.sub','19000000-0000-4000-8000-000000000005',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"29000000-0000-4000-8000-000000000015"}',true);
do $staff$begin begin perform public.naxa_control_ticket_transition('39000000-0000-4000-8000-000000000009','in_progress','resolved','Fixture denied ticket');raise exception 'revoked support write';exception when insufficient_privilege then null;end;end $staff$;
reset role;
rollback;
